
# Links Portal — Simple app (Node/Express + SQLite)

Features
- Public listing page of links to other websites.
- Admin-only area (password protected) where *you* can add, edit, or remove links.
- Uses SQLite for storage; session-based login; minimal dependencies.

How to run (locally)
1. Copy `.env.example` to `.env` and set ADMIN_PASSWORD and SESSION_SECRET.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the app:
   ```bash
   npm start
   ```
4. Open http://localhost:3000

Admin
- Visit `/admin` to log in and manage links.
- The first run will hash the ADMIN_PASSWORD you set in `.env` and save the hash to `config.json`.
- Keep your `.env` and `config.json` secure.

Deploy
- This app can be deployed to services supporting Node apps (Vercel serverless functions require adaptation).
- For simple deployment, use a VPS or Heroku-like service.

Files in this package
- server.js — main Express server
- public/ — static frontend and admin UI
- db/ — SQLite database file (created automatically)
- views/ — lightweight HTML templates (server-rendered)
