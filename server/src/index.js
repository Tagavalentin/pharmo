import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import { query, queryOne } from './db.js';
import { signToken, hashPassword, verifyPassword, requireAuth, requireAdmin } from './auth.js';

const app = express();
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
      : true,
  })
);

const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Trop de tentatives, réessayez plus tard' },
});

const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Trop de signalements, réessayez plus tard' },
});

const STATUTS = ['en stock', 'stock faible', 'rupture'];
const REPORT_TYPES = ['stock_incorrect', 'pharmacie_fermee', 'coordonnees_incorrectes', 'autre'];

const num = (v) => (v === null || v === undefined ? null : Number(v));

const idParam = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

function publicPharmacy(row) {
  const { owner_email, ...rest } = row;
  return { ...rest, latitude: num(row.latitude), longitude: num(row.longitude) };
}

function publicLine(row) {
  return { ...row, quantite: num(row.quantite), prix: num(row.prix) };
}

// ---------- Health ----------
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ---------- Auth ----------
app.post('/api/auth/register', authLimiter, h(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: 'E-mail invalide' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caractères' });
  }
  const existing = await queryOne('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) return res.status(409).json({ error: 'Un compte existe déjà avec cet e-mail' });

  const result = await query(
    'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)',
    [email, await hashPassword(password), 'user']
  );
  const user = { id: result.insertId, email, role: 'user' };
  res.status(201).json({ token: signToken(user), user });
}));

app.post('/api/auth/login', authLimiter, h(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const row = await queryOne('SELECT * FROM users WHERE email = ?', [email]);
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return res.status(401).json({ error: 'E-mail ou mot de passe incorrect' });
  }
  const user = { id: row.id, email: row.email, role: row.role };
  res.json({ token: signToken(user), user });
}));

app.get('/api/auth/me', requireAuth, h(async (req, res) => {
  const row = await queryOne('SELECT id, email, role, created_at FROM users WHERE id = ?', [req.user.sub]);
  if (!row) return res.status(401).json({ error: 'Compte introuvable' });
  res.json({ user: row });
}));

// ---------- Public data ----------
app.get('/api/public/data', h(async (req, res) => {
  const [pharmacies, hours, duties, medicines] = await Promise.all([
    query('SELECT * FROM pharmacies WHERE est_valide = 1 ORDER BY nom'),
    query(
      `SELECT oh.* FROM opening_hours oh
       JOIN pharmacies p ON p.id = oh.pharmacy_id
       WHERE p.est_valide = 1`
    ),
    query(
      `SELECT ds.* FROM duty_schedules ds
       JOIN pharmacies p ON p.id = ds.pharmacy_id
       WHERE p.est_valide = 1`
    ),
    query('SELECT * FROM medicines ORDER BY nom_commercial'),
  ]);
  res.json({
    pharmacies: pharmacies.map(publicPharmacy),
    hours,
    duties,
    medicines,
  });
}));

app.get('/api/public/medicines', h(async (req, res) => {
  res.json(await query('SELECT * FROM medicines ORDER BY nom_commercial'));
}));

app.get('/api/public/pharmacies/:id', h(async (req, res) => {
  const id = idParam(req.params.id);
  if (!id) return res.status(404).json({ error: 'Pharmacie introuvable' });
  const pharmacy = await queryOne(
    'SELECT * FROM pharmacies WHERE id = ? AND est_valide = 1',
    [id]
  );
  if (!pharmacy) return res.status(404).json({ error: 'Pharmacie introuvable' });

  const [hours, duties, lines, medicines] = await Promise.all([
    query('SELECT * FROM opening_hours WHERE pharmacy_id = ?', [id]),
    query('SELECT * FROM duty_schedules WHERE pharmacy_id = ? ORDER BY date_debut', [id]),
    query('SELECT * FROM pharmacy_medicines WHERE pharmacy_id = ?', [id]),
    query(
      `SELECT m.* FROM medicines m
       JOIN pharmacy_medicines pm ON pm.medicine_id = m.id
       WHERE pm.pharmacy_id = ?`,
      [id]
    ),
  ]);
  res.json({
    pharmacy: publicPharmacy(pharmacy),
    hours,
    duties,
    lines: lines.map(publicLine),
    medicines,
  });
}));

