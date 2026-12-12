import { api } from "@/api/client";

// Cache local des données publiques : affichage immédiat au retour sur l'app,
// puis rafraîchissement en arrière-plan (utile en connexion faible).
const PREFIX = "pharmagarde:v2:";
const TTL_MS = 3 * 60 * 1000;

function readCache(key) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.at === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // stockage plein ou navigation privée : on continue sans cache
  }
}

const inFlight = new Map();

function fetchOnce(key, fetcher) {
  if (inFlight.has(key)) return inFlight.get(key);
  const promise = fetcher()
    .then((data) => {
      writeCache(key, data);
      return data;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

export function readPublicSnapshot() {
  const parts = ["pharmacies", "hours", "duties", "medicines"].map(readCache);
  if (parts.some((part) => !part)) return null;
  const [pharmacies, hours, duties, medicines] = parts;
  return {
    data: {
      pharmacies: pharmacies.data,
      hours: hours.data,
      duties: duties.data,
      medicines: medicines.data,
    },
    fresh: Date.now() - Math.min(...parts.map((part) => part.at)) < TTL_MS,
  };
}

export function fetchPublicData() {
  return fetchOnce("public-data", () => api.get("/public/data")).then((data) => {
    for (const key of ["pharmacies", "hours", "duties", "medicines"]) {
      writeCache(key, data[key] ?? []);
    }
    return data;
  });
}

export function readStock(medicineId) {
  return readCache(`stock:${medicineId}`)?.data ?? null;
}

export function fetchStock(medicineId) {
  return fetchOnce(`stock:${medicineId}`, () =>
    api.get(`/public/medicines/${medicineId}/stock`)
  );
}

export function fetchPharmacyBundle(id) {
  return api.get(`/public/pharmacies/${id}`);
}

export function fetchMedicines() {
  return api.get("/public/medicines");
}

// Rechargement périodique d'une liste de lignes de stock (remplace le temps réel).
// path : endpoint renvoyant un tableau de lignes.
// cacheKey : clé de cache local à alimenter (optionnel).
// Retourne une fonction de nettoyage.
export function pollStock(path, onLines, { intervalMs = 30000, cacheKey } = {}) {
  let alive = true;
  const load = () =>
    api
      .get(path)
      .then((lines) => {
        const list = Array.isArray(lines) ? lines : [];
        if (cacheKey) writeCache(cacheKey, list);
        if (alive) onLines(list);
      })
      .catch(() => {});
  load();
  const timer = setInterval(load, intervalMs);
  return () => {
    alive = false;
    clearInterval(timer);
  };
}
