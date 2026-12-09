# Panduan Integrasi Frontend 2: Konsol `digitaldatagenerus` (Koordinator & Admin)

Dokumen ini adalah panduan **end-to-end** khusus untuk tim **Frontend 2 (Konsol `digitaldatagenerus`)** yang mencakup **2 peran berbeda**:
- **Admin Barokahiin (`role_id = 1`)**: `/api/v1/barokahiin/admin/*`
- **Koordinator Barokahiin (`role_id = 9`, terdaftar di `barokahiin_coordinators`)**: `/api/v1/barokahiin/console/*`
- *(Sedangkan **Pembeli Barokahiin** memakai `role_id = 10` pada Frontend 1 Storefront.)*

> **Penting — Pemisahan Routing Berdasarkan Peran:**
> - Akun **Admin** (`role_id = 1`) **TIDAK** memanggil `/barokahiin/console/dashboard` (akan mendapat `403` jika tidak terdaftar sebagai Koordinator). Arahkan Admin ke `/barokahiin/admin/dashboard`.
> - Akun **Koordinator** diarahkan ke `/barokahiin/console/dashboard`.

Dokumen pendamping:
- Postman Collection (96 request): [barokahiin-v0.5.postman_collection.json](./postman/barokahiin-v0.5.postman_collection.json) *(folder **3. Console** & **4. Admin**)*
- Panduan khusus Wilayah & Alamat (pakai `village_code`, tanpa `region_id`): [BAROKAHIIN_WILAYAH_FLOW.md](./BAROKAHIIN_WILAYAH_FLOW.md)

---

## 1. Autentikasi, Wilayah, & Konvensi

- **Base URL**: `https://apimain.digitaldatagenerus.com/api/v1` *(lokal: `http://127.0.0.1:8000/api/v1`)*
- **Login**: gunakan `POST /api/v1/login` lalu kirim `Authorization: Bearer <token>` pada setiap endpoint `/console/*` dan `/admin/*`.
- **Akun Sample Uji Lokal**:
  - Koordinator: `koordinator.sample@barokahiin.local` / `password123`
- **Header `Idempotency-Key`**: wajib/disarankan pada `POST /console/payouts`, `POST /admin/ledger/adjustments`, dan `POST /admin/pool/allocate`.
- **Cakupan Wilayah (Koordinator)**: server memfilter semua donatur, barang, pesanan, dan program berdasarkan wilayah penugasan koordinator. Akses luar wilayah dibalas `404 NOT_FOUND` / `OUT_OF_SCOPE`.
- **Optimistic Concurrency (Edit Barang)**: selalu kirim `version` pada `PATCH /console/items/{uuid}`. Jika terjadi konflik edit bersamaan (`409 VERSION_CONFLICT`), muat ulang data terbaru.

### 1.1 Dropdown Wilayah di Semua Form Konsol
Gunakan endpoint publik (tanpa token, cache 7 hari):
1. `GET /public/wilayah/provinces` → `province_code` (`"32"`)
2. `GET /public/wilayah/regencies/{provinceCode}` → `regency_code` (`"32.73"`)
3. `GET /public/wilayah/districts/{regencyCode}` → `district_code` (`"32.73.25"`)
4. `GET /public/wilayah/villages/{districtCode}` → `village_code` (`"32.73.25.1002"`)
5. *(Opsional filter organisasi)*: `GET /public/wilayah/filters` mengembalikan `administratif` + `organisasi` (`daerah`, `desa`, `kelompok`) dalam 1 request.

> Kirim langsung `village_code` / `regency_code` / `wilayah_code` ke semua endpoint form Konsol — backend otomatis menyinkronkan ke `barokahiin_regions` (tidak perlu mencari `region_id`).

---

## 2. Alur Lengkap Koordinator (`/api/v1/barokahiin/console`)

```mermaid
flowchart TD
    A["1. Setup Toko & Alamat Toko<br/>PATCH /console/store + POST /console/store/address/submit"] --> B["Admin Verifikasi Alamat V1-V8<br/>& Aktifkan Toko"]
    B --> C["2. Catat Donatur & 2 Persetujuan<br/>POST /console/donors + /consents (jual & publikasi_media)"]
    C --> D["3. Buat Draf Barang + Upload Foto/Video<br/>POST /console/items + POST /console/media/uploads"]
    D --> E["4. Isi Checklist SOP Dinamis<br/>GET /items/{uuid}/sop -> PUT /sop/{checkCode}"]
    E --> F["5. Ajukan Review Admin<br/>POST /console/items/{uuid}/submit"]
    F --> G["Admin Setujui -> Barang Terbit di Storefront"]
    G --> H["6. Pesanan Masuk (status: dibayar)<br/>POST /console/orders/{uuid}/prepare"]
    H --> I{"serah?"}
    I -- "kirim" --> J["Upload Foto Kemas (owner_type=fulfillment)<br/>POST /console/orders/{uuid}/ship (kurir, resi, media_id)"]
    I -- "ambil" --> K["POST /orders/{uuid}/ready-for-pickup (dapat pickup_code)<br/>-> Pembeli datang -> POST /orders/{uuid}/verify-pickup"]
    J --> L["7. Saldo Masuk Dompet & Tarik Dana<br/>GET /console/wallet -> POST /console/payouts"]
    K --> L
```

