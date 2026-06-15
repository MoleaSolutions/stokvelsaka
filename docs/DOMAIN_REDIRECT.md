# Redirect stokvelsaka.com → stokvelsaka.co.za

Goal: visitors who type **stokvelsaka.com** (registered at **Namecheap**) land on
**https://stokvelsaka.co.za** (registered at **GoDaddy**, where the live app is served), with a
permanent **301** redirect, covering both the apex (`stokvelsaka.com`) and `www`.

`.co.za` stays the canonical/primary domain. You do **not** need to move either registration.

---

## Option A — Namecheap domain forwarding (recommended, simplest)

No app or GoDaddy changes. Namecheap forwards the `.com` to the `.co.za`.

| # | Provider | Where | Record / Setting | Action | Value |
|---|----------|-------|------------------|--------|-------|
| 1 | Namecheap | Domain List → stokvelsaka.com → **Manage** → Nameservers | Nameservers | **Use** | **Namecheap BasicDNS** (forwarding only works on BasicDNS) |
| 2 | Namecheap | Manage → **Advanced DNS** | Existing `A @` / `CNAME www` / parking records | **Remove** any conflicting host records for `@` and `www` | — |
| 3 | Namecheap | Manage → **Domain** tab → **Redirect Domain** | URL Redirect — source `@` | **Add** | Destination `https://stokvelsaka.co.za`, Type **Permanent (301)**, **Unmasked** |
| 4 | Namecheap | Manage → **Domain** tab → **Redirect Domain** | URL Redirect — source `www` | **Add** | Destination `https://stokvelsaka.co.za`, Type **Permanent (301)**, **Unmasked** |
| 5 | GoDaddy | DNS for stokvelsaka.co.za | A / CNAME of the live site | **Verify only** (no change) | Already points to your host (e.g. Vercel) and serves HTTPS |
| 6 | — | Browser / `dig` | Verify | **Test** | `http(s)://stokvelsaka.com` and `…/www` 301 to `https://stokvelsaka.co.za` |

**Notes**
- Use **Unmasked** (a real 301), not "Masked/iframe" — masking breaks SEO, SSL and the app.
- HTTPS on the **source** `.com`: Namecheap's redirect serves the forward; if you need a valid
  padlock on `https://stokvelsaka.com` *before* the redirect fires, use **Option B** (Vercel
  issues SSL for the `.com` too). For most visitors typing the bare domain, Option A is fine.
- Propagation: minutes to a few hours.

## Option B — Point the .com at the app host and redirect there (best for HTTPS on .com)

Add the `.com` to the same host that serves `.co.za` (assumed **Vercel**) and let it 301. Vercel
auto-provisions SSL for the `.com`, so `https://stokvelsaka.com` is valid before it redirects.

| # | Provider | Where | Record / Setting | Action | Value |
|---|----------|-------|------------------|--------|-------|
| 1 | Vercel | Project → Settings → **Domains** | `stokvelsaka.com` + `www.stokvelsaka.com` | **Add** both | Set them to **Redirect → `stokvelsaka.co.za` (308/Permanent)** |
| 2 | Namecheap | Advanced DNS | Remove parking / old records on `@` and `www` | **Remove** | — |
| 3 | Namecheap | Advanced DNS | **A** record, host `@` | **Add** | `76.76.21.21` (Vercel apex IP shown in Vercel's domain panel — use the value Vercel displays) |
| 4 | Namecheap | Advanced DNS | **CNAME** record, host `www` | **Add** | `cname.vercel-dns.com` |
| 5 | Vercel | Domains | `stokvelsaka.co.za` | **Confirm** it is the **Primary** domain | Redirect target |
| 6 | — | Browser / `dig` | Verify | **Test** | `.com` and `www.com` resolve, get SSL, then 308 → `https://stokvelsaka.co.za` |

> Use the **exact** apex IP / CNAME values Vercel shows in its Domains panel (they occasionally
> change); the values above are the current Vercel defaults.

## Which to choose

- **Just want the redirect, least effort:** Option A.
- **Want a valid certificate on `https://stokvelsaka.com` and a clean single-host setup:** Option B.

## Verify

```bash
curl -sI http://stokvelsaka.com        | grep -i -E 'location|HTTP/'
curl -sI https://www.stokvelsaka.com   | grep -i -E 'location|HTTP/'
# Expect: HTTP/.. 301 (Option A) or 308 (Option B) and Location: https://stokvelsaka.co.za/
```

Once live, set **stokvelsaka.co.za** as the canonical URL in the app/host and in Supabase Auth
(Site URL + Redirect URLs) so links and invite emails point at the primary domain.
