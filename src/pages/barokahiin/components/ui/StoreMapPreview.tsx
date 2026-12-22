import { ExternalLink, MapPin } from "lucide-react";

function parseCoord(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function StoreMapPreview({
  lat,
  lng,
  label,
  height = 220,
}: {
  lat?: number | string | null;
  lng?: number | string | null;
  label?: string;
  height?: number;
}) {
  const numLat = parseCoord(lat);
  const numLng = parseCoord(lng);
  const hasCoords =
    numLat !== null &&
    numLng !== null &&
    numLat >= -90 &&
    numLat <= 90 &&
    numLng >= -180 &&
    numLng <= 180 &&
    !(numLat === 0 && numLng === 0);

  if (!hasCoords) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border p-3 text-xs"
        style={{
          backgroundColor: "var(--kertas)",
          borderColor: "var(--garis)",
          color: "var(--muted-brk)",
        }}
      >
        <MapPin className="size-4 shrink-0" aria-hidden="true" />
        <span>Koordinat peta (latitude/longitude) belum tersedia.</span>
      </div>
    );
  }

  const delta = 0.008;
  const bbox = `${(numLng - delta).toFixed(6)},${(numLat - delta).toFixed(6)},${(numLng + delta).toFixed(6)},${(numLat + delta).toFixed(6)}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${numLat},${numLng}`;
  const gmapsUrl = `https://www.google.com/maps?q=${numLat},${numLng}`;

  return (
    <div
      className="overflow-hidden rounded-xl border"
      style={{
        borderColor: "var(--garis)",
        backgroundColor: "var(--putih)",
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-xs"
        style={{
          borderColor: "var(--garis)",
          backgroundColor: "var(--kertas)",
        }}
      >
        <span className="brk-num flex items-center gap-1.5 font-semibold">
          <MapPin
            className="size-3.5 shrink-0"
            style={{ color: "var(--indigo)" }}
            aria-hidden="true"
          />
          <span>
            {label ? `${label}: ` : ""}
            {numLat.toFixed(6)}, {numLng.toFixed(6)}
          </span>
        </span>
        <a
          href={gmapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-8 items-center gap-1 font-semibold underline"
          style={{ color: "var(--indigo)" }}
        >
          <span>Buka Google Maps</span>
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </div>
      <iframe
        title={label ? `Peta lokasi ${label}` : "Peta lokasi toko"}
        src={osmEmbedUrl}
        width="100%"
        height={height}
        loading="lazy"
        style={{ border: 0, display: "block" }}
      />
    </div>
  );
}
