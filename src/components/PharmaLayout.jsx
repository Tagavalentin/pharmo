import React from "react";
import { Outlet, Link } from "react-router-dom";
import { Cross } from "lucide-react";

export default function PharmaLayout() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Cross className="h-4 w-4" strokeWidth={2.5} />
            </span>
            <span className="leading-none">
              <span className="block font-heading text-[15px] font-extrabold tracking-tight text-foreground">Pharmo

              </span>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Togo
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              to="/pharmacien"
              className="text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground">
              
              Espace pharmacien
            </Link>
            <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Recherche sans compte
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-24">
        <Outlet />
      </main>

      <footer className="border-t border-border/70 bg-card/60">
        <div className="mx-auto max-w-5xl px-5 py-8 text-xs leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">Les informations sont indicatives.</p>
          <p className="mt-1">
            Le statut d'ouverture et le stock peuvent changer à tout moment. Appelez toujours la
            pharmacie avant de vous déplacer. Votre position n'est jamais enregistrée.
          </p>
        </div>
      </footer>
    </div>);

}