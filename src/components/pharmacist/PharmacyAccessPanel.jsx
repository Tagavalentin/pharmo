import React, { useState } from "react";
import { MapPin } from "lucide-react";

export default function PharmacyAccessPanel({ ctx, pharmacyId, onSelect, onAssign }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const pharmacy = ctx.pharmacies.find((p) => p.id === pharmacyId);
  const isAdmin = ctx.user?.role === "admin";

  const assign = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await onAssign(email);
      setMessage("Pharmacie rattachée à " + email.trim().toLowerCase());
      setEmail("");
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Rattachement impossible");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Pharmacie gérée
          </p>
          <p className="mt-1 font-heading text-lg font-semibold text-foreground">
            {pharmacy ? pharmacy.nom : "Aucune sélection"}
          </p>
          {pharmacy && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {pharmacy.quartier} · {pharmacy.ville}
            </p>
          )}
        </div>

        {ctx.pharmacies.length > 1 && (
          <label className="w-full sm:w-64">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Changer de pharmacie
            </span>
            <select
              value={pharmacyId}
              onChange={(e) => onSelect(e.target.value)}
              className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
            >
              {ctx.pharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {isAdmin && (
        <form onSubmit={assign} className="mt-4 border-t border-border/70 pt-4">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Rattacher un pharmacien (e-mail du compte)
            </span>
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pharmacien@exemple.tg"
                className="min-w-0 flex-1 rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
              />
              <button
                type="submit"
                disabled={busy || !email}
                className="rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-muted disabled:opacity-60"
              >
                Rattacher
              </button>
            </div>
          </label>
          {message && <p className="mt-2 text-xs font-medium text-emerald-700">{message}</p>}
          {error && <p className="mt-2 text-xs font-medium text-destructive">{error}</p>}
        </form>
      )}
    </div>
  );
}