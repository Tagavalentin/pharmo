import React, { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { freshnessLabel } from "@/lib/pharma";

const STATUTS = [
  { value: "en stock", label: "En stock" },
  { value: "stock faible", label: "Stock faible" },
  { value: "rupture", label: "Rupture" },
];

export default function StockRow({ medicine, line, onSave }) {
  const [statut, setStatut] = useState(line?.statut || "en stock");
  const [quantite, setQuantite] = useState(line?.quantite ?? "");
  const [prix, setPrix] = useState(line?.prix ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setStatut(line?.statut || "en stock");
    setQuantite(line?.quantite ?? "");
    setPrix(line?.prix ?? "");
  }, [medicine.id, line?.id]);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      await onSave({ statut, quantite, prix });
      setSaved(true);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Enregistrement impossible");
    } finally {
      setSaving(false);
    }
  };

  const hours = line?.derniere_maj
    ? (Date.now() - new Date(line.derniere_maj).getTime()) / 3600000
    : null;

  return (
    <form
      onSubmit={submit}
      className="rounded-3xl border border-border/70 bg-card p-4 transition-colors hover:border-primary/25"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-heading text-sm font-semibold text-foreground">
            {medicine.nom_commercial}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {medicine.dci} · {medicine.dosage} · {medicine.forme}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {hours === null ? "Jamais publié" : freshnessLabel(hours)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-[125px] flex-1">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Statut
          </span>
          <select
            value={statut}
            onChange={(e) => setStatut(e.target.value)}
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
          >
            {STATUTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="w-24">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Quantité
          </span>
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
            placeholder="—"
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm tabular-nums text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
          />
        </label>

        <label className="w-28">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Prix (FCFA)
          </span>
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={prix}
            onChange={(e) => setPrix(e.target.value)}
            placeholder="—"
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm tabular-nums text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          Enregistrer
        </button>
      </div>

      {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
      {saved && !error && (
        <p className="mt-2 text-xs font-medium text-emerald-700">
          Enregistré · visible par les patients
        </p>
      )}
    </form>
  );
}