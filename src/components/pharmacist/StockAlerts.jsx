import React from "react";
import { AlertTriangle } from "lucide-react";

export default function StockAlerts({ alerts }) {
  if (!alerts.length) return null;
  return (
    <div className="mt-6 rounded-3xl border border-amber-200/70 bg-amber-50/60 p-5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-700" />
        <h2 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
          Alertes réapprovisionnement ({alerts.length})
        </h2>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {alerts.slice(0, 8).map(({ medicine, line, motif }) => (
          <li key={medicine.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-medium text-amber-950">
              {medicine.nom_commercial}
            </span>
            <span className="shrink-0 text-xs text-amber-800/80">
              {motif}
              {line.quantite !== null && line.quantite !== undefined
                ? ` · qté ${line.quantite}`
                : ""}
            </span>
          </li>
        ))}
      </ul>
      {alerts.length > 8 && (
        <p className="mt-2 text-xs text-amber-800/70">
          + {alerts.length - 8} autre{alerts.length - 8 > 1 ? "s" : ""} médicament
          {alerts.length - 8 > 1 ? "s" : ""} à surveiller.
        </p>
      )}
    </div>
  );
}
