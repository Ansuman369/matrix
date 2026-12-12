# MATRIX by REDS

Map · Analyze · Track · Route · Integrate · Xperience — the REDS console for mapping gadgets, estimating and tracking who does what.

**Stack:** Vite (static site) · Supabase (email + password login, Postgres, live updates) · hosted on Vercel.
Vercel only serves static files. Nothing in this project is Vercel-specific, so it can move to Cloudflare Pages or Netlify without code changes.

---

## Setup (about 15 minutes)

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com), e.g. `matrix-dev`, region **Mumbai**.
2. **SQL Editor → New query**: paste all of `supabase/schema.sql` and click **Run**.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Only people you add can get in.
4. **Authentication → Users → Add user → Create new user**: enter email + password, tick **Auto Confirm User**. Do this for each tester.
5. Make yourself admin: in SQL Editor run
   `update public.profiles set role = 'admin' where email = 'you@rubenius.in';`
6. **Authentication → URL Configuration**: set **Site URL** to your Vercel URL (e.g. `https://matrix-reds.vercel.app`) once you have it. Password-reset links go there.
7. **Project Settings → API**: copy the **Project URL** and the **anon / publishable key**.

### 2. GitHub
Upload everything in this folder to your repo (the `.gitignore` already leaves out `node_modules`, `dist` and `.env.local`).

### 3. Vercel
1. **Add New → Project**, import the repo. Vercel detects Vite by itself (build `npm run build`, output `dist`).
2. **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon / publishable key
3. **Deploy.** If you add or change variables later, redeploy — Vite bakes them in at build time.

Never use the `service_role` / secret key anywhere in this project.

### 4. Build with AI (optional)
The ✦ **Build with AI** button in the Mapper turns a brief (typed, or a PDF, image, Excel or CSV file) into products, cards and cables. It calls a Supabase Edge Function, so the AI key never reaches the browser.

1. Get an API key at [console.anthropic.com](https://console.anthropic.com) (pay per use, billed separately from any Claude subscription). Set a monthly spend limit there.
2. Supabase → **Edge Functions → Secrets**: add `ANTHROPIC_API_KEY`. Optional: `ANTHROPIC_MODEL` to change the model (default `claude-sonnet-5-5`).
3. Deploy the function, either way:
   - **Dashboard:** Edge Functions → **Deploy a new function → Via editor**, name it exactly `ai-map`, paste `supabase/functions/ai-map/index.ts`, deploy. Leave **Verify JWT** on.
   - **CLI:** `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase functions deploy ai-map`.
4. Nothing to change in Vercel.

How it works: the brief and your Gallery go to the function; Claude plans the products using your gadgets and port ids; the app then checks every card and cable against MATRIX's rules (direction, matching signals, one cable per port, extra outlets only on ports that allow them) and shows a preview. Anything that breaks a rule is skipped and listed. Gadgets the AI adds that aren't in your Gallery are marked **new** — check their price and ports in the Gallery. After adding, the Gaps tab shows what is still unconnected.

Limits: briefs up to 60,000 characters or an 8 MB file; Word files must be saved as PDF first; a very large brief may time out or come back too big, so split it by area.

### Run locally
```bash
npm install
cp .env.example .env.local   # fill in the two values
npm run dev
```

---

## How saving works (stage 1)

- The whole MATRIX state is one JSON row in the `workspace` table, shared by the whole team.
- Changes save about a second after you stop editing. The header shows **Unsaved / Saving… / Saved / Not saved**.
- Every save carries a version number. If a teammate saved in between, your save is refused rather than overwriting their work, and a banner asks you to reload.
- When a teammate saves, everyone else sees a banner telling them to reload before editing.
- The first person to sign in on an empty database gets the REDS sample project, which is then saved.

**Limit of stage 1:** two people editing at the same moment can't both keep their changes — the second one has to reload and redo theirs. Stage 2 splits the data into tables (products, nodes, wires, tasks) so edits merge.

## Known gaps during testing

- **Password-reset emails:** Supabase's built-in mailer only sends to members of your Supabase team, at about 2 emails an hour. For testers, reset passwords yourself in **Authentication → Users**. Before real use, connect Resend or Brevo under **Authentication → Emails → SMTP Settings**.
- **Free Supabase projects pause after a week without use** and have no backups. Use sample prices only.
- **Did I Do owners** are still typed names, not linked to user accounts.
- **Vercel Hobby is for non-commercial use.** Fine for testing; move to Vercel Pro or Cloudflare Pages before the team uses it on real client jobs.

## Project layout

```
index.html              page markup and styles (from the original artifact)
public/reds-logo.png    logo
src/main.js             start-up: login → load data → start the app
src/auth.js             sign in, forgot password, set new password
src/sync.js             load / save to Supabase with version checks, live updates
src/supabase.js         Supabase client (reads the env variables)
src/app.js              MATRIX itself: Gallery, Mapper, Estimator, Did I Do
src/ai-mapper.js        Build with AI: brief upload, rule checks, preview
supabase/functions/ai-map/index.ts   Edge Function that calls Claude
src/assets/logo-data.js logo as a data URL for downloaded estimate documents
src/styles/auth.css     sign-in screen, header chip, sync banner
src/styles/ai.css       Build with AI dialog
supabase/schema.sql     tables, row-level security, live updates
```
