import React from "react";
import { Link } from "react-router-dom";
import { Phone, ChevronRight, Navigation } from "lucide-react";
import StatusPill from "@/components/pharma/StatusPill";
import {
  formatDistance,
  formatPrice,
  freshnessLabel,
  itineraryHref,
  stockStatus,
  telHref,
} from "@/lib/pharma";

export default function PharmacyCard({ item }) {
  const { pharmacy, open, onDuty, todayHours, line, distance } = item;
  const status = line ? stockStatus(line) : null;

  return (
    <article className="group relative rounded-3xl border border-border/70 bg-card p-5 transition-all duration-300 hover:border-primary/25 hover:shadow-[0_18px_40px_-28px_rgba(11,64,48,0.45)]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-heading text-[17px] font-semibold leading-tight tracking-tight text-foreground">
            <Link to={`/pharmacie/${pharmacy.id}${item.linkQuery || ""}`} className="after:absolute after:inset-0">
              {pharmacy.nom}
            </Link>
          </h3>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {pharmacy.quartier} · {pharmacy.ville}
          </p>
        </div>
        {distance !== null && distance !== undefined && (
          <span className="shrink-0 rounded-full bg-secondary px-3 py-1 font-heading text-xs font-bold tabular-nums text-secondary-foreground">
            {formatDistance(distance)}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <StatusPill tone={open ? "emerald" : "slate"}>{open ? "Ouverte" : "Fermée"}</StatusPill>
        {onDuty && <StatusPill tone="amber">De garde</StatusPill>}
        <span className="pl-1 text-xs text-muted-foreground">{todayHours}</span>
      </div>

      {status && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-muted/60 px-3.5 py-2.5">
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
          {formatPrice(line.prix) && (
            <span className="font-heading text-sm font-semibold text-foreground">
              {formatPrice(line.prix)}
            </span>
          )}
          <span className="text-[11px] text-muted-foreground">{freshnessLabel(status.hours)}</span>
        </div>
      )}

      <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
        <a
          href={telHref(pharmacy.telephone)}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Phone className="h-3.5 w-3.5" />
          Appeler
        </a>
        <a
          href={itineraryHref(pharmacy)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <Navigation className="h-3.5 w-3.5" />
          Itinéraire
        </a>
        <Link
          to={`/pharmacie/${pharmacy.id}${item.linkQuery || ""}`}
          className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Voir la fiche
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}