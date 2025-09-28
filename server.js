
// Simple Express app that serves a public list of links and an admin area to add/delete links.
// Storage: SQLite via better-sqlite3. Sessions: express-session + connect-sqlite3.
// Security: helmet + bcrypt for password hashing.

require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const bcrypt = require('bcrypt');
const Database = require('better-sqlite3');
const fs = require('fs');

const app = express();
app.use(helmet());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// config storage for hashed password
const CONFIG_FILE = path.join(__dirname, 'config.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';
const SESSION_SECRET = process.env.SESSION_SECRET || 'change_me';
const PORT = process.env.PORT || 3000;

// initialize DB
const dbDir = path.join(__dirname, 'db'); if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir);
const db = new Database(path.join(dbDir, 'links.db'));
db.exec(`CREATE TABLE IF NOT EXISTS links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// helper to load/save config (store hashed admin password)
function loadConfig(){
  if (!fs.existsSync(CONFIG_FILE)) return {};
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE,'utf8')); } catch(e){ return {}; }
}
function saveConfig(cfg){ fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2)); }

async function ensurePasswordHashed(){
  const cfg = loadConfig();
  if (cfg.adminHash) return cfg.adminHash;
  // hash ADMIN_PASSWORD and store
  const saltRounds = 10;
  const hash = await bcrypt.hash(ADMIN_PASSWORD, saltRounds);
  cfg.adminHash = hash;
  saveConfig(cfg);
  return hash;
}

// session
app.use(session({
  store: new SQLiteStore({ db: 'sessions.sqlite', dir: './db' }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 1 day
}));

// auth middleware
function requireAuth(req, res, next){
  if (req.session && req.session.authed) return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

// API: public links list
app.get('/api/links', (req, res) => {
  const rows = db.prepare('SELECT id, title, url, notes, created_at FROM links ORDER BY created_at DESC').all();
  res.json(rows);
});

// Admin: add link (authenticated)
app.post('/api/admin/links', requireAuth, (req, res) => {
  const { title, url, notes } = req.body;
  if (!title || !url) return res.status(400).json({ error: 'title and url required' });
  const stmt = db.prepare('INSERT INTO links (title, url, notes) VALUES (?, ?, ?)');
  const info = stmt.run(title, url, notes || null);
  const link = db.prepare('SELECT id, title, url, notes, created_at FROM links WHERE id = ?').get(info.lastInsertRowid);
  res.json(link);
});

// Admin: delete link
app.delete('/api/admin/links/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM links WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Admin: login
app.post('/api/admin/login', async (req, res) => {
  const { password } = req.body;
  const cfg = loadConfig();
  if (!cfg.adminHash){
    // first run: hash and save provided password (if it matches ENV ADMIN_PASSWORD)
    await ensurePasswordHashed();
  }
  const hash = loadConfig().adminHash;
  if (!password) return res.status(400).json({ error: 'password required' });
  const ok = await bcrypt.compare(password, hash);
  if (!ok) return res.status(401).json({ error: 'invalid password' });
  req.session.authed = true;
  res.json({ ok: true });
});

// Admin: logout
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(()=> res.json({ ok: true }));
});

// Serve admin page and public page (static files in /public)
// If you want server-side rendering use templates; here static files are simpler.

// Ready: ensure password hashed on start
ensurePasswordHashed().then(()=>{
  app.listen(PORT, ()=> console.log(`Links portal listening on http://localhost:${PORT}`));
}).catch(err=>{
  console.error('Failed to initialize admin password:', err);
  process.exit(1);
});
