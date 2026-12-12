import { useEffect, useState } from "react";
import { fetchPublicData, readPublicSnapshot } from "@/lib/pharmacyData";

const EMPTY = { pharmacies: [], hours: [], duties: [], medicines: [] };

export default function usePharmacyData() {
  const [initial] = useState(() => readPublicSnapshot());
  const [data, setData] = useState(initial?.data || EMPTY);
  const [loading, setLoading] = useState(!initial?.fresh);

  useEffect(() => {
    let alive = true;
    fetchPublicData()
      .then((fresh) => {
        if (!alive) return;
        setData(fresh);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { ...data, loading };
}