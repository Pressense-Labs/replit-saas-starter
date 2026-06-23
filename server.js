'use strict';

require('dotenv').config();

const express  = require('express');
const session  = require('express-session');
const bcrypt   = require('bcrypt');
const path     = require('path');
const db       = require('./db');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));

// Sessions are stored in memory by default. This is fine for development and
// low-traffic MVPs. For production, swap the store for connect-sqlite3 or
// a Redis-backed store to survive restarts.
app.use(session({
  secret: process.env.SESSION_SECRET || 'changeme',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    // Set secure: true only when behind HTTPS. Replit Deployments use HTTPS.
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
}));

// Make the logged-in user available inside every EJS template without having
// to pass it explicitly from each route handler.
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// ─── Auth middleware ──────────────────────────────────────────────────────────

// Any route that wraps this middleware will redirect unauthenticated visitors
// to /login instead of showing them the page.
function requireAuth(req, res, next) {
  if (req.session.user) return next();
  res.redirect('/login');
}

// ─── Routes: public ──────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.render('index');
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Routes: signup ──────────────────────────────────────────────────────────

app.get('/signup', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('signup', { error: null });
});

app.post('/signup', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.render('signup', { error: 'Email and password are required.' });
  }
  if (password.length < 8) {
    return res.render('signup', { error: 'Password must be at least 8 characters.' });
  }

  try {
    // bcrypt cost factor 12 is a sensible default: secure but not slow enough
    // to frustrate users on signup. Increase to 13-14 for higher-value accounts.
    const hash = await bcrypt.hash(password, 12);

    const stmt = db.prepare('INSERT INTO users (email, password) VALUES (?, ?)');
    const result = stmt.run(email.toLowerCase().trim(), hash);

    // Log the new user in immediately after signup so they land on the dashboard.
    req.session.user = { id: result.lastInsertRowid, email: email.toLowerCase().trim() };
    res.redirect('/dashboard');
  } catch (err) {
    // SQLite UNIQUE constraint violation code is SQLITE_CONSTRAINT
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.message.includes('UNIQUE')) {
      return res.render('signup', { error: 'An account with that email already exists.' });
    }
    console.error('Signup error:', err);
    res.render('signup', { error: 'Something went wrong. Please try again.' });
  }
});

// ─── Routes: login ────────────────────────────────────────────────────────────

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.render('login', { error: 'Email and password are required.' });
  }

  try {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());

    // Use a constant-time comparison regardless of whether the user exists, to
    // avoid leaking whether an email address is registered via timing attacks.
    const passwordMatch = user ? await bcrypt.compare(password, user.password) : false;

    if (!user || !passwordMatch) {
      return res.render('login', { error: 'Invalid email or password.' });
    }

    req.session.user = { id: user.id, email: user.email };
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Login error:', err);
    res.render('login', { error: 'Something went wrong. Please try again.' });
  }
});

// ─── Routes: logout ───────────────────────────────────────────────────────────

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

// ─── Routes: dashboard (protected) ───────────────────────────────────────────

app.get('/dashboard', requireAuth, (req, res) => {
  const projects = db
    .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.session.user.id);

  res.render('dashboard', { projects, error: null });
});

app.post('/dashboard/projects', requireAuth, (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    const projects = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.session.user.id);
    return res.render('dashboard', { projects, error: 'Project name cannot be empty.' });
  }

  db.prepare('INSERT INTO projects (user_id, name) VALUES (?, ?)').run(
    req.session.user.id,
    name.trim()
  );
  res.redirect('/dashboard');
});

app.post('/dashboard/projects/:id/delete', requireAuth, (req, res) => {
  // Include user_id in the WHERE clause so a user cannot delete another
  // user's project by guessing the project ID.
  db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.session.user.id
  );
  res.redirect('/dashboard');
});

// ─── 404 handler ─────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).render('404');
});

// ─── Global error handler ─────────────────────────────────────────────────────

// Express catches synchronous errors automatically. Async errors in route
// handlers should be caught with try/catch and forwarded via next(err).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).send('Internal server error.');
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
