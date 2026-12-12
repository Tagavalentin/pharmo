import React, { useEffect, useMemo, useState } from "react";
import { Crosshair, Map, List, Clock } from "lucide-react";
import SearchBar from "@/components/pharma/SearchBar";
import PharmacyCard from "@/components/pharma/PharmacyCard";
import PharmacyMap from "@/components/pharma/PharmacyMap";
import usePharmacyData from "@/hooks/usePharmacyData";
import { pollStock, readStock } from "@/lib/pharmacyData";
import {
  haversineKm,
  isOnDuty,
  normalize,
  openState,
  LOME_CENTER,
} from "@/lib/pharma";
import { cn } from "@/lib/utils";

export default function Home() {
  const { pharmacies, hours, duties, medicines, loading: dataLoading } = usePharmacyData();
  const [lines, setLines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const loading = dataLoading && pharmacies.length === 0;
  const [geo, setGeo] = useState(null);
  const [geoState, setGeoState] = useState("idle");
  const [openOnly, setOpenOnly] = useState(true);
  const [dutyOnly, setDutyOnly] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) {
      setGeo(LOME_CENTER);
      setGeoState("refus");
      return;
    }
    setGeoState("chargement");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeo({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGeoState("ok");
      },
      () => {
        setGeo(LOME_CENTER);
        setGeoState("refus");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    locate();
  }, []);

  useEffect(() => {
    setLines(selected ? readStock(selected.id) ?? [] : []);
  }, [selected]);

  useEffect(() => {
    if (!selected) return undefined;
    return pollStock(`/public/medicines/${selected.id}/stock`, setLines, {
      cacheKey: `stock:${selected.id}`,
    });
  }, [selected]);

  const suggestions = useMemo(() => {
    const needle = normalize(query).trim();
    if (needle.length < 2) return [];
    return medicines
      .filter((m) => normalize(m.nom_commercial).includes(needle) || normalize(m.dci).includes(needle))
      .slice(0, 6);
  }, [query, medicines]);

  const dutyCount = useMemo(
    () => pharmacies.filter((p) => isOnDuty(p.id, duties)).length,
    [pharmacies, duties]
  );

  const results = useMemo(() => {
    const base = pharmacies.map((pharmacy) => {
      const state = openState(pharmacy, hours, duties);
      const line = selected ? lines.find((l) => l.pharmacy_id === pharmacy.id) : null;
      const distance = geo
        ? haversineKm(geo, { lat: pharmacy.latitude, lng: pharmacy.longitude })
        : null;
      return {
        pharmacy,
        distance,
        line,
        ...state,
        linkQuery: geo ? `?lat=${geo.lat}&lng=${geo.lng}` : "",
      };
    });

    let list = selected ? base.filter((item) => item.line) : base;
    if (openOnly) list = list.filter((item) => item.open);
    if (dutyOnly) list = list.filter((item) => item.onDuty);

    return list.sort((a, b) => {
      if (selected) {
        const aOut = a.line.statut === "rupture" ? 1 : 0;
        const bOut = b.line.statut === "rupture" ? 1 : 0;
        if (aOut !== bOut) return aOut - bOut;
      }
      if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
      return a.pharmacy.nom.localeCompare(b.pharmacy.nom, "fr");
    });
  }, [pharmacies, hours, duties, selected, lines, geo, openOnly, dutyOnly]);

  return (
    <div>
      <section className="pt-10 sm:pt-14">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Lomé ·{" "}
          {dutyCount === 0
            ? "aucune pharmacie de garde aujourd'hui"
            : `${dutyCount} pharmacie${dutyCount > 1 ? "s" : ""} de garde aujourd'hui`}
        </p>
        <h1 className="mt-4 max-w-xl font-display text-[2.7rem] leading-[1.02] tracking-[-0.01em] text-foreground sm:text-6xl">
          Une pharmacie ouverte, maintenant.
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          Cherchez un médicament, trouvez la pharmacie la plus proche et vérifiez le stock avant de
          vous déplacer.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <SearchBar
            query={query}
            onChange={setQuery}
            suggestions={suggestions}
            onPick={(m) => {
              setSelected(m);
              setQuery("");
            }}
            selected={selected}
            onClear={() => setSelected(null)}
          />
          <button
            type="button"
            onClick={locate}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Crosshair className={cn("h-4 w-4", geoState === "chargement" && "animate-spin")} />
            {geoState === "ok" ? "Autour de moi" : "Me localiser"}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              openOnly
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            Ouvertes maintenant
          </button>
          <button
            type="button"
            onClick={() => setDutyOnly((v) => !v)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              dutyOnly
                ? "border-amber-500 bg-amber-400 text-amber-950"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            De garde
          </button>
          <span className="ml-auto hidden text-[11px] text-muted-foreground sm:block">
            {geoState === "refus"
              ? "Position indisponible · distances depuis le centre de Lomé"
              : "Votre position reste sur votre appareil"}
          </span>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {selected ? "Disponibilité" : "Pharmacies"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? "Chargement…"
                : `${results.length} résultat${results.length > 1 ? "s" : ""}${
                    geo ? " · triés par distance" : ""
                  }`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            {showMap ? <List className="h-3.5 w-3.5" /> : <Map className="h-3.5 w-3.5" />}
            {showMap ? "Liste" : "Carte"}
          </button>
        </div>

        {showMap && !loading && (
          <div className="mt-4">
            <PharmacyMap items={results} center={geo || LOME_CENTER} />
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {loading &&
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-3xl border border-border/70 bg-muted/50" />
            ))}

          {!loading &&
            results.map((item) => <PharmacyCard key={item.pharmacy.id} item={item} />)}
        </div>

        {!loading && results.length === 0 && (
          <div className="mt-6 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
            <Clock className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="mt-4 font-heading text-base font-semibold text-foreground">
              Aucun résultat avec ces filtres
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {selected
                ? "Ce médicament n'est pas référencé dans les pharmacies ouvertes. Essayez sans le filtre « Ouvertes maintenant »."
                : "Désactivez un filtre pour élargir la recherche."}
            </p>
            <button
              type="button"
              onClick={() => {
                setOpenOnly(false);
                setDutyOnly(false);
              }}
              className="mt-5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </section>
    </div>
  );
}