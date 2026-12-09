CYCLECARE + SUPABASE BACKEND

FILES
- index.html: supplied frontend
- script.js: Supabase-connected frontend
- supabase.js: project URL and anon/public key configuration
- schema.sql: tables, signup trigger, and Row Level Security policies

SETUP
1. Create/open a project at https://supabase.com.
2. In Project Settings -> API, copy the Project URL and anon/public key.
3. Edit supabase.js and replace YOUR_SUPABASE_PROJECT_URL and YOUR_SUPABASE_ANON_KEY.
   NEVER put the service_role key in browser code.
4. In Supabase -> SQL Editor -> New query, paste all of schema.sql and click Run.
5. Put index.html, script.js, supabase.js, and your existing style.css in one folder.
6. Open index.html using VS Code Live Server (not by double-clicking).
7. Register your admin email as a normal account first. If email confirmation is enabled,
   confirm it before logging in.
8. Promote that account in Supabase SQL Editor, replacing the email:
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'your-admin@email.com');
9. Log out and log back in. Other signups are customers automatically.

NOTES
- Supabase Auth handles passwords; the old localStorage demo credentials are removed.
- Customers can read/create only their own repair jobs.
- Admins can view/manage all repair jobs and inventory.
- Customers are listed from profiles; repair jobs and inventory are stored in Supabase.
- "Invalid API key": check URL and anon/public key.
- "relation does not exist": run schema.sql.
- Permission/RLS error: verify SQL ran and that you are signed in.
- The uploaded files did not include style.css; keep your original style.css beside index.html.