### 2.1 Onboarding Akun Koordinator Baru (Belum Punya Toko), Profil Toko, Jam Operasional, & Alamat Toko

> **Akun Koordinator Baru (`role_id = 9`):**
> Saat akun baru dengan `role_id = 9` (Operator Barokahiin) login via `POST /api/v1/login` dan pertama kali mengakses `/console/*`, backend **otomatis membuatkan profil Koordinator** (`status: "diajukan"`, `level: 1`) sehingga login & akses dasbor tidak lagi ditolak `403`. Namun, **koordinator belum bisa langsung menambah barang** sebelum profil toko, alamat toko terverifikasi, dan verifikasi koordinator selesai.

- **`GET /console/dashboard`** — Mengembalikan `coordinator`, `store`, **`store_readiness`**, `items_by_status`, `orders_to_fulfill`, dan `wallet`.
- **`GET /console/store`** — Mengembalikan `{ store, store_readiness }`:
  ```json
  {
    "store": null,
    "store_readiness": {
      "has_store": false,
      "can_create_items": false,
      "missing_requirements": [
        "STORE_NOT_CREATED",
        "COORDINATOR_NOT_VERIFIED",
        "COORDINATOR_REGION_MISSING"
      ]
    }
  }
  ```
  - **Aturan UI Onboarding Toko**:
    - Jika `store_readiness.can_create_items === false`, **nonaktifkan / arahkan tombol "Tambah Barang"** ke halaman **Lengkapi Profil & Alamat Toko**, lalu tampilkan checklist berdasarkan `missing_requirements[]`:
      - `STORE_NOT_CREATED`: Buat profil toko terlebih dahulu via `PATCH /console/store`.
      - `STORE_ADDRESS_MISSING`: Isi & ajukan alamat toko via `POST /console/store/address/submit`.
      - `STORE_ADDRESS_NOT_VERIFIED`: Alamat toko sudah diajukan, menunggu verifikasi `V1–V8` oleh Admin.
      - `STORE_NOT_ACTIVE`: Toko menunggu moderasi / belum berstatus `aktif`.
      - `COORDINATOR_NOT_VERIFIED` / `COORDINATOR_REGION_MISSING`: Menunggu Admin memverifikasi akun Koordinator & menetapkan wilayah cakupan (`POST /admin/coordinators/{uuid}/verify`).
    - Jika Frontend tetap memanggil `POST /console/items` saat syarat belum lengkap, backend menolak dengan **`422 STORE_NOT_READY`** beserta `error.fields.missing_requirements[]`.

- **`PATCH /console/store`** — Buat (jika belum ada) atau perbarui profil toko (`nama`, `deskripsi`, `kebijakan_tambahan`, `jam_operasional`).
  - **Jam Operasional Fleksibel (`jam_operasional`)**:
    > **Catatan Penting:** `jam_operasional` bersifat **murni informasional** untuk ditampilkan kepada pembeli di Storefront dan **tidak memengaruhi / tidak memblokir transaksi pembelian maupun checkout**.
    - **Opsi 1 — Buka Setiap Hari**:
      ```json
      {
        "nama": "Toko Barokah Cimahi",
        "deskripsi": "Kurasi barang layak pakai wilayah Cimahi",
        "jam_operasional": {
          "mode": "setiap_hari",
          "jam_buka": "08:00",
          "jam_tutup": "20:00",
          "catatan": "Buka setiap hari termasuk akhir pekan"
        }
      }
      ```
    - **Opsi 2 — Buka Beberapa Hari Tertentu Saja**:
      ```json
      {
        "nama": "Toko Barokah Cimahi",
        "jam_operasional": {
          "mode": "hari_tertentu",
          "catatan": "Buka Selasa, Kamis, dan Sabtu",
          "hari": {
            "senin": { "buka": false },
            "selasa": { "buka": true, "jam_buka": "09:00", "jam_tutup": "17:00" },
            "rabu": { "buka": false },
            "kamis": { "buka": true, "jam_buka": "09:00", "jam_tutup": "17:00" },
            "jumat": { "buka": false },
            "sabtu": { "buka": true, "jam_buka": "08:00", "jam_tutup": "15:00" },
            "minggu": { "buka": false }
          }
        }
      }
      ```
### 2.1b Detail `/console/store/address/submit` & `/console/store/score` (Perbaikan Onboarding Toko)

