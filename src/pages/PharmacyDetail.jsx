import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Phone,
  Navigation,
  Flag,
  MapPin,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import StatusPill from "@/components/pharma/StatusPill";
import { fetchPharmacyBundle, pollStock } from "@/lib/pharmacyData";
import ReportDialog from "@/components/pharma/ReportDialog";
import {
  haversineKm,
  openState,
  stockStatus,
  freshnessLabel,
  formatDistance,
  formatPrice,
  formatDateFr,
  todayIndex,
  DAY_NAMES,
  telHref,
  itineraryHref,
  localDateKey,
} from "@/lib/pharma";

export default function PharmacyDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [pharmacy, setPharmacy] = useState(null);
  const [hours, setHours] = useState([]);
  const [duties, setDuties] = useState([]);
  const [lines, setLines] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await fetchPharmacyBundle(id);
        if (!alive) return;
        setPharmacy(data.pharmacy);
        setHours(data.hours);
        setDuties(data.duties);
        setLines(data.lines);
        setMedicines(data.medicines);
      } catch (err) {
        if (alive) setNotFound(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!pharmacy) return undefined;
    return pollStock(`/public/pharmacies/${id}/stock`, setLines);
  }, [id, pharmacy]);

  useEffect(() => {
    if (!notFound) return;
    const meta = document.createElement("meta");
    meta.name = "prerender-status-code";
    meta.content = "404";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [notFound]);

  const geo = useMemo(() => {
    const lat = Number(params.get("lat"));
    const lng = Number(params.get("lng"));
    return Number.isFinite(lat) && Number.isFinite(lng) && params.get("lat") ? { lat, lng } : null;
  }, [params]);

  const state = useMemo(
    () => (pharmacy ? openState(pharmacy, hours, duties) : null),
    [pharmacy, hours, duties]
  );

  const distance = useMemo(
    () =>
      pharmacy && geo
        ? haversineKm(geo, { lat: pharmacy.latitude, lng: pharmacy.longitude })
        : null,
    [pharmacy, geo]
  );

  const stock = useMemo(() => {
    const byId = new Map(medicines.map((m) => [m.id, m]));
    return lines
      .map((line) => ({ line, medicine: byId.get(line.medicine_id) }))
      .filter((row) => row.medicine)
      .sort((a, b) => {
        const rank = (row) => (row.line.statut === "rupture" ? 1 : 0);
        return rank(a) - rank(b) || a.medicine.nom_commercial.localeCompare(b.medicine.nom_commercial, "fr");
      });
  }, [lines, medicines]);

  const upcomingDuties = useMemo(() => {
    const today = localDateKey();
    return duties.filter((d) => d.date_fin >= today).sort((a, b) => a.date_debut.localeCompare(b.date_debut));
  }, [duties]);

  const hoursByDay = useMemo(() => {
    const map = new Map(hours.map((h) => [Number(h.jour_semaine), h]));
    return [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, entry: map.get(day) }));
  }, [hours]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound || !pharmacy) {
    return (
      <div className="py-20 text-center">
        <h1 className="font-heading text-xl font-bold">Pharmacie introuvable</h1>
        <p className="mt-2 text-sm text-muted-foreground">Cette fiche n'existe pas ou a été retirée.</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Retour à la recherche
        </Link>
      </div>
    );
  }

  const today = todayIndex();

  return (
    <div className="pt-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Toutes les pharmacies
      </Link>

      <header className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={state.open ? "emerald" : "slate"}>
            {state.open ? "Ouverte" : "Fermée"}
          </StatusPill>
          {state.onDuty && <StatusPill tone="amber">De garde</StatusPill>}
          {distance !== null && (
            <span className="text-xs font-semibold text-muted-foreground">
              à {formatDistance(distance)}
            </span>
          )}
        </div>
        <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight text-foreground sm:text-5xl">
          {pharmacy.nom}
        </h1>
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
          {pharmacy.adresse}, {pharmacy.quartier} · {pharmacy.ville}
        </p>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <a
          href={telHref(pharmacy.telephone)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Phone className="h-4 w-4" />
          {pharmacy.telephone}
        </a>
        <a
          href={itineraryHref(pharmacy)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <Navigation className="h-4 w-4" />
          Itinéraire
        </a>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <Flag className="h-4 w-4" />
          Signaler
        </button>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-3xl border border-border/70 bg-card p-5">
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Médicaments
          </h2>
          {stock.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Aucun stock publié pour cette pharmacie. Appelez-la pour vérifier.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border/70">
              {stock.map(({ line, medicine }) => {
                const status = stockStatus(line);
                return (
                  <li key={line.id} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{medicine.nom_commercial}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {medicine.dci} · {medicine.forme} · {medicine.dosage}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {freshnessLabel(status.hours)}
                      </p>
                      {line.fiabilite === "faible" && (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          Information signalée
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                      {formatPrice(line.prix) && (
                        <span className="text-xs font-semibold tabular-nums text-foreground">
                          {formatPrice(line.prix)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-3xl border border-border/70 bg-card p-5">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Horaires
            </h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {hoursByDay.map(({ day, entry }) => (
                <li
                  key={day}
                  className={
                    day === today
                      ? "flex justify-between rounded-lg bg-primary/[0.06] px-2 py-1 font-semibold text-foreground"
                      : "flex justify-between px-2 py-1 text-muted-foreground"
                  }
                >
                  <span>{DAY_NAMES[day]}</span>
                  <span className="tabular-nums">
                    {!entry || entry.ferme || !entry.heure_ouverture
                      ? "Fermé"
                      : `${entry.heure_ouverture} – ${entry.heure_fermeture}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-amber-200/70 bg-amber-50/60 p-5">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
              Garde
            </h2>
            {upcomingDuties.length === 0 ? (
              <p className="mt-2 text-sm text-amber-900/70">Aucune garde programmée.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-amber-950">
                {upcomingDuties.map((d) => (
                  <li key={d.id}>
                    {d.date_debut === d.date_fin
                      ? `Le ${formatDateFr(d.date_debut)}`
                      : `Du ${formatDateFr(d.date_debut)} au ${formatDateFr(d.date_fin)}`}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <p className="mt-6 rounded-2xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Ces informations sont déclarées par la pharmacie et peuvent évoluer. Appelez avant de vous
        déplacer.
      </p>

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        pharmacyId={pharmacy.id}
        medicineId={null}
      />
    </div>
  );
}