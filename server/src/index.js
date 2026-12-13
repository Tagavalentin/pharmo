import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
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
  const pharmacy = await queryOne('SELECT id, nom, owner_email FROM pharmacies WHERE id = ?', [pharmacyId]);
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
  await notifyByEmail(pharmacy.owner_email, {
    type: 'report',
    message: `Nouveau signalement « ${type} » sur ${pharmacy.nom}.`,
    pharmacyId,
  });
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

// ---------- Stock helpers ----------
function validateStockInput(body) {
  const statut = String(body.statut || '');
  if (!STATUTS.includes(statut)) return { error: 'Statut invalide' };
  const toNum = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 9999999999.99 ? n : undefined;
  };
  const quantite = toNum(body.quantite);
  const prix = toNum(body.prix);
  if (quantite === undefined) return { error: 'Quantité invalide' };
  if (prix === undefined) return { error: 'Prix invalide' };
  return { data: { statut, quantite, prix } };
}

async function upsertStockLine(pharmacyId, medicineId, data, changedBy) {
  await query(
    `INSERT INTO pharmacy_medicines
       (pharmacy_id, medicine_id, statut, quantite, prix, fiabilite, derniere_maj)
     VALUES (?, ?, ?, ?, ?, 'haute', NOW())
     ON DUPLICATE KEY UPDATE
       statut = VALUES(statut), quantite = VALUES(quantite), prix = VALUES(prix),
       fiabilite = 'haute', derniere_maj = NOW()`,
    [pharmacyId, medicineId, data.statut, data.quantite, data.prix]
  );
  await query(
    `INSERT INTO stock_history (pharmacy_id, medicine_id, statut, quantite, prix, changed_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [pharmacyId, medicineId, data.statut, data.quantite, data.prix, changedBy]
  );
  return queryOne(
    'SELECT * FROM pharmacy_medicines WHERE pharmacy_id = ? AND medicine_id = ?',
    [pharmacyId, medicineId]
  );
}

async function notifyByEmail(email, { type, message, pharmacyId = null }) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return;
  const user = await queryOne('SELECT id FROM users WHERE email = ?', [target]);
  if (!user) return;
  await query(
    'INSERT INTO notifications (user_id, pharmacy_id, type, message) VALUES (?, ?, ?, ?)',
    [user.id, pharmacyId, type, message]
  );
}

const csvCell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

app.post('/api/pharmacist/stock', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.body.pharmacy_id);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const medicineId = idParam(req.body.medicine_id);
  if (!medicineId) return res.status(400).json({ error: 'Médicament manquant' });
  const medicine = await queryOne('SELECT id FROM medicines WHERE id = ?', [medicineId]);
  if (!medicine) return res.status(404).json({ error: 'Médicament introuvable' });

  const check = validateStockInput(req.body);
  if (check.error) return res.status(400).json({ error: check.error });

  const line = await upsertStockLine(pharmacy.id, medicineId, check.data, ctx.user.email);
  res.json({ line: publicLine(line) });
}));

app.post('/api/pharmacist/stock/bulk', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.body.pharmacy_id);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const updates = Array.isArray(req.body.updates) ? req.body.updates.slice(0, 500) : null;
  if (!updates || updates.length === 0) {
    return res.status(400).json({ error: 'Liste de mises à jour invalide' });
  }
  const validIds = new Set(
    (await query('SELECT id FROM medicines')).map((m) => m.id)
  );
  // Champ vide = conserver la valeur actuelle (évite d'effacer en masse).
  const current = new Map(
    (await query('SELECT medicine_id, quantite, prix FROM pharmacy_medicines WHERE pharmacy_id = ?', [pharmacy.id]))
      .map((r) => [r.medicine_id, r])
  );

  const result = { updated: 0, errors: [] };
  for (const u of updates) {
    const medicineId = idParam(u?.medicine_id ?? u?.id);
    const check = validateStockInput(u || {});
    if (!medicineId || !validIds.has(medicineId) || check.error) {
      result.errors.push({
        medicine_id: u?.medicine_id ?? u?.id ?? null,
        error: check.error || 'Médicament invalide',
      });
      continue;
    }
    const keep = current.get(medicineId);
    const merged = { ...check.data };
    if ((u?.quantite === '' || u?.quantite === undefined || u?.quantite === null) && keep) {
      merged.quantite = num(keep.quantite);
    }
    if ((u?.prix === '' || u?.prix === undefined || u?.prix === null) && keep) {
      merged.prix = num(keep.prix);
    }
    await upsertStockLine(pharmacy.id, medicineId, merged, ctx.user.email);
    result.updated += 1;
  }
  res.json(result);
}));

app.post('/api/pharmacist/stock/import', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.body.pharmacy_id);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 1000) : null;
  if (!rows || rows.length === 0) {
    return res.status(400).json({ error: 'Fichier vide ou invalide' });
  }

  const medicines = await query('SELECT * FROM medicines');
  const byId = new Map(medicines.map((m) => [m.id, m]));
  const norm = (s) => String(s || '').trim().toLowerCase();
  const byName = new Map();
  const byDci = new Map();
  for (const m of medicines) {
    if (!byName.has(norm(m.nom_commercial))) byName.set(norm(m.nom_commercial), m);
    if (!byDci.has(norm(m.dci))) byDci.set(norm(m.dci), m);
  }
  const resolve = (row) => {
    const id = idParam(row.medicine_id);
    if (id && byId.has(id)) return byId.get(id);
    const name = norm(row.nom_commercial || row.nom || row.medicine || row.dci);
    return byName.get(name) || byDci.get(name) || null;
  };

  // Champ vide = conserver la valeur actuelle.
  const current = new Map(
    (await query('SELECT medicine_id, quantite, prix FROM pharmacy_medicines WHERE pharmacy_id = ?', [pharmacy.id]))
      .map((r) => [r.medicine_id, r])
  );

  const result = { updated: 0, skipped: 0, errors: [] };
  for (const row of rows) {
    const ref = row.nom_commercial || row.nom || row.medicine_id || '?';
    const check = validateStockInput(row);
    const medicine = resolve(row);
    if (check.error || !medicine) {
      result.errors.push({ reference: String(ref), error: check.error || 'Médicament introuvable' });
      continue;
    }
    const keep = current.get(medicine.id);
    const merged = { ...check.data };
    if ((row.quantite === '' || row.quantite === undefined || row.quantite === null) && keep) {
      merged.quantite = num(keep.quantite);
    }
    if ((row.prix === '' || row.prix === undefined || row.prix === null) && keep) {
      merged.prix = num(keep.prix);
    }
    await upsertStockLine(pharmacy.id, medicine.id, merged, ctx.user.email);
    result.updated += 1;
  }
  result.skipped = rows.length - result.updated - result.errors.length;
  res.json(result);
}));

app.get('/api/pharmacist/stock-history', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const pharmacyId = idParam(req.query.pharmacy_id);
  if (!pharmacyId) return res.status(400).json({ error: 'Pharmacie invalide' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, pharmacyId);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const rows = await query(
    `SELECT sh.*, m.nom_commercial, m.dci
     FROM stock_history sh
     JOIN medicines m ON m.id = sh.medicine_id
     WHERE sh.pharmacy_id = ?
     ORDER BY sh.created_at DESC, sh.id DESC
     LIMIT 100`,
    [pharmacy.id]
  );
  res.json(rows);
}));

app.get('/api/pharmacist/pharmacies/:id/stock.csv', requireAuth, h(async (req, res) => {
  const ctx = await loadContext(req);
  if (!ctx) return res.status(401).json({ error: 'Compte introuvable' });
  const { pharmacy, error } = await assertPharmacyAccess(ctx, req.params.id);
  if (error) return res.status(error[0]).json({ error: error[1] });

  const rows = await query(
    `SELECT pm.statut, pm.quantite, pm.prix, pm.derniere_maj,
            m.id AS medicine_id, m.nom_commercial, m.dci, m.forme, m.dosage
     FROM pharmacy_medicines pm
     JOIN medicines m ON m.id = pm.medicine_id
     WHERE pm.pharmacy_id = ?
     ORDER BY m.nom_commercial`,
    [pharmacy.id]
  );

  const header = 'medicine_id;nom_commercial;dci;forme;dosage;statut;quantite;prix;derniere_maj';
  const lines = rows.map((r) =>
    [
      r.medicine_id, r.nom_commercial, r.dci, r.forme, r.dosage,
      r.statut, r.quantite, r.prix, r.derniere_maj,
    ].map(csvCell).join(';')
  );
  const csv = [header, ...lines].join('\r\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="stock-${pharmacy.id}.csv"`
  );
  res.send('﻿' + csv);
}));