#### A. Ajukan Alamat Toko (`POST /api/v1/barokahiin/console/store/address/submit`)
- **Prasyarat**: Profil toko harus sudah dibuat lewat `PATCH /console/store` terlebih dahulu (jika belum, backend membalas `422 STORE_REQUIRED`).
- **Payload Wajib & Aturan Validasi**:
  | Field | Wajib? | Aturan / Nilai |
  |---|---|---|
  | `jalan_nomor` | Ya | String, maks 255 karakter |
  | `rt_rw` | Ya | String, maks 40 karakter (mis. `"RT 02 / RW 05"`) |
  | `village_code` / `district_code` / `regency_code` / `wilayah_code` / `region_id` | Ya *(pilih salah satu)* | Disarankan kirim `village_code` dari dropdown `/public/wilayah/*` |
  | `kode_pos` | Ya | String, **tepat 5 karakter** (mis. `"40614"`) |
  | `patokan` | Ya | String, **min 5 karakter**, maks 255 karakter |
  | `lat`, `lng` | Ya | Angka koordinat (`lat`: `-90..90`, `lng`: `-180..180`) |
  | `jenis_tempat` | Ya | Enum: `rumah` \| `ruko` \| `gudang` |
  | `status_penguasaan` | Ya | Enum: `milik` \| `sewa` \| `pinjam` |
  | `bukti_ref` | Ya | String, maks 255 karakter (nomor/referensi bukti domisili/tagihan) |
  | `kontak_toko` | Ya | String, maks 50 karakter |
  | `foto_media_ids` | Opsional | Array ID media hasil upload `POST /console/media/uploads` |

- **Contoh Request**:
  ```json
  {
    "jalan_nomor": "Jl. A.H. Nasution No. 88",
    "rt_rw": "RT 02 / RW 05",
    "province_code": "32",
    "regency_code": "32.73",
    "district_code": "32.73.25",
    "village_code": "32.73.25.1002",
    "kode_pos": "40614",
    "patokan": "Dekat Bundaran Cibiru",
    "lat": -6.9312,
    "lng": 107.7176,
    "jenis_tempat": "ruko",
    "status_penguasaan": "sewa",
    "bukti_ref": "DOMISILI-001",
    "kontak_toko": "081200009999"
  }
  ```
- **Perilaku & Perbaikan Onboarding Koordinator Baru**:
  - **Koordinator baru (belum ditetapkan wilayahnya oleh Admin)**: tetap dapat langsung mengajukan alamat toko (`201 Created`, `status: "diajukan"`, `is_active: false`) sehingga tidak terjadi *deadlock* onboarding. Admin kemudian memverifikasi alamat (`V1–V8`) sekaligus menetapkan wilayah koordinator.
  - **Koordinator yang sudah memiliki wilayah penugasan**: alamat tetap divalidasi harus berada dalam wilayah penugasan (`422 ADDRESS_INVALID` jika di luar wilayah).
  - **Saat ada pesanan aktif**: perubahan alamat ditolak dengan `409 ACTIVE_ORDERS_EXIST` selama masih ada pesanan berstatus `dibayar`, `disiapkan`, `siap_diambil`, atau `dikirim`.

#### B. Skor Toko & Jeda Toko (`GET /console/store/score`, `POST /console/store/pause`, `POST /console/store/resume`)
- **`GET /api/v1/barokahiin/console/store/score`**:
  - **Jika toko sudah dibuat**: mengembalikan `200 OK` berisi snapshot skor toko.
  - **Jika toko belum dibuat (`store === null`)** *(perbaikan dari error `500 TypeError` sebelumnya)*: kini aman mengembalikan **`200 OK`** dengan:
    ```json
    {
      "success": true,
      "message": "Toko belum dibuat.",
      "data": null
    }
    ```
    Frontend cukup menangani `data === null` sebagai *empty state* onboarding toko.
- **`POST /api/v1/barokahiin/console/store/pause`** (`{ "days": 1..30 }`) & **`POST /api/v1/barokahiin/console/store/resume`**:
  - Jika toko belum dibuat, kini mengembalikan **`422 STORE_REQUIRED`** (`"Buat profil toko terlebih dahulu."`), bukan `500`.

### 2.2 Donatur & Persetujuan Wajib
- `GET /console/donors`, `GET /console/donors/{uuid}`
- `POST /console/donors`:
  ```json
  { "village_code": "32.73.25.1002", "nama": "Ahmad Fauzi", "kontak": "081200000001", "anonim": true, "catatan": "Diantar ke sekretariat" }
  ```
- `POST /console/donors/{uuid}/consents` — **wajib catat keduanya** (`jenis: "jual"` dan `jenis: "publikasi_media"` + `bukti_ref`) sebelum barang bisa diajukan review.
- `POST /console/donors/{uuid}/anonymize` — Anonimkan data pribadi donatur atas permintaan.

