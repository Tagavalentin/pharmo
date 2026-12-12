export const LOME_CENTER = { lat: 6.1319, lng: 1.2228 };
export const STALE_HOURS = 48;

export const DAY_NAMES = [
  "",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

export function haversineKm(a, b) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toMinutes(value) {
  if (!value) return null;
  const [h, m] = String(value).split(":");
  const hours = Number(h);
  if (Number.isNaN(hours)) return null;
  return hours * 60 + (Number(m) || 0);
}

export function todayIndex(date = new Date()) {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

export function isOnDuty(pharmacyId, duties, now = new Date()) {
  const today = localDateKey(now);
  return duties.some(
    (d) => d.pharmacy_id === pharmacyId && d.date_debut <= today && today <= d.date_fin
  );
}

export function openState(pharmacy, hours, duties, now = new Date()) {
  const index = todayIndex(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const today = hours.filter(
    (h) => h.pharmacy_id === pharmacy.id && Number(h.jour_semaine) === index
  );

  const openByHours = today.some((h) => {
    if (h.ferme) return false;
    const start = toMinutes(h.heure_ouverture);
    const end = toMinutes(h.heure_fermeture);
    if (start === null || end === null) return false;
    return end > start
      ? minutes >= start && minutes < end
      : minutes >= start || minutes < end;
  });

  const onDuty = isOnDuty(pharmacy.id, duties, now);
  const range = today.find((h) => !h.ferme && h.heure_ouverture);

  let todayHours = "Fermé aujourd'hui";
  if (openByHours && range)
    todayHours = `${range.heure_ouverture} – ${range.heure_fermeture}`;
  else if (onDuty) todayHours = "De garde aujourd'hui";

  return {
    open: openByHours || onDuty,
    onDuty,
    todayHours,
  };
}

export function stockStatus(line) {
  const stamp = line.derniere_maj || line.updated_date;
  const hours = stamp ? (Date.now() - new Date(stamp).getTime()) / 3600000 : Infinity;
  const stale = hours > STALE_HOURS;

  if (line.statut === "rupture")
    return { key: "rupture", label: "Rupture", tone: "rose", stale, hours };
  if (stale)
    return { key: "a_confirmer", label: "À confirmer", tone: "slate", stale, hours };
  if (line.statut === "stock faible")
    return { key: "faible", label: "Stock faible", tone: "amber", stale, hours };
  return { key: "en_stock", label: "En stock", tone: "emerald", stale, hours };
}

export function freshnessLabel(hours) {
  if (!Number.isFinite(hours)) return "mise à jour inconnue";
  if (hours < 1) return "mis à jour à l'instant";
  if (hours < 24) return `mis à jour il y a ${Math.round(hours)} h`;
  const days = Math.floor(hours / 24);
  return `mis à jour il y a ${days} jour${days > 1 ? "s" : ""}`;
}

export function formatDistance(km) {
  if (km === null || km === undefined) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function formatPrice(prix) {
  if (prix === null || prix === undefined || prix === "") return null;
  const value = Number(prix);
  if (!Number.isFinite(value)) return null;
  return `${value.toLocaleString("fr-FR")} FCFA`;
}

export function formatDateFr(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function telHref(telephone) {
  return `tel:${String(telephone || "").replace(/[^\d+]/g, "")}`;
}

export function itineraryHref(pharmacy) {
  return `https://www.google.com/maps/dir/?api=1&destination=${pharmacy.latitude},${pharmacy.longitude}`;
}