// ---------- Notifications ----------
app.get('/api/notifications', requireAuth, h(async (req, res) => {
  const [rows, countRows] = await Promise.all([
    query(
      `SELECT n.*, p.nom AS pharmacy_nom
       FROM notifications n
       LEFT JOIN pharmacies p ON p.id = n.pharmacy_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 50`,
      [req.user.sub]
    ),
    query('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0', [
      req.user.sub,
    ]),
  ]);
  res.json({
    notifications: rows.map((n) => ({ ...n, is_read: !!n.is_read })),
    unread: Number(countRows[0]?.count || 0),
  });
}));

app.post('/api/notifications/read-all', requireAuth, h(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [
    req.user.sub,
  ]);
  res.json({ ok: true });
}));

app.post('/api/notifications/:id/read', requireAuth, h(async (req, res) => {
  const id = idParam(req.params.id);
  if (!id) return res.status(400).json({ error: 'Notification invalide' });
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [
    id,
    req.user.sub,
  ]);
  res.json({ ok: true });
}));

app.post('/api/admin/assign', requireAuth, requireAdmin, h(async (req, res) => {
  const pharmacyId = idParam(req.body.pharmacy_id);
  const target = String(req.body.email || '').trim().toLowerCase();
  if (!pharmacyId) return res.status(400).json({ error: 'Pharmacie invalide' });
  const pharmacy = await queryOne('SELECT id, nom FROM pharmacies WHERE id = ?', [pharmacyId]);
  if (!pharmacy) return res.status(404).json({ error: 'Pharmacie introuvable' });
  if (!target.includes('@') || target.length < 5) {
    return res.status(400).json({ error: 'E-mail invalide' });
  }
  await query('UPDATE pharmacies SET owner_email = ? WHERE id = ?', [target, pharmacyId]);
  await notifyByEmail(target, {
    type: 'assign',
    message: `Vous êtes désormais rattaché à la pharmacie ${pharmacy.nom}.`,
    pharmacyId,
  });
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