### 2.2b Pengajuan Donasi Barang dari Storefront (Penjemputan & Input Detail)
Pengajuan donasi barang dari menu **Donasi Barang** di Storefront berisi data ringkas (nama, HP, ringkasan barang, **1–3 foto awal barang `foto_urls[]`**, wilayah, alamat singkat) dan **otomatis diarahkan ke Koordinator aktif terdekat** pada wilayah tersebut. Detail lengkap barang (kategori, foto kurasi, grade, berat, harga, SOP) baru diisi oleh Koordinator **setelah barang dijemput**.

1. **Daftar Pengajuan Donasi Barang di Wilayah Koordinator**:
   - `GET /console/donation-requests?status=&per_page=20` *(menyertakan `foto_urls[]` agar koordinator bisa melihat kondisi awal barang sebelum penjemputan)*
   - Enum `status`: `diajukan` | `dijadwalkan` | `diambil` | `selesai` | `dibatalkan`.
2. **Tandai Barang Sudah Diambil (`pickup`)**:
   - `POST /console/donation-requests/{uuid}/pickup`
   - Body opsional: `{ "bukti_consent_ref": "PICKUP-DON-2026-0001", "catatan": "Sudah dijemput, kondisi layak jual" }`
   - Respons otomatis membuatkan record **`Donor`** beserta **2 persetujuan wajib aktif (`jual` & `publikasi_media`)**, lalu mengembalikan **`data.donor_uuid`**.
   - **Langkah UI berikutnya**: langsung arahkan Koordinator ke form **Tambah Barang** (`POST /console/items`) dengan `donor_uuid` terisi otomatis untuk menginput detail barang (kategori, foto, grade, berat, harga, SOP).
3. **Perbarui Status / Catatan Pengajuan**:
   - `PATCH /console/donation-requests/{uuid}` (`{ "status": "diajukan|dijadwalkan|selesai|dibatalkan", "catatan": "..." }`).
   - **Larangan Kontrak**: Status `"diambil"` **dilarang** via `PATCH` (ditolak `422 USE_PICKUP_ENDPOINT`) — wajib gunakan `POST /console/donation-requests/{uuid}/pickup` agar record `Donor` + 2 `DonorConsent` otomatis dibuat.
   - Tandai `status: "selesai"` setelah seluruh barang dari pengajuan tersebut selesai dicatat ke katalog.

### 2.3 Barang, Referensi Kategori & Harga, Media, & Checklist SOP
0. **Referensi Form Tambah Barang (Koordinator)**:
   - `GET /console/categories` *(daftar kategori aktif & tidak terlarang, selain `GET /public/categories`)*
   - `GET /console/price-guidelines?category_id=&grade=` *(panduan rentang harga per kategori × grade)*
1. **Daftar Barang Koordinator (Filter & Paginasi)**: `GET /console/items`
   - Query parameter opsional:
     - `status`: status tunggal (mis. `draft`, `menunggu_review`, `perlu_revisi`, `terbit`, `ditahan`, `terjual`, `ditarik`) atau multi-status dipisah koma (mis. `status=draft,perlu_revisi`).
     - `q`: pencarian pada `judul` atau `kode_barang`.
     - `category_id`: filter ID kategori.
     - `jalur`: `jual` | `charity` | `salurkan`.
     - `grade`: `A` | `B` | `C`.
     - `page` & `per_page` (1–100, default `20`).
   - Contoh: `GET /api/v1/barokahiin/console/items?status=draft&page=1&per_page=12`
2. **Buat Draf Barang**: `POST /console/items`
   - Field wajib: `donor_uuid`, `category_id`.
   - Field opsional: `village_code` *(otomatis ikut wilayah donatur jika kosong)*, `daerah_id`, `desa_id`, `kelompok_id`, `jalur` (`jual|charity|salurkan`), `charity_program_id`, `grade` (`A|B|C`), `judul`, `keterangan`, `kekurangan`, `weight_g`, `dim_l_cm`, `dim_w_cm`, `dim_h_cm`, `ref_new_price_idr`, `price_idr`, `lokasi_penyimpanan`, `serial_imei`.
   - Kategori terlarang (`MK`) otomatis ditolak `422 FORBIDDEN_CATEGORY`.
3. **Unggah & Hapus Media**:
   - Unggah: `POST /console/media/uploads` (`multipart/form-data`)
     - Field: `owner_type` (`item|store|store_address|program|fulfillment`), `owner_uuid`, `tipe` (`foto|video`), `file`, `alt?`, `urutan?`, `check_id?`, `durasi_dtk?`, `is_cover?`.
     - EXIF/GPS otomatis dihapus server. Minimum 4 foto (maks 10), video maks 2 (≤ 60 dtk, ≤ 100 MB).
   - **Hapus Media**: `DELETE /console/media/{uuid}` *(otomatis cek kepemilikan koordinator dan update `cover_media_id` jika foto sampul dihapus)*.
