import React from "react";
import { Search, X } from "lucide-react";

export default function SearchBar({ query, onChange, suggestions, onPick, selected, onClear }) {
  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] px-4 py-3">
        <div className="min-w-0">
          <p className="font-heading text-sm font-semibold text-foreground">
            {selected.nom_commercial}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {selected.dci} · {selected.forme} · {selected.dosage}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground ring-1 ring-inset ring-border transition-colors hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
          Changer
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Quel médicament cherchez-vous ?"
        autoComplete="off"
        className="w-full rounded-2xl border border-border bg-card py-4 pl-12 pr-4 text-[15px] text-foreground shadow-[0_10px_30px_-24px_rgba(11,64,48,0.5)] outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
      />
      {suggestions.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-border bg-popover shadow-xl">
          {suggestions.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onPick(m)}
                className="flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left transition-colors hover:bg-muted"
              >
                <span className="text-sm font-semibold text-foreground">{m.nom_commercial}</span>
                <span className="text-xs text-muted-foreground">
                  {m.dci} · {m.dosage} · {m.categorie}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}