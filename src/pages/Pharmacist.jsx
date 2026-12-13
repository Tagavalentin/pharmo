import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Loader2,
  LogOut,
  Search,
  ShieldAlert,
  Download,
  Upload,
  Layers,
} from "lucide-react";
import { api, getToken } from "@/api/client";
import { useAuth } from "@/lib/AuthContext";
import PharmacyAccessPanel from "@/components/pharmacist/PharmacyAccessPanel";
import StockRow from "@/components/pharmacist/StockRow";
import StockAlerts from "@/components/pharmacist/StockAlerts";
import NotificationsPanel from "@/components/pharmacist/NotificationsPanel";
import StockHistory from "@/components/pharmacist/StockHistory";
import { normalize } from "@/lib/pharma";
import { pollStock } from "@/lib/pharmacyData";
import { parseCsv } from "@/lib/csv";

const SEUIL_QUANTITE = 10;
const BULK_STATUTS = [
  { value: "en stock", label: "En stock" },
  { value: "stock faible", label: "Stock faible" },
  { value: "rupture", label: "Rupture" },
];

export default function Pharmacist() {
  const { logout } = useAuth();
  const [ctx, setCtx] = useState(null);
  const [pharmacyId, setPharmacyId] = useState("");
  const [lines, setLines] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState({ list: [], unread: 0 });
  const [history, setHistory] = useState([]);
  const [bulk, setBulk] = useState({ statut: "en stock", quantite: "", prix: "" });
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState("");
  const [ioBusy, setIoBusy] = useState(false);
  const [ioMsg, setIoMsg] = useState("");
  const fileRef = useRef(null);

  const loadContext = async () => {
    const data = await api.get("/pharmacist/context");
    setCtx(data);
    setPharmacyId(
      (current) => current || data.pharmacy?.id || data.pharmacies[0]?.id || ""
    );
    return data;
  };

  const loadNotifications = async () => {
    try {
      setNotifications(await api.get("/notifications"));
    } catch {
      // silencieux : les notifications ne bloquent pas la page
    }
  };

  const loadHistory = async (id) => {
    if (!id) {
      setHistory([]);
      return;
    }
    try {
      setHistory(await api.get(`/pharmacist/stock-history?pharmacy_id=${id}`));
    } catch {
      setHistory([]);
    }
  };

  const refreshLines = async (id = pharmacyId) => {
    if (!id) return;
    try {
      setLines(await api.get(`/pharmacist/pharmacies/${id}/stock`));
    } catch {
      // le polling reprendra
    }
  };

  useEffect(() => {
    (async () => {
      try {
        await loadContext();
      } catch (err) {
        setError(err?.response?.data?.error || err?.message || "Impossible de charger votre espace.");
      } finally {
        setLoading(false);
      }
    })();
    loadNotifications();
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
    loadHistory(pharmacyId);
    return pollStock(`/pharmacist/pharmacies/${pharmacyId}/stock`, setLines);
  }, [pharmacyId]);

  const saveLine = async (medicine, values) => {
    const { line } = await api.post("/pharmacist/stock", {
      pharmacy_id: pharmacyId,
      medicine_id: medicine.id,
      ...values,
    });
    setLines((prev) => [...prev.filter((l) => l.medicine_id !== medicine.id), line]);
    loadHistory(pharmacyId);
    return line;
  };

  const assign = async (email) => {
    await api.post("/admin/assign", { pharmacy_id: pharmacyId, email });
    await loadContext();
    await loadNotifications();
  };

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    loadNotifications();
  };

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    loadNotifications();
  };

  const exportCsv = async () => {
    setIoBusy(true);
    setIoMsg("");
    try {
      const res = await fetch(`/api/pharmacist/pharmacies/${pharmacyId}/stock.csv`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `stock-${pharmacyId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setIoMsg("Export impossible pour le moment.");
    } finally {
      setIoBusy(false);
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !pharmacyId) return;
    setIoBusy(true);
    setIoMsg("");
    try {
      const rows = parseCsv(await file.text());
      if (!rows.length) {
        setIoMsg("Fichier vide ou illisible.");
        return;
      }
      const res = await api.post("/pharmacist/stock/import", {
        pharmacy_id: pharmacyId,
        rows,
      });
      setIoMsg(
        `${res.updated} ligne${res.updated > 1 ? "s" : ""} importée${res.updated > 1 ? "s" : ""}` +
          (res.errors.length ? ` · ${res.errors.length} erreur${res.errors.length > 1 ? "s" : ""}` : "")
      );
      await refreshLines();
      loadHistory(pharmacyId);
    } catch (err) {
      setIoMsg(err?.message || "Import impossible.");
    } finally {
      setIoBusy(false);
    }
  };

  const applyBulk = async () => {
    if (!visibleMedicines.length) return;
    setBulkBusy(true);
    setBulkMsg("");
    try {
      const updates = visibleMedicines.slice(0, 500).map((m) => ({
        medicine_id: m.id,
        statut: bulk.statut,
        quantite: bulk.quantite,
        prix: bulk.prix,
      }));
      const res = await api.post("/pharmacist/stock/bulk", {
        pharmacy_id: pharmacyId,
        updates,
      });
      setBulkMsg(
        `${res.updated} mise${res.updated > 1 ? "s" : ""} à jour` +
          (res.errors.length ? ` · ${res.errors.length} ignorée${res.errors.length > 1 ? "s" : ""}` : "")
      );
      await refreshLines();
      loadHistory(pharmacyId);
    } catch (err) {
      setBulkMsg(err?.message || "Application impossible.");
    } finally {
      setBulkBusy(false);
    }
  };

  const visibleMedicines = useMemo(() => {
    const needle = normalize(query).trim();
    if (!needle) return medicines;
    return medicines.filter(
      (m) =>
        normalize(m.nom_commercial).includes(needle) || normalize(m.dci).includes(needle)
    );
  }, [medicines, query]);

  const alerts = useMemo(
    () =>
      medicines
        .map((medicine) => {
          const line = lines.find((l) => l.medicine_id === medicine.id);
          if (!line) return null;
          const lowQty =
            line.quantite !== null &&
            line.quantite !== undefined &&
            Number(line.quantite) <= SEUIL_QUANTITE;
          if (line.statut !== "stock faible" && !lowQty) return null;
          return {
            medicine,
            line,
            motif:
              line.statut === "stock faible"
                ? "Stock faible déclaré"
                : `Quantité ≤ ${SEUIL_QUANTITE}`,
          };
        })
        .filter(Boolean),
    [medicines, lines]
  );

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

      <NotificationsPanel
        notifications={notifications.list}
        unread={notifications.unread}
        onReadAll={markAllRead}
        onRead={markRead}
      />

      <StockAlerts alerts={alerts} />

      <div className="mt-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un médicament du catalogue"
              className="w-full rounded-2xl border border-border bg-card py-3.5 pl-11 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={ioBusy || !pharmacyId}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            {ioBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={ioBusy || !pharmacyId}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
        {ioMsg && <p className="mt-2 text-xs font-medium text-muted-foreground">{ioMsg}</p>}

        {visibleMedicines.length > 0 && (
          <div className="mt-4 rounded-2xl border border-border/70 bg-muted/40 p-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <Layers className="h-3.5 w-3.5" />
                Édition en masse
              </div>
              <select
                value={bulk.statut}
                onChange={(e) => setBulk((b) => ({ ...b, statut: e.target.value }))}
                className="rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40"
              >
                {BULK_STATUTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={bulk.quantite}
                onChange={(e) => setBulk((b) => ({ ...b, quantite: e.target.value }))}
                placeholder="Quantité"
                className="w-28 rounded-xl border border-input bg-card px-3 py-2 text-sm tabular-nums text-foreground outline-none focus:border-primary/40"
              />
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={bulk.prix}
                onChange={(e) => setBulk((b) => ({ ...b, prix: e.target.value }))}
                placeholder="Prix (FCFA)"
                className="w-32 rounded-xl border border-input bg-card px-3 py-2 text-sm tabular-nums text-foreground outline-none focus:border-primary/40"
              />
              <button
                type="button"
                onClick={applyBulk}
                disabled={bulkBusy}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {bulkBusy ? "Application…" : `Appliquer à ${visibleMedicines.length} médicament${visibleMedicines.length > 1 ? "s" : ""}`}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              S'applique aux médicaments filtrés par la recherche. Quantité et prix vides = valeurs
              actuelles conservées. Pour vider une valeur, modifiez la ligne concernée.
            </p>
            {bulkMsg && <p className="mt-1 text-xs font-medium text-emerald-700">{bulkMsg}</p>}
          </div>
        )}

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

      <StockHistory entries={history} />
    </div>
  );
}