4. **Checklist SOP**:
   - `GET /console/items/{uuid}/sop` — Tampilkan checklist (`U01–U13` + kategori) dan `data.gate_errors[]`.
   - `PUT /console/items/{uuid}/sop/{checkCode}` (`{ "nilai": true, "media_id": null, "teks_keterbukaan": null }`).
5. **Submit / Tarik / Terbitkan Ulang**:
   - `POST /console/items/{uuid}/submit`, `/withdraw`, `/republish`, `/price-suggestions/{suggestionUuid}/accept`.

### 2.4 Pemenuhan Pesanan (`serah = "kirim"` vs `serah = "ambil"`)
1. Daftar pesanan masuk: `GET /console/orders?status=&per_page=20` *(termasuk `items.item.coverMedia`, `fulfillment`, `disputes`)*.
2. **Detail Pesanan (untuk Modal/Halaman Detail)**: `GET /console/orders/{uuid}` — mengembalikan objek **`penerima`** & **`alamat`** yang sudah terdekripsi rapi, `items[]`, `payments[]`, `disputes.messages[]`, `review`, serta **`timeline[]`** status.
3. **Langkah Wajib Awal (untuk `kirim` maupun `ambil`)**:
   - Saat status `dibayar`, klik **Siapkan Pesanan** → `POST /console/orders/{uuid}/prepare` (`dibayar` → `disiapkan`).
4. **Jika `serah === "kirim"`**:
   - Step A: Unggah foto bukti pengemasan via `POST /console/media/uploads` dengan `owner_type = "fulfillment"`, `owner_uuid = <order_uuid>`, `tipe = "foto"`, `file = <foto>` → ambil `data.id` sebagai `bukti_kemas_media_id`.
   - Step B: Input resi pengiriman via `POST /console/orders/{uuid}/ship`:
     ```json
     { "kurir": "JNE REG", "resi": "BDO1234567890", "bukti_kemas_media_id": 15 }
     ```
   - Status berubah ke **`dikirim`** dan penggantian ongkir + biaya kemas langsung dikreditkan ke dompet `AVAILABLE`.
5. **Jika `serah === "ambil"`**:
   - Step A: Klik **Siap Diambil** → `POST /console/orders/{uuid}/ready-for-pickup` (`disiapkan` → `siap_diambil`). Respons mengembalikan `pickup_code` (6 karakter) dan juga otomatis tampil di akun pembeli.
   - Step B: Saat pembeli datang mengambil barang, verifikasi kode ambil via `POST /console/orders/{uuid}/verify-pickup`:
     ```json
     { "kode_ambil": "AB12CD" }
     ```
   - Status berubah langsung ke **`diterima`**.
6. **Komplain**: `GET /console/disputes?status=&per_page=20` dan `POST /console/disputes/{uuid}/messages` (`{ "pesan": "..." }`).

### 2.5 Dompet, Rekening Bank/KYC, Export CSV, Penarikan, & Program Charity
- **Rekening Bank & KYC Koordinator**:
  - `GET /console/kyc` *(mengembalikan `rekening_bank`, `rekening_no`, `rekening_atas_nama`, `dokumen_ref`, `status`, `catatan` — otomatis terdekripsi)*
  - `PUT /console/kyc` *(juga menerima `POST /console/kyc`)*:
    ```json
    {
      "rekening_bank": "BSI",
      "rekening_no": "7123456789",
      "rekening_atas_nama": "Koordinator Barokah",
      "dokumen_ref": "KTP-3273...",
      "catatan": "Rekening aktif untuk pencairan"
    }
    ```
- `GET /console/wallet`, `GET /console/wallet/entries`
- **Export Mutasi Dompet CSV (WAL-07)**: `GET /console/wallet/export?from=YYYY-MM-DD&to=YYYY-MM-DD` *(download file `text/csv`)*.
- `PATCH /console/wallet/charity-share` (`{ "charity_share_pct": 0..100, "charity_program_id": 1 }`)
- **Riwayat & Pengajuan Penarikan Dana**:
  - `GET /console/payouts?status=&per_page=20` *(daftar paginasi riwayat pengajuan penarikan koordinator)*
  - `POST /console/payouts` (`Idempotency-Key`, `{ "jumlah_idr": 100000 }`)
- `GET /console/programs?per_page=20` *(termasuk `wallet_balance_idr`, `disbursements`, `reports`)*, `POST /console/programs` *(terima `regency_code` / `village_code` langsung)*, `POST /console/programs/{uuid}/disbursements`, `POST /console/programs/{uuid}/reports`.

---

## 3. Alur & Endpoint Admin (`/api/v1/barokahiin/admin`)

