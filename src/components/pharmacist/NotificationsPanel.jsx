import React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { formatDateFr } from "@/lib/pharma";

export default function NotificationsPanel({ notifications, unread, onReadAll, onRead }) {
  if (!notifications.length) return null;
  return (
    <div className="mt-6 rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" />
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Notifications{unread > 0 ? ` (${unread} non lue${unread > 1 ? "s" : ""})` : ""}
          </h2>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={onReadAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Tout marquer lu
          </button>
        )}
      </div>
      <ul className="mt-3 divide-y divide-border/60">
        {notifications.slice(0, 10).map((n) => (
          <li key={n.id} className="flex items-start gap-3 py-2.5">
            <span
              className={
                n.is_read
                  ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-border"
                  : "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
              }
            />
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${n.is_read ? "text-muted-foreground" : "font-medium text-foreground"}`}>
                {n.message}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {formatDateFr(n.created_at?.slice(0, 10))}
                {n.pharmacy_nom ? ` · ${n.pharmacy_nom}` : ""}
              </p>
            </div>
            {!n.is_read && (
              <button
                type="button"
                onClick={() => onRead(n.id)}
                className="shrink-0 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Marquer lu
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
