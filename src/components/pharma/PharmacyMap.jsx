import React from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Link } from "react-router-dom";
import { itineraryHref } from "@/lib/pharma";

export default function PharmacyMap({ items, center }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border">
      <MapContainer
        key={`${center.lat}-${center.lng}-${items.length}`}
        center={[center.lat, center.lng]}
        zoom={13}
        scrollWheelZoom={false}
        className="h-[340px] w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {center && (
          <CircleMarker
            center={[center.lat, center.lng]}
            radius={5}
            pathOptions={{ color: "#2563eb", fillColor: "#3b82f6", fillOpacity: 1, weight: 2 }}
          />
        )}
        {items.map(({ pharmacy, open, onDuty, distance }) => (
          <CircleMarker
            key={pharmacy.id}
            center={[pharmacy.latitude, pharmacy.longitude]}
            radius={10}
            pathOptions={{
              color: onDuty ? "#9a6414" : open ? "#0b4030" : "#8a9691",
              fillColor: onDuty ? "#e9b44c" : open ? "#12724f" : "#c3ccc8",
              fillOpacity: 0.95,
              weight: 2,
            }}
          >
            <Popup>
              <Link to={`/pharmacie/${pharmacy.id}`} className="font-semibold text-foreground">
                {pharmacy.nom}
              </Link>
              <div className="text-xs text-muted-foreground">{pharmacy.quartier}</div>
              <div className="text-xs font-medium">
                {onDuty ? "De garde" : open ? "Ouverte" : "Fermée"}
                {distance !== null && distance !== undefined
                  ? ` · ${distance.toFixed(1).replace(".", ",")} km`
                  : ""}
              </div>
              <a
                href={itineraryHref(pharmacy)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-xs font-semibold text-primary underline"
              >
                Itinéraire
              </a>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}