# Contributing to Stokvelsaka

Thank you for helping. Stokvelsaka is a free, open-source project for South African stokvels, and
you do not have to be a developer to take part.

Repository: <https://github.com/MoleaSolutions/stokvelsaka>

## Ways to help

- **Use it and tell us what happened.** Real feedback from stokvel members is the most valuable input.
- **Report a problem.** Open an issue: what you did, what you expected, what happened. Never paste
  passwords, API keys or members' personal details.
- **Request a feature.** Open an issue describing the need first, not just the solution.
- **Improve wording.** Plain, clear language for ordinary members matters. Wording fixes are welcome.
- **Write code.** Pick an issue, or propose one before starting large changes.
- **Improve documentation**, testing notes and deployment guides.

## Local setup

```bash
npm install
cp .env.example .env     # add your own Supabase project URL and anon key
npm run dev              # http://localhost:5173
npm run build            # type-check + production build; must pass before a PR
```

Create your own Supabase project and run the migrations in `supabase/migrations/` in order.
Never use a real club's production database for development.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Keep changes focused. One topic per pull request.
3. Make sure `npm run build` passes, and walk through the relevant parts of `TESTING.md`.
4. For database changes, add a **new** migration file. Never edit an applied one.
5. Do not remove working Supabase/Vercel functionality as part of an unrelated change.
6. Describe what changed and why, and mention anything you could not test.

## Ground rules

- Be respectful. Stokvels are about trust, and so is this community.
- Protect member data. No secrets or personal data in commits, issues or screenshots.
- Do not present planned ideas (Cloudflare, offline mode, Electron, online payments, managed
  hosting) as available features in the app or the docs.
