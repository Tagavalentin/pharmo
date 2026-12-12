import React, { useState } from "react";
import { api } from "@/api/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "stock_incorrect", label: "Le stock affiché est faux" },
  { value: "pharmacie_fermee", label: "La pharmacie est fermée" },
  { value: "coordonnees_incorrectes", label: "Adresse ou position incorrecte" },
  { value: "autre", label: "Autre problème" },
];

export default function ReportDialog({ open, onOpenChange, pharmacyId, medicineId }) {
  const [type, setType] = useState("stock_incorrect");
  const [commentaire, setCommentaire] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setSent(false);
    setError("");
    setType("stock_incorrect");
    setCommentaire("");
  };

  const handleOpenChange = (value) => {
    if (!value) reset();
    onOpenChange(value);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const data = await api.post("/reports", {
        pharmacy_id: pharmacyId,
        medicine_id: medicineId || "",
        type,
        commentaire: commentaire.trim(),
      });
      if (!data?.ok) throw new Error(data?.error || "Envoi refusé");
      setSent(true);
    } catch (err) {
      setError("L'envoi a échoué. Réessayez dans un instant.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
        {sent ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <DialogTitle className="mt-4 font-heading text-lg">Merci pour le signalement</DialogTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              Notre équipe le vérifie. La fiabilité de la ligne sera ajustée s'il est validé.
            </p>
            <Button className="mt-6 w-full rounded-full" onClick={() => handleOpenChange(false)}>
              Fermer
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-heading text-lg">Signaler une information</DialogTitle>
              <DialogDescription>
                Aidez les autres patients : dites-nous ce qui ne correspond pas.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              {TYPES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setType(option.value)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-colors",
                    type === option.value
                      ? "border-primary/40 bg-primary/[0.05] font-semibold text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted/60"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      type === option.value ? "border-primary bg-primary" : "border-muted-foreground/40"
                    )}
                  >
                    {type === option.value && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  {option.label}
                </button>
              ))}
            </div>

            <Textarea
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder="Précisez si besoin (facultatif)"
              rows={3}
              className="resize-none rounded-2xl"
            />

            {error && (
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" />
                {error}
              </p>
            )}

            <Button type="submit" disabled={sending} className="w-full rounded-full">
              {sending ? "Envoi…" : "Envoyer le signalement"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}