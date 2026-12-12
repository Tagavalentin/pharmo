import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, LogOut, Search, ShieldAlert } from "lucide-react";
import { api } from "@/api/client";
import { useAuth } from "@/lib/AuthContext";
import PharmacyAccessPanel from "@/components/pharmacist/PharmacyAccessPanel";
import StockRow from "@/components/pharmacist/StockRow";
import { normalize } from "@/lib/pharma";
import { pollStock } from "@/lib/pharmacyData";

export default function Pharmacist() {
  const { logout } = useAuth();
  const [ctx, setCtx] = useState(null);
  const [pharmacyId, setPharmacyId] = useState("");
  const [lines, setLines] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadContext = async () => {
    const data = await api.get("/pharmacist/context");
    setCtx(data);
    setPharmacyId(
      (current) => current || data.pharmacy?.id || data.pharmacies[0]?.id || ""
    );
    return data;
  };

  useEffect(() => {
    (async () => {
      try {
        await loadContext();
      } catch (err) {
        setError(err?.response?.data?.error || "Impossible de charger votre espace.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .get("/public/medicines")
      .then((list) => {
        if (alive) setMedicines(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!pharmacyId) {
      setLines([]);
      return undefined;
    }
    return pollStock(`/pharmacist/pharmacies/${pharmacyId}/stock`, setLines);
  }, [pharmacyId]);

  const saveLine = async (medicine, values) => {
    const { line } = await api.post("/pharmacist/stock", {
      pharmacy_id: pharmacyId,
      medicine_id: medicine.id,
      ...values,
    });
    setLines((prev) => [...prev.filter((l) => l.medicine_id !== medicine.id), line]);
    return line;
  };

  const assign = async (email) => {
    await api.post("/admin/assign", { pharmacy_id: pharmacyId, email });
    await loadContext();
  };

  const visibleMedicines = useMemo(() => {
    const needle = normalize(query).trim();
    if (!needle) return medicines;
    return medicines.filter(
      (m) =>
        normalize(m.nom_commercial).includes(needle) || normalize(m.dci).includes(needle)
    );
  }, [medicines, query]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card p-6 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-destructive" />
        <p className="mt-3 font-heading text-base font-semibold text-foreground">{error}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-primary underline">
          Retour à la recherche
        </Link>
      </div>
    );
  }

  if (!ctx.pharmacies.length) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-muted-foreground/70" />
        <p className="mt-4 font-heading text-lg font-semibold text-foreground">
          Compte non rattaché à une pharmacie
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Votre compte ({ctx.user.email}) n'est lié à aucune pharmacie. Demandez à
          l'administrateur de rattacher votre e-mail à votre officine.
        </p>
        <Link to="/" className="mt-5 inline-block text-sm font-semibold text-primary underline">
          Retour à la recherche
        </Link>
      </div>
    );
  }

  const publishedCount = lines.length;

  return (
    <div className="mx-auto max-w-3xl pb-10">
      <div className="mt-10 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Espace pharmacien
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-foreground sm:text-4xl">
            Mettre à jour votre stock
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Statut et quantité publiés immédiatement auprès des patients. {publishedCount} médicament
            {publishedCount > 1 ? "s" : ""} publié{publishedCount > 1 ? "s" : ""}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => logout(true)}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <LogOut className="h-3.5 w-3.5" />
          Se déconnecter
        </button>
      </div>

      <div className="mt-6">
        <PharmacyAccessPanel
          ctx={ctx}
          pharmacyId={pharmacyId}
          onSelect={setPharmacyId}
          onAssign={assign}
        />
      </div>

      <div className="mt-8">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un médicament du catalogue"
            className="w-full rounded-2xl border border-border bg-card py-3.5 pl-11 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
          />
        </div>

        <div className="mt-4 space-y-3">
          {visibleMedicines.map((medicine) => (
            <StockRow
              key={medicine.id}
              medicine={medicine}
              line={lines.find((l) => l.medicine_id === medicine.id)}
              onSave={(values) => saveLine(medicine, values)}
            />
          ))}

          {visibleMedicines.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-card/60 px-4 py-8 text-center text-sm text-muted-foreground">
              Aucun médicament ne correspond à cette recherche.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}