app.get('/api/public/pharmacies/:id/stock', h(async (req, res) => {
  const id = idParam(req.params.id);
  if (!id) return res.json([]);
  const rows = await query(
    `SELECT pm.* FROM pharmacy_medicines pm
     JOIN pharmacies p ON p.id = pm.pharmacy_id
     WHERE pm.pharmacy_id = ? AND p.est_valide = 1`,
    [id]
  );
  res.json(rows.map(publicLine));
}));

app.get('/api/public/medicines/:id/stock', h(async (req, res) => {
  const id = idParam(req.params.id);
  if (!id) return res.json([]);
  const rows = await query(
    `SELECT pm.* FROM pharmacy_medicines pm
     JOIN pharmacies p ON p.id = pm.pharmacy_id
     WHERE pm.medicine_id = ? AND p.est_valide = 1`,
    [id]
  );
  res.json(rows.map(publicLine));
}));

// ---------- Reports ----------
app.post('/api/reports', reportLimiter, h(async (req, res) => {
  const pharmacyId = idParam(req.body.pharmacy_id);
  const medicineId = req.body.medicine_id ? idParam(req.body.medicine_id) : null;
  if (req.body.medicine_id && medicineId === null) {
    return res.status(400).json({ error: 'Médicament invalide' });
  }
  const type = String(req.body.type || '').trim();
  const commentaire = String(req.body.commentaire || '').trim().slice(0, 500);

  if (!Number.isInteger(pharmacyId)) {
    return res.status(400).json({ error: 'Pharmacie manquante' });
  }
  if (!REPORT_TYPES.includes(type)) {
    return res.status(400).json({ error: 'Type de signalement invalide' });
  }
  const pharmacy = await queryOne('SELECT id FROM pharmacies WHERE id = ?', [pharmacyId]);
  if (!pharmacy) return res.status(404).json({ error: 'Pharmacie introuvable' });
  if (medicineId !== null) {
    const medicine = await queryOne('SELECT id FROM medicines WHERE id = ?', [medicineId]);
    if (!medicine) return res.status(404).json({ error: 'Médicament introuvable' });
  }

  // Anti-spam : ignore un signalement identique dans les 10 dernières minutes.
  const recent = await query(
    `SELECT id, commentaire, created_at FROM reports
     WHERE pharmacy_id = ? AND type = ? AND medicine_id <=> ?
     ORDER BY created_at DESC LIMIT 10`,
    [pharmacyId, type, medicineId]
  );
  const since = Date.now() - 10 * 60 * 1000;
  const duplicate = recent.some(
    (r) => new Date(r.created_at).getTime() >= since && (r.commentaire || '') === commentaire
  );
  if (duplicate) return res.json({ ok: true, duplicate: true });

  const result = await query(
    'INSERT INTO reports (pharmacy_id, medicine_id, type, commentaire, statut) VALUES (?, ?, ?, ?, ?)',
    [pharmacyId, medicineId, type, commentaire, 'en_attente']
  );
  res.status(201).json({ ok: true, id: result.insertId });
}));

// ---------- Pharmacist space ----------
function pickPharmacy(p) {
  return {
    id: p.id,
    nom: p.nom,
    quartier: p.quartier,
    ville: p.ville,
    telephone: p.telephone,
    owner_email: p.owner_email || '',
  };
}

async function loadContext(req) {
  const user = await queryOne('SELECT id, email, role FROM users WHERE id = ?', [req.user.sub]);
  if (!user) return null;
  const pharmacies = await query('SELECT * FROM pharmacies ORDER BY nom');
  const email = String(user.email).toLowerCase();
  const isAdmin = user.role === 'admin';
  const mine = pharmacies.filter(
    (p) => String(p.owner_email || '').toLowerCase() === email
  );
  return {
    user: { email: user.email, role: user.role },
    pharmacies: (isAdmin ? pharmacies : mine).map(pickPharmacy),
    pharmacy: isAdmin ? null : mine[0] ? pickPharmacy(mine[0]) : null,
    _isAdmin: isAdmin,
    _email: email,
    _all: pharmacies,
  };
}

