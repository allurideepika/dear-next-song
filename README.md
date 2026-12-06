# Dear Next Song — beginner setup guide

This is a React + Vite website backed by Supabase. Visitors can leave a song link and an optional anonymous note, then discover a song another visitor shared.

## What you need

- A computer with Node.js LTS installed: https://nodejs.org/
- A free Supabase account: https://supabase.com/
- A code editor such as VS Code: https://code.visualstudio.com/

## 1. Create your Supabase database

1. Sign in to Supabase and create a new project.
2. Wait for the project to finish setting up.
3. In the Supabase project, open **SQL Editor** and choose **New query**.
4. Open `supabase/schema.sql` from this project, copy all its contents, paste them into the SQL Editor, and click **Run**.
5. In Supabase, open **Project Settings → API** (or the project's Connect/API details, depending on the dashboard layout).
6. Copy the Project URL and the publishable/anon key. Use only the public client key in the browser. **Never put a `service_role` or secret key in this website.**

## 2. Add your Supabase keys

1. In the project folder, make a copy of `.env.example` and name the copy `.env`.
2. Open `.env` and replace the example values:

   ```
   VITE_SUPABASE_URL=https://your-real-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-client-key
   ```

3. Save the file. Do not share your `.env` file or commit it to a public repository.

## 3. Run the website on your computer

Install Node.js LTS first. Then open a terminal in this project folder and run:

```bash
npm install
npm run dev
```

Vite will show a local address, usually `http://localhost:5173`. Open that address in your browser.

To stop the development server, press `Ctrl+C` in the terminal.

## 4. Test sharing

1. Submit a song title, a valid link to a song, a mood, and an optional note.
2. Open the website in another browser or an incognito window.
3. Click **Find me a song**. The submitted song should appear.
4. Submit a second song and test discovering it too.

The first visitor may see “No songs have been left yet” until someone submits a song. That is expected.

## 5. Publish it online with Vercel

1. Create a GitHub account and a new repository.
2. Upload this project's files to the repository, but **do not upload `.env`**.
3. Sign in to https://vercel.com/ and import the GitHub repository.
4. In Vercel's project settings, add these environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy. When you change environment variables later, redeploy the site.

Vercel's interface may change, but the usual flow is **Add New → Project → Import Git Repository**.

## Important safety and launch notes

- This starter stores song titles, links, moods, and optional notes in a shared database. Do not put private or identifying information in notes.
- Anyone who finds the public site can submit content. Before promoting it widely, add CAPTCHA/rate limiting and a way to report inappropriate links or notes.
- The SQL uses browser-accessible anonymous inserts so the beginner demo works without sign-in. The Supabase public key is designed to be used in a browser; never expose a service-role/secret key.
- This prototype does not upload or host music. It stores links and opens the selected music platform.
- The simple random-pick function does not reserve a song for only one visitor. It lets visitors discover shared songs, while avoiding songs already received during that browser session.
- Supabase free-plan limits and policies can change; check the provider's current plan details before launch.

## Troubleshooting

**“Connect Supabase first”** — check that `.env` exists, the variable names begin with `VITE_`, and both values are correct. Restart `npm run dev` after editing `.env`.

**The song won't save** — make sure you ran `supabase/schema.sql` in the correct project and check the Supabase logs for policy or schema errors.

**The page won't start** — run `node -v` and `npm -v`, then run `npm install` from the folder containing `package.json`.
