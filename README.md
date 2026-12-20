# Prabhakara H portfolio

Next.js site with a Supabase-backed admin at `/admin` and a resume PDF at `/resume.pdf`, both built from the same content.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key.
3. Run `supabase/schema.sql` once in the Supabase SQL editor.
4. `npm run dev`

## Admin

- Only confirmed emails listed in the `admin_emails` table can get in.
- First visit: open `/admin`, choose "Create admin account", confirm the email, sign in, then press "Load content".
- Without Supabase settings, or before content is loaded, the site shows the built-in copy in `src/lib/content.ts`.

Row-level security protects every table, so the publishable key is safe in the browser. Never add a secret key to this project.