### 3.1 Dasbor, Koordinator, Toko, & Verifikasi Alamat (`V1–V8`)
- `GET /admin/dashboard`
- **Manajemen Koordinator & Wilayah (`GET /admin/coordinators?per_page=20`)**:
  - Setiap baris menyertakan field ringkas siap tampil (tidak hanya `uuid`):
    - **`nama`**, **`username`**, **`email`**, **`wilayah_label`** (gabungan nama wilayah penugasan atau fallback `area_publik` alamat toko)
    - **`is_verified`** (`boolean`: `true` jika status `diverifikasi`/`aktif`), **`can_verify`** (`boolean`: gunakan untuk menonaktifkan/menyembunyikan tombol **"Verifikasi"** jika sudah terverifikasi), dan **`sanctions_count`**
    - **`store_detail`**: objek detail toko koordinator (`uuid`, `nama`, `slug`, `status`, `deskripsi`, `jam_operasional`, `store_score`, `items_count`, `area_publik`, `alamat_status`, serta `alamat_terakhir`: `{ uuid, status, is_active, area_publik, jalan_nomor, rt_rw, kode_pos, patokan, bukti_ref, kontak_toko, jenis_tempat, status_penguasaan, region }`) — `null` jika koordinator belum membuat toko.
    - Relasi lengkap `user`, `kyc`, `regions[]`, dan `store` tetap tersedia.
  - **Detail Koordinator + Riwayat Verifikasi & Sanksi**: `GET /admin/coordinators/{uuid}`
    - Mengembalikan seluruh data di atas ditambah:
      - **`verification_history[]`**: riwayat kronologis verifikasi & perubahan wilayah/level/status (`{ id, aksi, sebelum, sesudah, alasan, waktu, oleh: { id, nama, username, email } }`).
      - **`sanctions[]`**: riwayat sanksi koordinator (`{ uuid, tingkat, jenis, alasan, mulai, selesai, created_at, oleh: { id, nama, username, email } }`).
  - **Verifikasi Awal Koordinator**: `POST /admin/coordinators/{uuid}/verify` *(mendukung `regency_codes[]` / `wilayah_codes[]` seperti `["32.73", "32.77"]` — otomatis disinkronkan dari `wilayah.id`; `region_ids[]` tetap kompatibel)*
    - **Guard anti-verifikasi ganda**: jika koordinator sudah berstatus `aktif` atau `diverifikasi`, request `/verify` ulang ditolak **`409 ALREADY_VERIFIED`**.
  - **Ubah Wilayah / Level / Status (Setelah Terverifikasi)**: `PATCH /admin/coordinators/{uuid}` (`{ "level"?, "status"?, "regency_codes"?, "wilayah_codes"?, "region_ids"?, "alasan"? }`) — otomatis tercatat di `verification_history[]`.
  - **Catat Sanksi**: `POST /admin/coordinators/{uuid}/sanctions` (`{ "tingkat": "ringan|sedang|berat", "jenis", "alasan", "selesai"? }`).
- **Daftar Toko & Antrean Verifikasi Alamat (`GET /admin/stores?per_page=20`)**:
  - Setiap baris menyertakan field siap tampil untuk kolom **Koordinator**, **Wilayah**, & **Antrean Alamat**:
    - **`koordinator_nama`**, **`koordinator_email`**, **`koordinator_username`** (fallback otomatis `nama_lengkap` → `username` → `email`)
    - **`wilayah_label`** (diambil dari `active_address.area_publik` → `active_address.region.nama` → `latest_address.area_publik` → `latest_address.region.nama` → `coordinator.regions`)
    - **`latest_address`** & **`pending_address`** (alamat yang berstatus `diajukan`/`dalam_verifikasi`, lengkap dengan `region`, `checks[]`, `wilayah_code`, `regency_code`, serta field terdekripsi **`jalan_nomor`**, **`bukti_ref`**, **`kontak_toko`**), serta **`items_count`**.
    - Relasi lengkap `coordinator.user`, `coordinator.regions` *(tiap region menyertakan `wilayah_code` & `regency_code`)*, `active_address.region`, dan `addresses[].region` juga selalu dimuat.
  - Moderasi toko: `POST /admin/stores/{uuid}/moderate`.
- Verifikasi Alamat Toko:
  - `POST /admin/store-addresses/{addressUuid}/checks` (`kode`: `V1..V8`, `lulus`: `true|false`, `catatan?`)
  - `POST /admin/store-addresses/{addressUuid}/verify` *(butuh `V1–V7`, plus `V8` untuk Level 1)*
  - `POST /admin/store-addresses/{addressUuid}/reject` (`status`: `perlu_perbaikan|ditolak`, `alasan`)

### 3.2 Semua Barang, Antrean Review, & Audit Sampling
- **Semua Barang Lintas Toko/Wilayah**: `GET /admin/items?status=&q=&category_id=&jalur=&grade=&store_uuid=&coordinator_uuid=&per_page=20`
- `GET /admin/review/queue?per_page=20`
- `POST /admin/items/{uuid}/review` (`keputusan`: `setuju|revisi|tolak`, `price_idr?`, `special_price_approval?`, `catatan_per_butir?`, `alasan?`)
- `POST /admin/items/{uuid}/audit` (`hasil`: `lulus|gagal`, `catatan?`)

