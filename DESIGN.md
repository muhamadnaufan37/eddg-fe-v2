# DESIGN.md — Elektronik Digital Data Generus (`eddg-fe-v2`)

## Identity & Audience
- **Product**: Elektronik Digital Data Generus (EDDG) & Konsol Barokahiin (Admin & Koordinator Wilayah).
- **Audience**: Pengurus daerah/desa/kelompok, operator sensus & presensi, serta Koordinator & Admin Barokahiin di Indonesia (sering bekerja di ponsel lapangan maupun desktop kantor).
- **Dial**: `ENERGY 1 / RHYTHM 2 / MOTION 1` (tenang, kredibel, fungsional, hemat distraksi, transisi cepat dan berhenti penuh saat `prefers-reduced-motion: reduce`).

## Color System
### Core EDDG (`src/config/theme.ts`)
- **Light Mode**: permukaan `#ffffff` / `#f9fafb`, teks `#111827`, aksen utama `#1F2121` / `#457b9d`.
- **Dark Mode**: permukaan `#212121` (main), `#2a2a2a` (card/elevated), `#1a1a1a` (subtle/sidebar), teks `#ffffff` / `#9ca3af`, aksen `#457b9d` / `#FBB228`.

### Barokahiin Console (`src/pages/barokahiin/components/ui/barokahiin.css`)
- **Light**: kertas `#f4f6fb`, putih `#ffffff`, tinta `#171b3d`, indigo `#1f2c7a`, daun `#0f7a5c`, kunyit `#f5b31a`, bahaya `#bf3328`.
- **Dark**: selaras penuh dengan EDDG (`#212121`, `#2a2a2a`, `#1a1a1a`, indigo tombol `#457b9d`, teks `#ffffff`, muted `#9ca3af`).

## Typography
- **EDDG App**: `Roboto` (ringkas dan mudah dipindai untuk tabel data padat).
- **Barokahiin Console**: `Bricolage Grotesque` (judul & nominal penting) + `Plus Jakarta Sans` (body & form) dengan `font-variant-numeric: tabular-nums` pada angka/harga/kode.

## Interaction & Accessibility Standards
- Semua target sentuh minimal `44px × 44px` (`min-h-11`).
- Semua elemen interaktif menggunakan tag native (`<button>`, `<a href>`, `<select>`), memiliki `cursor: pointer` (atau `not-allowed` saat disabled), dan fokus keyboard terlihat (`focus-visible:outline` / `ring`).
- Setiap layar data wajib memiliki **loading state**, **empty state**, dan **error state** dengan aksi pemulihan.
- Hindari karakter em dash (`—`) pada teks UI; gunakan koma, titik dua, atau tanda kurung.
