# Pharmo Garde

Application de recherche de pharmacies à Lomé (Togo) : horaires d'ouverture,
gardes, stock de médicaments et espace pharmacien.

- **Frontend** : React + Vite (`src/`)
- **Backend** : Node.js + Express + MySQL (`server/`)
- **Auth** : JWT (email/password, bcrypt)

## Prérequis

- Node.js 20+
- MySQL 8 / MariaDB (ou Docker)

## Démarrage

### 1. Base de données

Option A — Docker (depuis `server/`) :

```bash
cd server
docker compose up -d db
```

Option B — serveur MySQL existant : créez la base et chargez le schéma :

```bash
mysql -u root < server/schema.sql
mysql -u root pharmo < server/seed.sql
```

### 2. Backend

```bash
cd server
cp .env.example .env   # ajustez DB_* et JWT_SECRET
npm install
npm run dev            # http://localhost:3001
```

### 3. Frontend

```bash
npm install
npm run dev            # http://localhost:5173 (proxy /api → :3001)
```

Le frontend appelle `/api/*`, redirigé vers le backend par le proxy Vite
(configurable via `VITE_API_PROXY_TARGET`).

## Comptes de test (seed)

- `admin@pharmagarde.tg` / `password` — rôle admin, voit toutes les pharmacies
- Toute inscription via `/register` crée un compte `user`

Pour rattacher un pharmacien : connectez-vous en admin → `/pharmacien` →
« Rattacher un pharmacien » avec l'e-mail de son compte.

## Structure

```
src/            Frontend React (pages, components, lib, api/client.js)
server/
  schema.sql    Schéma MySQL
  seed.sql      Données d'exemple
  src/index.js  API REST (auth, public, pharmacist, admin, reports)
  src/db.js     Pool mysql2
  src/auth.js   JWT + bcrypt
base44/         Ancienne config Base44 (inutilisée, conservée pour référence)
```

## API (résumé)

| Méthode | Route | Accès |
|---|---|---|
| POST | `/api/auth/register` `/api/auth/login` | public |
| GET | `/api/auth/me` | JWT |
| GET | `/api/public/data` | public |
| GET | `/api/public/pharmacies/:id` | public |
| GET | `/api/public/medicines/:id/stock` | public |
| POST | `/api/reports` | public (anti-spam 10 min) |
| GET | `/api/pharmacist/context` | JWT |
| GET/POST | `/api/pharmacist/pharmacies/:id/stock`, `/api/pharmacist/stock` | JWT + propriétaire/admin |
| POST | `/api/admin/assign` | JWT + admin |

Le « temps réel » des stocks est assuré par un polling 30 s côté client
(`pollStock` dans `src/lib/pharmacyData.js`).