### 3.3 Manajemen Voucher, Komplain, Payout, Ledger, Charity, & Laporan CSV
- **Voucher E-Commerce**:
  - `GET /admin/vouchers?per_page=20`, `POST /admin/vouchers`, `PATCH /admin/vouchers/{uuid}`, `DELETE /admin/vouchers/{uuid}`
- **Komplain & Payout**:
  - `GET /admin/disputes?status=&per_page=20`
  - **Detail Komplain (beserta Chat & Bukti)**: `GET /admin/disputes/{uuid}` *(mengembalikan `order`, `items`, `buyer`, `coordinator`, `messages[]` beserta `sender` & `media[]`, `bukti_kemas_media`, dan `evidence_media[]`)*
  - `POST /admin/disputes/{uuid}/decide`
  - `GET /admin/payouts?per_page=20` → `POST /admin/payouts/{uuid}/transfer` (`bukti_ref`) / `reject` (`alasan`)
- **Ledger, Charity, Pool Balances, & Export Laporan CSV (WAL-07)**:
  - `GET /admin/ledger/reconciliation` (`balanced === true`), `POST /admin/ledger/adjustments` (`Idempotency-Key`)
  - **Export Penjualan CSV**: `GET /admin/reports/sales/export?from=&to=&status=`
  - **Export Ledger CSV**: `GET /admin/reports/ledger/export?from=&to=`
  - **Program Charity & Pencairan**:
    - `GET /admin/programs?status=&per_page=20` → `POST /admin/programs/{uuid}/approve` | **`POST /admin/programs/{uuid}/reject`** (`{ "alasan": "..." }`)
    - **`GET /admin/pool/balances`** *(saldo `global`: `GUARANTEE_RESERVE`, `OPS_PLATFORM`, `GATEWAY_CLEARING`, `CHARITY_POOL`; `regional_pools[]`; dan `program_wallets[]`)*
    - `POST /admin/pool/allocate` (`Idempotency-Key`)
    - **`GET /admin/disbursements?status=&program_uuid=&per_page=20`** → `POST /admin/disbursements/{uuid}/approve` | **`POST /admin/disbursements/{uuid}/reject`** (`{ "alasan": "..." }`)
- **Skema Bagi Hasil, Pengaturan, & Halaman Statis**:
  - `GET /admin/split-schemes`, `POST /admin/split-schemes`, `POST /admin/split-schemes/{uuid}/announce`
  - `GET /admin/pages`, `PUT /admin/pages`, `GET /admin/config`, `PATCH /admin/config`, **`GET /admin/settings`**, `PATCH /admin/settings`, `GET /admin/audit-logs?per_page=25`

### 3.3b Pantau & Tugaskan Pengajuan Donasi Barang Lintas Wilayah (Admin)
Admin (`role_id = 1`) dapat memantau seluruh pengajuan donasi barang dari Storefront lintas wilayah, termasuk pengajuan di wilayah yang **belum memiliki koordinator aktif terdekat** (`assigned_coordinator_id = null`):

- **Daftar Semua Pengajuan**: `GET /admin/donation-requests`
  - Query parameter opsional:
    - `status`: `diajukan` | `dijadwalkan` | `diambil` | `selesai` | `dibatalkan`
    - `unassigned`: `true` *(filter khusus pengajuan yang belum ada koordinatornya)*
    - `coordinator_uuid`: filter berdasarkan koordinator tertentu
    - `q`: pencarian pada `kode_pengajuan`, `nama_donatur`, `ringkasan_barang`, atau `alamat_singkat`
    - `per_page`: `1–100` (default `20`)
  - Setiap item menyertakan `foto_urls[]`, `region`, `assigned_coordinator` (beserta `user` & `store`), serta `donor`.
- **Tugaskan / Ganti Koordinator & Update Status**: `PATCH /admin/donation-requests/{uuid}`
  ```json
  {
    "coordinator_uuid": "uuid-koordinator",
    "status": "dijadwalkan",
    "catatan": "Ditugaskan manual oleh Admin ke koordinator terdekat"
  }
  ```
  *(Semua field opsional; kirim `coordinator_uuid: null` jika ingin melepas penugasan koordinator.)*
- **Hapus Pengajuan Donasi Barang (Khusus Admin)**: `DELETE /admin/donation-requests/{uuid}`
  - Hanya dapat diakses oleh **Admin (`role_id = 1`)**; role lain ditolak `403`.
  - Menghapus data pengajuan beserta file foto awal yang tersimpan di server, lalu mengembalikan `{ "uuid": "...", "kode_pengajuan": "..." }`.