async function assertPharmacyAccess(ctx, pharmacyId) {
  const pharmacy = ctx._all.find((p) => p.id === Number(pharmacyId));
  if (!pharmacy) return { error: [404, 'Pharmacie introuvable'] };
  const owns = String(pharmacy.owner_email || '').toLowerCase() === ctx._email;
  if (!owns && !ctx._isAdmin) {
    return { error: [403, "Cette pharmacie n'est pas rattachée à votre compte"] };
  }
  return { pharmacy };
}

app.get('/api/pharmacist/context', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { _isAdmin, _email, _all, ...publicCtx } = ctx;
  res.json(publicCtx);
}));

app.get('/api/pharmacist/pharmacies/:id/stock', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.params.id);
  if (error) return res.status(error[0]).json({ error: error[1] });
  const rows = await query('SELECT * FROM pharmacy_medicines WHERE pharmacy_id = ?', [pharmacy.id]);
  res.json(rows.map(publicLine));
}));

app.post('/api/pharmacist/stock', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.body.pharmacy_id);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const medicineId = Number(req.body.medicine_id);
  const statut = String(req.body.statut || '');
  if (!Number.isInteger(medicineId)) {
    return res.status(400).json({ error: 'Médicament manquant' });
  }
  const medicine = await queryOne('SELECT id FROM medicines WHERE id = ?', [medicineId]);
  if (!medicine) return res.status(404).json({ error: 'Médicament introuvable' });
  if (!STATUTS.includes(statut)) {
    return res.status(400).json({ error: 'Statut invalide' });
  }

  const toNum = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 9999999999.99 ? n : undefined;
  };
  const quantite = toNum(req.body.quantite);
  const prix = toNum(req.body.prix);
  if (quantite === undefined) return res.status(400).json({ error: 'Quantité invalide' });
  if (prix === undefined) return res.status(400).json({ error: 'Prix invalide' });

  await query(
    `INSERT INTO pharmacy_medicines
       (pharmacy_id, medicine_id, statut, quantite, prix, fiabilite, derniere_maj)
     VALUES (?, ?, ?, ?, ?, 'haute', NOW())
     ON DUPLICATE KEY UPDATE
       statut = VALUES(statut), quantite = VALUES(quantite), prix = VALUES(prix),
       fiabilite = 'haute', derniere_maj = NOW()`,
    [pharmacy.id, medicineId, statut, quantite, prix]
  );
  const line = await queryOne(
    'SELECT * FROM pharmacy_medicines WHERE pharmacy_id = ? AND medicine_id = ?',
    [pharmacy.id, medicineId]
  );
  res.json({ line: publicLine(line) });
}));

app.post('/api/admin/assign', requireAuth, requireAdmin, h(async (req, res) => {
  const pharmacyId = idParam(req.body.pharmacy_id);
  const target = String(req.body.email || '').trim().toLowerCase();
  if (!pharmacyId) return res.status(400).json({ error: 'Pharmacie invalide' });
  const pharmacy = await queryOne('SELECT id FROM pharmacies WHERE id = ?', [pharmacyId]);
  if (!pharmacy) return res.status(404).json({ error: 'Pharmacie introuvable' });
  if (!target.includes('@') || target.length < 5) {
    return res.status(400).json({ error: 'E-mail invalide' });
  }
  await query('UPDATE pharmacies SET owner_email = ? WHERE id = ?', [target, pharmacyId]);
  res.json({ ok: true, owner_email: target });
}));

// ---------- Error handling ----------
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Requête JSON invalide' });
  }
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`PharmoGarde API listening on http://localhost:${port}`);
});
