import { useState } from 'react';
import { FileText, Plus, Pencil, Trash2, ExternalLink, Upload, ScrollText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { Field, FieldGrid, Select, FormActions } from '../components/Form';
import {
  listDocuments, createDocument, updateDocument, deleteDocument,
  uploadClubDocument, getDocumentUrl,
} from '../lib/api';
import { formatDate } from '../lib/format';
import type { ClubDocument, DocumentType } from '../lib/types';

const DOC_TYPES: { id: DocumentType; label: string }[] = [
  { id: 'constitution', label: 'Constitution' },
  { id: 'policy', label: 'Policy' },
  { id: 'minutes', label: 'Minutes' },
  { id: 'financials', label: 'Financials' },
  { id: 'other', label: 'Other' },
];
const typeLabel = (t: string) => DOC_TYPES.find((d) => d.id === t)?.label ?? 'Other';

export default function Documents() {
  const { activeMembership, isAdmin } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(() => listDocuments(clubId), [clubId]);
  const [editing, setEditing] = useState<ClubDocument | null>(null);
  const [show, setShow] = useState(false);

  const open = async (d: ClubDocument) => {
    if (d.storage_path) {
      const url = await getDocumentUrl(d.storage_path);
      if (url) window.open(url, '_blank'); else toast.error('Could not open file');
    } else if (d.file_url) {
      window.open(d.file_url, '_blank');
    } else {
      toast.info('This document has text only — open it to edit/view the description.');
    }
  };

  const remove = async (d: ClubDocument) => {
    if (!confirm(`Delete "${d.title}"?`)) return;
    try { await deleteDocument(d.id); toast.success('Deleted'); reload(); } catch (e: any) { toast.error(e.message); }
  };

  const columns: Column<ClubDocument>[] = [
    {
      header: 'Title', cell: (d) => (
        <span className="flex items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
          {d.doc_type === 'constitution' ? <ScrollText className="w-4 h-4 text-brand-600" /> : <FileText className="w-4 h-4 text-gray-400" />}
          {d.title}
        </span>
      ),
    },
    { header: 'Type', cell: (d) => <span className="badge badge-gray">{typeLabel(d.doc_type)}</span> },
    { header: 'Description', className: 'text-xs', cell: (d) => d.description ?? '—' },
    { header: 'Added', className: 'text-xs whitespace-nowrap', cell: (d) => formatDate(d.created_at) },
    {
      header: '', align: 'right', cell: (d) => (
        <div className="flex items-center justify-end gap-1">
          {(d.storage_path || d.file_url) && (
            <button className="btn btn-sm btn-ghost" title="Open" onClick={() => open(d)}><ExternalLink className="w-4 h-4" /></button>
          )}
          {isAdmin && <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(d); setShow(true); }}><Pencil className="w-4 h-4" /></button>}
          {isAdmin && <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(d)}><Trash2 className="w-4 h-4" /></button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Club documents" subtitle="Constitution and shared club documents — visible to all members"
        action={isAdmin ? <button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> Add document</button> : undefined} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (
          <DataTable
            rows={data ?? []}
            columns={columns}
            rowKey={(d) => d.id}
            pageSize={10}
            empty={<EmptyState icon={<FileText className="w-6 h-6" />} title="No documents yet"
              hint={isAdmin ? 'Add your constitution and up to a few more key documents.' : 'Your admin hasn’t shared documents yet.'} />}
          />
        )}

      {show && isAdmin && (
        <DocumentForm clubId={clubId} doc={editing} onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />
      )}
    </>
  );
}

function DocumentForm({ clubId, doc, onClose, onSaved }: {
  clubId: string; doc: ClubDocument | null; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    title: doc?.title ?? '',
    doc_type: doc?.doc_type ?? 'constitution',
    description: doc?.description ?? '',
    file_url: doc?.file_url ?? '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!f.title.trim()) { toast.error('Title required'); return; }
    setSaving(true);
    try {
      let storage_path = doc?.storage_path ?? null;
      if (file) storage_path = await uploadClubDocument(clubId, file);
      const payload = {
        title: f.title.trim(), doc_type: f.doc_type,
        description: f.description || null, file_url: f.file_url || null, storage_path,
      };
      if (doc) await updateDocument(doc.id, payload as any);
      else await createDocument({ club_id: clubId, ...payload } as any);
      toast.success(doc ? 'Document updated' : 'Document added');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={doc ? 'Edit document' : 'Add document'}>
      <FieldGrid cols={2}>
        <Field label="Title" required full>
          <input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Constitution 2026" />
        </Field>
        <Field label="Type">
          <Select value={f.doc_type} onChange={(v) => set('doc_type', v)}>
            {DOC_TYPES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </Select>
        </Field>
        <Field label="Link (optional)" hint="Paste a link, or upload a file below">
          <input className="input" value={f.file_url} onChange={(e) => set('file_url', e.target.value)} placeholder="https://…" />
        </Field>
        <Field label="Description / notes" full>
          <textarea className="input min-h-[70px]" value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field label="Upload file (optional)" full hint={doc?.storage_path ? 'A file is already attached — upload to replace it.' : 'PDF, image or document'}>
          <label className="btn btn-md btn-secondary cursor-pointer w-full">
            <Upload className="w-4 h-4" /> {file ? file.name : 'Choose file'}
            <input type="file" className="hidden" accept="image/*,application/pdf,.doc,.docx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
      </FieldGrid>
      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}{doc ? 'Save' : 'Add'}</button>
      </FormActions>
    </Modal>
  );
}