### 3.4 Master Data Admin (Kategori, SOP, Panduan Harga, Ongkir)
- **Kategori**: `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/{uuid}`, `DELETE /admin/categories/{uuid}`
  ```json
  // POST /admin/categories
  {
    "kode": "OL",
    "nama": "Olahraga & Outdoor",
    "aktif": true,
    "terlarang": false,
    "aturan": { "pickup_only": false },
    "urutan": 12
  }
  ```
- **SOP Kurasi per Kategori**: `GET /admin/sop-templates`, `POST /admin/sop-templates/{templateId}/checks`, `PATCH /admin/sop-checks/{checkId}`, `DELETE /admin/sop-checks/{checkId}`
  ```json
  // POST /admin/sop-templates/{templateId}/checks
  {
    "kode": "OL01",
    "teks": "Fungsi mekanis alat olahraga lulus uji",
    "tipe": "bool",
    "wajib": true,
    "butuh_bukti": "none",
    "on_fail": "fix",
    "urutan": 1
  }
  ```
  *(Enum: `tipe`: `bool|text|number`, `butuh_bukti`: `none|foto|video`, `on_fail`: `fix|reject`.)*
- **Panduan Harga (Kategori × Grade)**: `GET /admin/price-guidelines`, `POST /admin/price-guidelines` *(upsert by `category_id` + `grade`)*, `DELETE /admin/price-guidelines/{id}`
  ```json
  // POST /admin/price-guidelines (category_id: null = global)
  {
    "category_id": 4,
    "grade": "A",
    "min_pct": 55,
    "max_pct": 75
  }
  ```
- **Tabel Ongkir (Zona × Berat)**: `GET /admin/shipping-rates`, `POST /admin/shipping-rates`, `PATCH /admin/shipping-rates/{id}`, `DELETE /admin/shipping-rates/{id}`
  ```json
  // POST /admin/shipping-rates
  {
    "origin_region_id": null,
    "zona": "dalam_kota",
    "berat_min_g": 0,
    "berat_max_g": 1000,
    "tarif_idr": 10000,
    "aktif": true
  }
  ```
  *(Enum `zona`: `dalam_kota|jawa_barat|luar_jawa_barat`; satuan berat dalam **gram**: `berat_min_g`, `berat_max_g`; tarif dalam Rupiah: `tarif_idr`.)*

---

## 4. Pengaturan 2FA TOTP & Login Challenge (Admin & Koordinator — PRD AUT-01)

- **Deteksi saat Login (`POST /api/v1/login`)**: respons sekarang menyertakan flag **`data.requires_2fa`** (`true` jika user sudah mengaktifkan 2FA). Jika `requires_2fa === true`, tampilkan modal input kode 6 digit (atau recovery code) dan panggil `POST /barokahiin/auth/2fa/verify` sebelum masuk ke dasbor.
- **Manajemen 2FA** (berlaku untuk Admin `role_id = 1` & Koordinator `role_id = 9`, Bearer token):
  - `GET /barokahiin/auth/2fa/status` — `{ enabled, enabled_at, last_verified_at, recovery_codes_remaining }`.
  - `POST /barokahiin/auth/2fa/setup` — menghasilkan `secret`, `otpauth_uri` (QR Google Authenticator / Authy), dan 8 `recovery_codes` sekali pakai.
  - `POST /barokahiin/auth/2fa/confirm` (`{ "code": "123456" }`) — konfirmasi kode 6 digit & aktifkan 2FA.
  - `POST /barokahiin/auth/2fa/verify` (`{ "code": "123456" | "XXXX-XXXX" }`) — verifikasi login challenge (TOTP atau recovery code).
  - `POST /barokahiin/auth/2fa/disable` (`{ "code": "123456" }`) — nonaktifkan 2FA.

---

## 5. Penanganan Kode Error di Konsol

| HTTP | `error.code` | Tindakan UI |
|---|---|---|
| `403` | Forbidden | Pastikan akun Admin diarahkan ke `/admin/*` dan akun Koordinator ke `/console/*`. |
| `404` | `NOT_FOUND` / `OUT_OF_SCOPE` | Data tidak ada atau di luar wilayah penugasan koordinator. |
| `409` | `VERSION_CONFLICT` | Barang telah diubah sesi lain — muat ulang data barang. |
| `409` | `ACTIVE_ORDERS_EXIST` | Tahan ubah alamat toko sampai pesanan aktif selesai. |
| `409` | `INVALID_TRANSITION` | Pastikan urutan status pesanan diikuti (`dibayar` → `disiapkan` → `dikirim` / `siap_diambil`). |
| `422` | `STORE_NOT_READY` | Toko/alamat/koordinator belum lengkap. Baca `error.fields.missing_requirements[]` dan arahkan ke halaman Onboarding Profil & Alamat Toko. |
| `422` | `ITEM_NOT_SUBMITTABLE` / `WILAYAH_REQUIRED` / `FORBIDDEN_CATEGORY` | Tampilkan pesan dari `error.message` pada form. |
