import React from "react";
import { History } from "lucide-react";
import { formatDateFr, formatPrice } from "@/lib/pharma";

export default function StockHistory({ entries }) {
  if (!entries.length) return null;
  return (
    <details className="mt-6 rounded-3xl border border-border/70 bg-card p-5">
      <summary className="flex cursor-pointer items-center gap-2 font-heading text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
        <History className="h-4 w-4" />
        Historique des modifications ({entries.length})
      </summary>
      <ul className="mt-3 divide-y divide-border/60">
        {entries.map((e) => (
          <li key={e.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{e.nom_commercial}</p>
              <p className="text-[11px] text-muted-foreground">
                {e.statut}
                {e.quantite !== null && e.quantite !== undefined ? ` · qté ${e.quantite}` : ""}
                {formatPrice(e.prix) ? ` · ${formatPrice(e.prix)}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right text-[11px] text-muted-foreground">
              <p>{formatDateFr(e.created_at?.slice(0, 10))}</p>
              {e.changed_by && <p className="truncate">{e.changed_by}</p>}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
