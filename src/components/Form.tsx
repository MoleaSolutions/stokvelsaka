import { type ReactNode } from 'react';

/**
 * Uniform form primitives so every form in the app looks and behaves the same.
 * Inspired by sectioned form layouts: a titled section, a responsive field grid,
 * labelled fields, and a consistent action row.
 */

export function FormSection({
  title, description, children, icon,
}: { title?: string; description?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <section className="space-y-4">
      {(title || description) && (
        <div className="flex items-start gap-2">
          {icon && <span className="text-brand-600 mt-0.5">{icon}</span>}
          <div>
            {title && <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3>}
            {description && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}

/** Responsive 1- or 2-column grid for fields. */
export function FieldGrid({ cols = 2, children }: { cols?: 1 | 2; children: ReactNode }) {
  return (
    <div className={`grid gap-3 ${cols === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
      {children}
    </div>
  );
}

interface FieldProps {
  label: ReactNode;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  full?: boolean;       // span both columns
  error?: string;
}

export function Field({ label, children, hint, required, full, error }: FieldProps) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="label">
        {label}{required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {error
        ? <p className="text-2xs text-red-500 mt-1">{error}</p>
        : hint && <p className="text-2xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

/** Native select that adopts the shared .input look. */
export function Select({
  value, onChange, children, disabled,
}: {
  value: string; onChange: (v: string) => void; children: ReactNode; disabled?: boolean;
}) {
  return (
    <select className="input" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {children}
    </select>
  );
}

/** A select that also allows a free-typed value (editable list / combobox). */
export function ComboBox({
  value, onChange, options, placeholder, listId,
}: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; listId: string;
}) {
  return (
    <>
      <input
        className="input"
        list={listId}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {options.map((o) => <option key={o} value={o} />)}
      </datalist>
    </>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-2 mt-6">{children}</div>;
}
