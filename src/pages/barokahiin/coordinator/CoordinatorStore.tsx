import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  MapPin,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Store,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  EMPTY_WILAYAH,
  deleteConsoleMedia,
  getConsoleStore,
  getConsoleStoreScore,
  parseBarokahiinError,
  pauseConsoleStore,
  resumeConsoleStore,
  submitStoreAddress,
  updateConsoleStore,
  type BarokahiinMedia,
  type FlexibleOperatingHours,
  type WilayahValue,
} from "@/services/barokahiin";
import { openPreviewModal } from "@/utils/previewUtils";
import {
  ConfirmDialog,
  ConsolePanel,
  ConsoleSelect,
  ErrorBanner,
  FieldWrapper,
  InfoBanner,
  LevelBadge,
  LoadingSkeleton,
  StatusBadge,
  StoreReadinessBanner,
  WilayahCascader,
} from "../components/ui/ConsoleUi";
import { MediaUploadQueue } from "../components/ui/MediaUploadQueue";
import { StoreMapPreview } from "../components/ui/StoreMapPreview";
import {
  ADDRESS_CHECKS_SPEC,
  formatDateId,
  normalizePhoneId,
  unwrapStorePayload,
} from "../components/ui/utils";

const DAYS_OF_WEEK = [
  { key: "senin", label: "Senin" },
  { key: "selasa", label: "Selasa" },
  { key: "rabu", label: "Rabu" },
  { key: "kamis", label: "Kamis" },
  { key: "jumat", label: "Jumat" },
  { key: "sabtu", label: "Sabtu" },
  { key: "minggu", label: "Minggu" },
] as const;

interface DaySchedule {
  open: boolean;
  start: string;
  end: string;
}

type ScheduleMap = Record<string, DaySchedule>;

function defaultSchedule(): ScheduleMap {
  return {
    senin: { open: true, start: "09:00", end: "17:00" },
    selasa: { open: true, start: "09:00", end: "17:00" },
    rabu: { open: true, start: "09:00", end: "17:00" },
    kamis: { open: true, start: "09:00", end: "17:00" },
    jumat: { open: true, start: "09:00", end: "17:00" },
    sabtu: { open: true, start: "09:00", end: "15:00" },
    minggu: { open: false, start: "09:00", end: "15:00" },
  };
}

function parseOperatingHours(raw: unknown): {
  mode: "setiap_hari" | "hari_tertentu";
  dailyStart: string;
  dailyEnd: string;
  catatan: string;
  schedule: ScheduleMap;
  timezone: "WIB" | "WITA" | "WIT";
} {
  const base = defaultSchedule();
  let mode: "setiap_hari" | "hari_tertentu" = "setiap_hari";
  let dailyStart = "08:00";
  let dailyEnd = "20:00";
  let catatan = "";
  let tz: "WIB" | "WITA" | "WIT" = "WIB";

  if (!raw) {
    return { mode, dailyStart, dailyEnd, catatan, schedule: base, timezone: tz };
  }

  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return {
        mode,
        dailyStart,
        dailyEnd,
        catatan: raw,
        schedule: base,
        timezone: tz,
      };
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  if (obj) {
    if (
      obj.timezone === "WIB" ||
      obj.timezone === "WITA" ||
      obj.timezone === "WIT"
    ) {
      tz = obj.timezone;
    }
    if (typeof obj.catatan === "string") catatan = obj.catatan;

    if (obj.mode === "setiap_hari") {
      mode = "setiap_hari";
      if (typeof obj.jam_buka === "string") dailyStart = obj.jam_buka;
      if (typeof obj.jam_tutup === "string") dailyEnd = obj.jam_tutup;
      return { mode, dailyStart, dailyEnd, catatan, schedule: base, timezone: tz };
    }

    const hariSource =
      obj.hari && typeof obj.hari === "object"
        ? (obj.hari as Record<string, unknown>)
        : obj;

    if (obj.mode === "hari_tertentu" || obj.hari) {
      mode = "hari_tertentu";
    }

    let foundPerDay = false;
    for (const d of DAYS_OF_WEEK) {
      const val = hariSource[d.key];
      if (typeof val === "string") {
        foundPerDay = true;
        const lower = val.toLowerCase();
        if (lower === "tutup" || lower === "closed" || lower === "-") {
          base[d.key] = { open: false, start: "09:00", end: "17:00" };
        } else {
          const match = val.match(
            /(\d{1,2}[:.]\d{2})\s*[-–]\s*(\d{1,2}[:.]\d{2})/,
          );
          if (match) {
            base[d.key] = {
              open: true,
              start: match[1].replace(".", ":").padStart(5, "0"),
              end: match[2].replace(".", ":").padStart(5, "0"),
            };
          }
        }
      } else if (val && typeof val === "object") {
        foundPerDay = true;
        const v = val as Record<string, unknown>;
        base[d.key] = {
          open: Boolean(v.buka ?? v.open ?? false),
          start: String(v.jam_buka ?? v.start ?? "09:00"),
          end: String(v.jam_tutup ?? v.end ?? "17:00"),
        };
      }
    }
    if (foundPerDay && obj.mode !== "setiap_hari") {
      mode = "hari_tertentu";
    }
  }

  return { mode, dailyStart, dailyEnd, catatan, schedule: base, timezone: tz };
}

function serializeOperatingHours(params: {
  mode: "setiap_hari" | "hari_tertentu";
  dailyStart: string;
  dailyEnd: string;
  catatan: string;
  schedule: ScheduleMap;
  timezone: "WIB" | "WITA" | "WIT";
}): FlexibleOperatingHours {
  if (params.mode === "setiap_hari") {
    return {
      mode: "setiap_hari",
      jam_buka: params.dailyStart,
      jam_tutup: params.dailyEnd,
      catatan: params.catatan.trim() || undefined,
      timezone: params.timezone,
    };
  }

  const hari: NonNullable<FlexibleOperatingHours["hari"]> = {};
  for (const d of DAYS_OF_WEEK) {
    const item = params.schedule[d.key];
    hari[d.key] = item?.open
      ? { buka: true, jam_buka: item.start, jam_tutup: item.end }
      : { buka: false };
  }
  return {
    mode: "hari_tertentu",
    catatan: params.catatan.trim() || undefined,
    timezone: params.timezone,
    hari,
  };
}

function formatOperatingHoursSummary(params: {
  mode: "setiap_hari" | "hari_tertentu";
  dailyStart: string;
  dailyEnd: string;
  catatan: string;
  schedule: ScheduleMap;
  timezone: "WIB" | "WITA" | "WIT";
}): string[] {
  if (params.mode === "setiap_hari") {
    const lines = [
      `Buka setiap hari: ${params.dailyStart} - ${params.dailyEnd} ${params.timezone}`,
    ];
    if (params.catatan.trim()) lines.push(params.catatan.trim());
    return lines;
  }
  const lines: string[] = [];
  for (const d of DAYS_OF_WEEK) {
    const item = params.schedule[d.key];
    if (item?.open) {
      lines.push(`${d.label}: ${item.start} - ${item.end} ${params.timezone}`);
    }
  }
  if (params.catatan.trim()) lines.push(params.catatan.trim());
  return lines.length > 0 ? lines : ["Belum ada hari buka yang dipilih"];
}

export default function CoordinatorStore() {
  const queryClient = useQueryClient();

  const storeQuery = useQuery({
    queryKey: ["barokahiin", "console", "store"],
    queryFn: getConsoleStore,
  });

  const scoreQuery = useQuery({
    queryKey: ["barokahiin", "console", "store-score"],
    queryFn: getConsoleStoreScore,
  });

  const { store, readiness } = unwrapStorePayload(storeQuery.data);

  // Profile form state
  const [nama, setNama] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [kebijakan, setKebijakan] = useState("");
  const [hoursMode, setHoursMode] = useState<"setiap_hari" | "hari_tertentu">(
    "setiap_hari",
  );
  const [dailyStart, setDailyStart] = useState("08:00");
  const [dailyEnd, setDailyEnd] = useState("20:00");
  const [hoursNote, setHoursNote] = useState("");
  const [schedule, setSchedule] = useState<ScheduleMap>(defaultSchedule);
  const [timezone, setTimezone] = useState<"WIB" | "WITA" | "WIT">("WIB");

  // Address modal + 3-step wizard state
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [addrStep, setAddrStep] = useState<1 | 2 | 3>(1);
  const [locatingGps, setLocatingGps] = useState(false);
  const [jalanNomor, setJalanNomor] = useState("");
  const [rtRw, setRtRw] = useState("");
  const [wilayah, setWilayah] = useState<WilayahValue>(EMPTY_WILAYAH);
  const [kodePos, setKodePos] = useState("");
  const [patokan, setPatokan] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [jenisTempat, setJenisTempat] = useState<"rumah" | "ruko" | "gudang">(
    "rumah",
  );
  const [statusPenguasaan, setStatusPenguasaan] = useState<
    "milik" | "sewa" | "pinjam"
  >("milik");
  const [buktiRef, setBuktiRef] = useState("");
  const [kontakToko, setKontakToko] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<BarokahiinMedia[]>([]);
  const [addressError, setAddressError] = useState<string | null>(null);

  // Pause dialog
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseDays, setPauseDays] = useState("7");

  const [syncedStore, setSyncedStore] = useState<typeof store>(null);

  if (store && store !== syncedStore) {
    setSyncedStore(store);
    setNama(store.nama ?? "");
    setDeskripsi(store.deskripsi ?? "");
    setKebijakan(store.kebijakan_tambahan ?? "");

    const parsedHours = parseOperatingHours(store.jam_operasional);
    setHoursMode(parsedHours.mode);
    setDailyStart(parsedHours.dailyStart);
    setDailyEnd(parsedHours.dailyEnd);
    setHoursNote(parsedHours.catatan);
    setSchedule(parsedHours.schedule);
    setTimezone(parsedHours.timezone);

    const addr = store.pending_address || store.active_address;
    if (addr) {
      setJalanNomor(addr.jalan_nomor ?? "");
      setRtRw(addr.rt_rw ?? "");
      const addrAny = addr as unknown as Record<string, unknown>;
      setWilayah({
        province_code: String(addrAny.province_code ?? ""),
        regency_code: String(addrAny.regency_code ?? ""),
        district_code: String(addrAny.district_code ?? ""),
        village_code: String(addrAny.village_code ?? ""),
      });
      setKodePos(addr.kode_pos ?? "");
      setPatokan(addr.patokan ?? "");
      if (addr.lat !== null && addr.lat !== undefined) setLat(String(addr.lat));
      if (addr.lng !== null && addr.lng !== undefined) setLng(String(addr.lng));
      setJenisTempat(addr.jenis_tempat ?? "rumah");
      setStatusPenguasaan(addr.status_penguasaan ?? "milik");
      setBuktiRef(addr.bukti_ref ?? "");
      setKontakToko(addr.kontak_toko ?? "");
    }
  }

  useEffect(() => {
    if (!addressModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddressModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addressModalOpen]);

  const openDaysCount =
    hoursMode === "setiap_hari"
      ? 7
      : DAYS_OF_WEEK.filter((d) => schedule[d.key]?.open).length;

  const saveProfileMut = useMutation({
    mutationFn: () =>
      updateConsoleStore({
        nama: nama.trim(),
        deskripsi: deskripsi.trim(),
        kebijakan_tambahan: kebijakan.trim(),
        jam_operasional: serializeOperatingHours({
          mode: hoursMode,
          dailyStart,
          dailyEnd,
          catatan: hoursNote,
          schedule,
          timezone,
        }),
      }),
    onSuccess: () => {
      toast.success(
        store ? "Profil toko berhasil disimpan" : "Profil toko berhasil dibuat",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const submitAddressMut = useMutation({
    mutationFn: () => {
      const mediaIds = uploadedPhotos
        .map((m) => m.id ?? m.uuid)
        .filter(Boolean);
      return submitStoreAddress({
        jalan_nomor: jalanNomor.trim(),
        rt_rw: rtRw.trim() || "Tidak ada",
        province_code: wilayah.province_code || undefined,
        regency_code: wilayah.regency_code || undefined,
        district_code: wilayah.district_code || undefined,
        village_code: wilayah.village_code,
        kode_pos: kodePos.trim(),
        patokan: patokan.trim(),
        lat: Number(lat),
        lng: Number(lng),
        jenis_tempat: jenisTempat,
        status_penguasaan: statusPenguasaan,
        ...(mediaIds.length > 0 ? { foto_media_ids: mediaIds } : {}),
        bukti_ref: buktiRef.trim(),
        kontak_toko: normalizePhoneId(kontakToko.trim()),
      });
    },
    onSuccess: () => {
      setAddressError(null);
      setAddressModalOpen(false);
      toast.success("Pengajuan alamat toko dikirim untuk verifikasi Admin");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => {
      const parsed = parseBarokahiinError(err);
      setAddressError(parsed.message);
      toast.error(parsed.message);
    },
  });

  const pauseMut = useMutation({
    mutationFn: () => pauseConsoleStore(Number(pauseDays)),
    onSuccess: () => {
      setPauseOpen(false);
      toast.success("Toko berhasil dijeda");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const resumeMut = useMutation({
    mutationFn: resumeConsoleStore,
    onSuccess: () => {
      toast.success("Toko kembali aktif");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  if (storeQuery.isLoading) return <LoadingSkeleton rows={4} />;
  if (storeQuery.error) {
    return (
      <ErrorBanner
        message={
          parseBarokahiinError(storeQuery.error, "Gagal memuat data toko.")
            .message
        }
        onRetry={() => void storeQuery.refetch()}
      />
    );
  }
  const latestAddress =
    store?.pending_address ||
    store?.active_address ||
    store?.addresses?.[0] ||
    null;
  const resolvedStoreUuid =
    store?.uuid ||
    (store as unknown as Record<string, unknown> | null)?.store_uuid?.toString() ||
    "";
  const resolvedAddressUuid = latestAddress?.uuid || "";
  const isAddressVerified = Boolean(
    store?.address_verified || store?.active_address?.status === "terverifikasi",
  );
  const checks = latestAddress?.checks ?? [];

  // Safe Score & Level parsing (never show undefined)
  const scoreRawObj = scoreQuery.data as
    | (Record<string, unknown> & {
        score?: number | null;
        store_score?: number | null;
        total_score?: number | null;
        level?: number;
        components?: Record<string, number>;
      })
    | undefined;
  const numericScoreCandidate =
    scoreRawObj?.score ??
    scoreRawObj?.store_score ??
    scoreRawObj?.total_score ??
    store?.store_score;
  const hasValidScore =
    typeof numericScoreCandidate === "number" &&
    Number.isFinite(numericScoreCandidate);
  const resolvedLevel = Number(
    scoreRawObj?.level ?? store?.coordinator?.level ?? 1,
  );
  const scoreComponents =
    scoreRawObj?.components && typeof scoreRawObj.components === "object"
      ? scoreRawObj.components
      : null;

  const readinessItems = [
    {
      label: "Profil toko terisi (nama, deskripsi, jam operasional)",
      done: Boolean(store?.nama && openDaysCount >= 1),
    },
    {
      label: "Alamat lengkap dan pin peta telah diajukan",
      done: Boolean(latestAddress?.jalan_nomor && latestAddress?.patokan),
    },
    {
      label: "Foto lokasi tampak depan (minimal 2) dan bukti alamat",
      done:
        uploadedPhotos.length >= 2 ||
        (latestAddress?.foto_media_ids?.length ?? 0) >= 2 ||
        Boolean(latestAddress?.bukti_ref),
    },
    {
      label: "Verifikasi alamat oleh Admin (V1 sampai V8)",
      done: isAddressVerified,
    },
  ];

  const operatingSummaryLines = formatOperatingHoursSummary({
    mode: hoursMode,
    dailyStart,
    dailyEnd,
    catatan: hoursNote,
    schedule,
    timezone,
  });

  const handleSubmitAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) {
      setAddressError(
        "Profil toko belum dibuat. Simpan profil toko terlebih dahulu sebelum mengajukan alamat.",
      );
      return;
    }
    if (!wilayah.village_code) {
      setAddressError(
        "Wilayah alamat toko wajib dipilih sampai tingkat Kelurahan / Desa.",
      );
      setAddrStep(1);
      return;
    }
    if (!jalanNomor.trim()) {
      setAddressError("Nama jalan dan nomor wajib diisi.");
      setAddrStep(1);
      return;
    }
    if (kodePos.trim().length !== 5) {
      setAddressError("Kode pos wajib tepat 5 karakter (contoh: 40131).");
      setAddrStep(1);
      return;
    }
    if (patokan.trim().length < 5) {
      setAddressError(
        "Patokan wajib minimal 5 karakter (contoh: Dekat Masjid Al-Hidayah).",
      );
      setAddrStep(1);
      return;
    }
    if (!kontakToko.trim()) {
      setAddressError("Nomor kontak toko aktif wajib diisi.");
      setAddrStep(1);
      return;
    }
    if (!lat.trim() || !lng.trim()) {
      setAddressError(
        "Koordinat lokasi wajib diisi. Klik Gunakan GPS pada Langkah 2 atau masukkan latitude dan longitude.",
      );
      setAddrStep(2);
      return;
    }
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (
      !Number.isFinite(latNum) ||
      latNum < -90 ||
      latNum > 90 ||
      !Number.isFinite(lngNum) ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      setAddressError(
        "Koordinat latitude (-90 s/d 90) dan longitude (-180 s/d 180) harus valid.",
      );
      setAddrStep(2);
      return;
    }
    if (!buktiRef.trim()) {
      setAddressError(
        "Bukti alamat wajib diisi (surat domisili, tagihan listrik/air, bukti sewa, atau izin pemilik/RT).",
      );
      setAddrStep(3);
      return;
    }
    setAddressError(null);
    submitAddressMut.mutate();
  };

  return (
    <div className="space-y-5">
      <StoreReadinessBanner readiness={readiness} />

      {/* Readiness checklist */}
      <ConsolePanel
        icon={ShieldCheck}
        title="Kesiapan Toko Koordinator"
        description="Toko tidak dapat mengajukan atau menerbitkan barang sebelum profil toko, alamat terverifikasi, dan verifikasi koordinator selesai."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={store?.status ?? "belum_verifikasi"} />
            {store && (store.status === "dijeda" ? (
              <button
                type="button"
                className="brk-btn brk-btn-daun"
                disabled={resumeMut.isPending}
                onClick={() => resumeMut.mutate()}
              >
                <PlayCircle className="size-4" aria-hidden="true" />
                <span>Aktifkan kembali</span>
              </button>
            ) : (
              <button
                type="button"
                className="brk-btn brk-btn-secondary"
                onClick={() => setPauseOpen(true)}
              >
                <PauseCircle className="size-4" aria-hidden="true" />
                <span>Jeda toko (cuti)</span>
              </button>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {readinessItems.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-3 rounded-xl border p-3.5"
              style={{
                backgroundColor: item.done ? "var(--daun-muda)" : "var(--kertas)",
                borderColor: item.done ? "var(--daun)" : "var(--garis)",
              }}
            >
              {item.done ? (
                <CheckCircle2
                  className="mt-0.5 size-5 shrink-0"
                  style={{ color: "var(--daun)" }}
                  aria-hidden="true"
                />
              ) : (
                <Clock
                  className="mt-0.5 size-5 shrink-0"
                  style={{ color: "var(--peringatan-teks)" }}
                  aria-hidden="true"
                />
              )}
              <span className="text-sm font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      </ConsolePanel>

      {/* Reorder visually so new coordinators see Profil Toko FIRST before Alamat Toko */}
      <div className="flex flex-col gap-5">
      {/* Compact Verified Address Card (opens Modal for editing/submitting) */}
      <ConsolePanel
        className={!store ? "order-2" : "order-1"}
        icon={MapPin}
        title="Alamat Toko Terverifikasi (Titik Ambil)"
        description="Alamat lengkap hanya dibuka ke pembeli yang sudah membayar dengan metode Ambil di tempat."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {latestAddress && <StatusBadge value={latestAddress.status} />}
            <button
              type="button"
              className="brk-btn brk-btn-primary"
              disabled={!store}
              title={
                !store
                  ? "Simpan profil toko terlebih dahulu sebelum mengajukan alamat"
                  : undefined
              }
              onClick={() => {
                if (!store) {
                  toast.error(
                    "Simpan profil toko terlebih dahulu sebelum mengajukan alamat toko.",
                  );
                  return;
                }
                setAddressError(null);
                setAddrStep(1);
                setAddressModalOpen(true);
              }}
            >
              <MapPin className="size-4" aria-hidden="true" />
              <span>
                {latestAddress ? "Ubah / Ajukan Ulang Alamat" : "Ajukan Alamat Toko"}
              </span>
            </button>
          </div>
        }
      >
        {!store && (
          <div className="mb-4">
            <InfoBanner
              tone="info"
              title="Buat profil toko terlebih dahulu"
              message="Isi dan simpan Profil Toko di bawah terlebih dahulu. Setelah profil toko tersimpan, tombol Ajukan Alamat Toko akan aktif."
            />
          </div>
        )}

        {latestAddress?.status === "perlu_perbaikan" && (
          <div className="mb-4">
            <InfoBanner
              tone="warning"
              title="Alamat memerlukan perbaikan"
              message={
                latestAddress.alasan_tolak ||
                "Periksa catatan pada butir V1 sampai V8 di bawah, lalu ajukan ulang melalui tombol di atas."
              }
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className="space-y-2 rounded-xl border p-4 text-sm lg:col-span-5"
            style={{
              backgroundColor: "var(--kertas)",
              borderColor: "var(--garis)",
            }}
          >
            {latestAddress ? (
              <>
                <p className="font-bold">
                  {latestAddress.jalan_nomor} ({latestAddress.rt_rw})
                </p>
                <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                  Patokan: {latestAddress.patokan || "-"}, Kode pos{" "}
                  <span className="brk-num font-semibold">
                    {latestAddress.kode_pos || "-"}
                  </span>
                </p>
                <p className="text-xs capitalize" style={{ color: "var(--muted-brk)" }}>
                  Tempat: {latestAddress.jenis_tempat || "-"} (
                  {latestAddress.status_penguasaan || "-"}), Kontak:{" "}
                  <span className="brk-num">{latestAddress.kontak_toko || "-"}</span>
                </p>
                {latestAddress.lat && latestAddress.lng && (
                  <div className="pt-2">
                    <StoreMapPreview
                      lat={latestAddress.lat}
                      lng={latestAddress.lng}
                      label={store?.nama || "Lokasi Toko"}
                      height={170}
                    />
                  </div>
                )}
                {latestAddress.reverify_due_at && (
                  <p className="pt-1 text-xs" style={{ color: "var(--muted-brk)" }}>
                    Verifikasi ulang berikutnya:{" "}
                    <strong>
                      {formatDateId(latestAddress.reverify_due_at, false)}
                    </strong>
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm" style={{ color: "var(--muted-brk)" }}>
                Belum ada alamat toko yang diajukan. Klik{" "}
                <strong>Ajukan Alamat Toko</strong> untuk memulai verifikasi V1 sampai V8.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-7">
            {ADDRESS_CHECKS_SPEC.map((spec) => {
              const found = checks.find((c) => c.kode === spec.kode);
              return (
                <div
                  key={spec.kode}
                  className="rounded-lg border p-2.5 text-xs"
                  style={{
                    backgroundColor: found
                      ? found.lulus
                        ? "var(--daun-muda)"
                        : "var(--bahaya-muda)"
                      : "var(--kertas)",
                    borderColor: found
                      ? found.lulus
                        ? "var(--daun)"
                        : "var(--bahaya)"
                      : "var(--garis)",
                  }}
                >
                  <div className="flex items-center justify-between gap-1 font-bold">
                    <span>{spec.kode}</span>
                    {found ? (
                      found.lulus ? (
                        <CheckCircle2
                          className="size-3.5"
                          style={{ color: "var(--daun)" }}
                        />
                      ) : (
                        <XCircle
                          className="size-3.5"
                          style={{ color: "var(--bahaya)" }}
                        />
                      )
                    ) : (
                      <Clock
                        className="size-3.5"
                        style={{ color: "var(--muted-brk)" }}
                      />
                    )}
                  </div>
                  <p
                    className="mt-1 line-clamp-2"
                    style={{ color: "var(--muted-brk)" }}
                  >
                    {found?.catatan || spec.judul}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </ConsolePanel>

      {/* Profile + Live public preview & Store Score */}
      <div className={`grid grid-cols-1 gap-5 lg:grid-cols-12 ${!store ? "order-1" : "order-2"}`}>
        <ConsolePanel
          className="lg:col-span-7"
          icon={Store}
          title="Profil Toko dan Jam Operasional"
          description="Jam operasional bersifat informasional bagi pembeli di Storefront dan tidak memblokir transaksi maupun checkout."
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (hoursMode === "hari_tertentu" && openDaysCount < 1) {
                toast.error("Pilih minimal 1 hari buka untuk jadwal hari tertentu.");
                return;
              }
              saveProfileMut.mutate();
            }}
          >
            <FieldWrapper
              id="store-nama"
              label="Nama toko"
              required
              helper="Unik, pantas, dan tidak meniru merek lain atau mengesankan sebagai pusat."
            >
              <input
                id="store-nama"
                className="brk-input"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                required
              />
            </FieldWrapper>

            <FieldWrapper
              id="store-deskripsi"
              label="Deskripsi toko"
              helper={`${deskripsi.length} dari 500 karakter`}
            >
              <textarea
                id="store-deskripsi"
                className="brk-textarea"
                maxLength={500}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
              />
            </FieldWrapper>

            {/* Flexible Operating Hours Editor (setiap_hari vs hari_tertentu) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    Jam operasional ({hoursMode === "setiap_hari" ? "Setiap hari" : `${openDaysCount} hari buka`})
                  </p>
                  <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                    Bersifat informasional bagi pembeli (tidak memblokir checkout).
                  </p>
                </div>
                <div className="w-28">
                  <ConsoleSelect
                    value={timezone}
                    onChange={(v) =>
                      setTimezone(v as "WIB" | "WITA" | "WIT")
                    }
                    options={[
                      { value: "WIB", label: "WIB" },
                      { value: "WITA", label: "WITA" },
                      { value: "WIT", label: "WIT" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHoursMode("setiap_hari")}
                  className={`brk-btn text-xs sm:text-sm ${hoursMode === "setiap_hari" ? "brk-btn-primary" : "brk-btn-secondary"}`}
                >
                  Buka setiap hari
                </button>
                <button
                  type="button"
                  onClick={() => setHoursMode("hari_tertentu")}
                  className={`brk-btn text-xs sm:text-sm ${hoursMode === "hari_tertentu" ? "brk-btn-primary" : "brk-btn-secondary"}`}
                >
                  Hari tertentu saja
                </button>
              </div>

              {hoursMode === "setiap_hari" ? (
                <div
                  className="grid grid-cols-1 gap-3 rounded-xl border p-3.5 sm:grid-cols-2"
                  style={{
                    backgroundColor: "var(--kertas)",
                    borderColor: "var(--garis)",
                  }}
                >
                  <FieldWrapper id="hours-daily-start" label="Jam buka">
                    <input
                      id="hours-daily-start"
                      type="time"
                      className="brk-input brk-num"
                      value={dailyStart}
                      onChange={(e) => setDailyStart(e.target.value)}
                    />
                  </FieldWrapper>
                  <FieldWrapper id="hours-daily-end" label="Jam tutup">
                    <input
                      id="hours-daily-end"
                      type="time"
                      className="brk-input brk-num"
                      value={dailyEnd}
                      onChange={(e) => setDailyEnd(e.target.value)}
                    />
                  </FieldWrapper>
                </div>
              ) : (
                <div className="space-y-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const dayVal = schedule[day.key] ?? {
                      open: false,
                      start: "09:00",
                      end: "17:00",
                    };
                    return (
                      <div
                        key={day.key}
                        className="flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:items-center sm:justify-between"
                        style={{
                          backgroundColor: dayVal.open
                            ? "var(--kertas)"
                            : "transparent",
                          borderColor: "var(--garis)",
                        }}
                      >
                        <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                          <input
                            type="checkbox"
                            checked={dayVal.open}
                            onChange={(e) =>
                              setSchedule((prev) => ({
                                ...prev,
                                [day.key]: {
                                  ...dayVal,
                                  open: e.target.checked,
                                },
                              }))
                            }
                            className="size-4"
                          />
                          <span className="w-16">{day.label}</span>
                        </label>

                        {dayVal.open ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              aria-label={`Jam buka ${day.label}`}
                              className="brk-input brk-num min-h-9 w-30 px-2 py-1 text-sm"
                              value={dayVal.start}
                              onChange={(e) =>
                                setSchedule((prev) => ({
                                  ...prev,
                                  [day.key]: {
                                    ...dayVal,
                                    start: e.target.value,
                                  },
                                }))
                              }
                            />
                            <span
                              className="text-xs font-semibold"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              s/d
                            </span>
                            <input
                              type="time"
                              aria-label={`Jam tutup ${day.label}`}
                              className="brk-input brk-num min-h-9 w-30 px-2 py-1 text-sm"
                              value={dayVal.end}
                              onChange={(e) =>
                                setSchedule((prev) => ({
                                  ...prev,
                                  [day.key]: {
                                    ...dayVal,
                                    end: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        ) : (
                          <span
                            className="text-xs font-medium"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Tutup
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <FieldWrapper
                id="store-hours-note"
                label="Catatan jam operasional (opsional)"
              >
                <input
                  id="store-hours-note"
                  className="brk-input"
                  value={hoursNote}
                  onChange={(e) => setHoursNote(e.target.value)}
                  placeholder="Contoh: Buka setiap hari termasuk akhir pekan"
                />
              </FieldWrapper>
            </div>

            <FieldWrapper
              id="store-kebijakan"
              label="Kebijakan toko tambahan"
              helper={`${kebijakan.length} dari 500 karakter`}
            >
              <textarea
                id="store-kebijakan"
                className="brk-textarea"
                maxLength={500}
                value={kebijakan}
                onChange={(e) => setKebijakan(e.target.value)}
              />
            </FieldWrapper>

            <button
              type="submit"
              className="brk-btn brk-btn-primary"
              disabled={saveProfileMut.isPending}
            >
              {saveProfileMut.isPending ? "Menyimpan..." : "Simpan profil toko"}
            </button>
          </form>
        </ConsolePanel>

        <div className="space-y-5 lg:col-span-5">
          {/* Live storefront preview */}
          <ConsolePanel
            icon={Store}
            title="Pratinjau kartu toko publik"
            description="Alamat lengkap tidak tampil di publik, hanya area Kabupaten/Kota."
          >
            <div
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: "var(--kertas)",
                borderColor: "var(--garis)",
              }}
            >
              {store?.cover_url && (
                <button
                  type="button"
                  onClick={() => openPreviewModal(store.cover_url!)}
                  className="block w-full cursor-pointer overflow-hidden border-b"
                  style={{ borderColor: "var(--garis)" }}
                  aria-label="Perbesar foto sampul toko"
                >
                  <img
                    src={store.cover_url}
                    alt={`Foto sampul ${nama || "toko"}`}
                    className="h-32 w-full object-cover"
                  />
                </button>
              )}
              <div className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  {store?.logo_url && (
                    <button
                      type="button"
                      onClick={() => openPreviewModal(store.logo_url!)}
                      className="size-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border"
                      style={{ borderColor: "var(--garis)" }}
                      aria-label="Perbesar logo toko"
                    >
                      <img
                        src={store.logo_url}
                        alt={`Logo ${nama || "toko"}`}
                        className="size-full object-cover"
                      />
                    </button>
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold">
                      {nama || "Nama Toko Anda"}
                    </h3>
                    <p
                      className="mt-0.5 text-sm"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      {store?.region_name || "Wilayah penugasan"}
                    </p>
                  </div>
                </div>
                <LevelBadge level={resolvedLevel} />
              </div>

              <p className="mt-3 text-sm" style={{ color: "var(--tinta)" }}>
                {deskripsi || "Deskripsi singkat toko akan tampil di sini."}
              </p>

              <div
                className="mt-3 space-y-1.5 border-t pt-3 text-xs"
                style={{
                  borderColor: "var(--garis)",
                  color: "var(--muted-brk)",
                }}
              >
                <p className="font-semibold" style={{ color: "var(--tinta)" }}>
                  Jam operasional ({timezone}):
                </p>
                <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {operatingSummaryLines.map((line) => (
                    <li key={line} className="brk-num">
                      {line}
                    </li>
                  ))}
                </ul>
                <p className="pt-1">
                  Rating:{" "}
                  <strong>
                    {store?.review_count && store.review_count >= 10
                      ? `${store.rating ?? 0} (${store.review_count} ulasan)`
                      : "Toko baru"}
                  </strong>
                </p>
                {store?.slug &&
                  store?.status === "aktif" &&
                  import.meta.env.VITE_STOREFRONT_URL && (
                    <div className="pt-2">
                      <a
                        href={`${String(import.meta.env.VITE_STOREFRONT_URL).replace(/\/+$/, "")}/toko/${encodeURIComponent(store.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="brk-btn brk-btn-secondary w-full text-xs"
                      >
                        <span>Lihat halaman toko di Storefront</span>
                      </a>
                    </div>
                  )}
              </div>
              </div>
            </div>
          </ConsolePanel>

          {/* Store Logo & Cover Photo Upload */}
          <ConsolePanel
            icon={Camera}
            title="Foto Toko (Logo dan Sampul)"
            description="Tambahkan atau perbarui logo serta foto sampul etalase toko Anda di Storefront."
          >
            {!store?.uuid ? (
              <InfoBanner
                tone="info"
                title="Simpan profil toko terlebih dahulu"
                message="Setelah profil toko disimpan, Anda dapat mengunggah logo dan foto sampul toko di sini."
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div
                    className="space-y-2 rounded-xl border p-3"
                    style={{ borderColor: "var(--garis)", backgroundColor: "var(--kertas)" }}
                  >
                    <p className="text-xs font-bold">Logo Toko</p>
                    {store.logo_url ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={store.logo_url}
                          alt={`Logo ${store.nama}`}
                          className="size-14 rounded-lg border object-cover"
                          style={{ borderColor: "var(--garis)" }}
                        />
                        {store.logo_media_id && (
                          <button
                            type="button"
                            className="brk-btn brk-btn-danger min-h-9 px-2.5 text-xs"
                            onClick={async () => {
                              try {
                                await updateConsoleStore({ logo_media_id: null });
                                const logoMedia = store.media?.find(
                                  (m) => Number(m.id) === Number(store.logo_media_id),
                                );
                                if (logoMedia?.uuid) {
                                  await deleteConsoleMedia(logoMedia.uuid).catch(() => undefined);
                                }
                                toast.success("Logo toko dihapus");
                                void queryClient.invalidateQueries({
                                  queryKey: ["barokahiin", "console", "store"],
                                });
                              } catch (err) {
                                toast.error(parseBarokahiinError(err).message);
                              }
                            }}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                        Belum ada logo toko.
                      </p>
                    )}
                    <MediaUploadQueue
                      ownerType="store"
                      ownerUuid={store.uuid}
                      guideLabel="Logo toko (alt: logo)"
                      buttonLabel="Unggah logo"
                      onUploaded={() => {
                        toast.success("Logo toko diperbarui");
                        void queryClient.invalidateQueries({
                          queryKey: ["barokahiin", "console", "store"],
                        });
                      }}
                    />
                  </div>

                  <div
                    className="space-y-2 rounded-xl border p-3"
                    style={{ borderColor: "var(--garis)", backgroundColor: "var(--kertas)" }}
                  >
                    <p className="text-xs font-bold">Foto Sampul Toko</p>
                    {store.cover_url ? (
                      <div className="space-y-2">
                        <img
                          src={store.cover_url}
                          alt={`Sampul ${store.nama}`}
                          className="h-20 w-full rounded-lg border object-cover"
                          style={{ borderColor: "var(--garis)" }}
                        />
                        {store.cover_media_id && (
                          <button
                            type="button"
                            className="brk-btn brk-btn-danger min-h-9 px-2.5 text-xs"
                            onClick={async () => {
                              try {
                                await updateConsoleStore({ cover_media_id: null });
                                const coverMedia = store.media?.find(
                                  (m) => Number(m.id) === Number(store.cover_media_id),
                                );
                                if (coverMedia?.uuid) {
                                  await deleteConsoleMedia(coverMedia.uuid).catch(() => undefined);
                                }
                                toast.success("Foto sampul dihapus");
                                void queryClient.invalidateQueries({
                                  queryKey: ["barokahiin", "console", "store"],
                                });
                              } catch (err) {
                                toast.error(parseBarokahiinError(err).message);
                              }
                            }}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            <span>Hapus sampul</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                        Belum ada foto sampul.
                      </p>
                    )}
                    <MediaUploadQueue
                      ownerType="store"
                      ownerUuid={store.uuid}
                      guideLabel="Sampul etalase toko"
                      buttonLabel="Unggah sampul"
                      onUploaded={() => {
                        toast.success("Foto sampul toko diperbarui");
                        void queryClient.invalidateQueries({
                          queryKey: ["barokahiin", "console", "store"],
                        });
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </ConsolePanel>

          {/* Store Score Breakdown */}
          <ConsolePanel
            icon={Award}
            title="Skor Toko dan Level"
            description="Komponen kinerja internal koordinator."
          >
            {scoreQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : !store || scoreQuery.data === null ? (
              <div
                className="rounded-xl border p-3.5 text-xs"
                style={{
                  backgroundColor: "var(--kertas)",
                  borderColor: "var(--garis)",
                  color: "var(--muted-brk)",
                }}
              >
                <p className="font-semibold" style={{ color: "var(--tinta)" }}>
                  Toko belum dibuat
                </p>
                <p className="mt-1">
                  Simpan profil toko terlebih dahulu. Skor Toko akan mulai dihitung otomatis setelah toko aktif dan menyelesaikan minimal 10 pesanan.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="brk-display brk-num text-2xl font-bold">
                    {hasValidScore
                      ? `${numericScoreCandidate} / 100`
                      : "Belum cukup data"}
                  </span>
                  <LevelBadge level={resolvedLevel} />
                </div>

                {scoreComponents && Object.keys(scoreComponents).length > 0 ? (
                  <dl className="space-y-2 text-sm">
                    {Object.entries(scoreComponents).map(([key, rawVal]) => {
                      const val = Number.isFinite(Number(rawVal))
                        ? Number(rawVal)
                        : 0;
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between capitalize">
                            <dt style={{ color: "var(--muted-brk)" }}>{key}</dt>
                            <dd className="brk-num font-semibold">{val}</dd>
                          </div>
                          <div
                            className="h-2 w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: "var(--indigo-muda)" }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, val))}%`,
                                backgroundColor: "var(--indigo-btn)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                    Skor dihitung otomatis setelah minimal 10 pesanan selesai dalam 90 hari terakhir.
                  </p>
                )}
              </div>
            )}
          </ConsolePanel>
        </div>
      </div>
      </div>

      {/* Store Address Verification Modal (3-step wizard) */}
      {addressModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="brk-addr-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4"
          onClick={() => setAddressModalOpen(false)}
        >
          <div
            className="brk-float brk-safe-bottom max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-4xl border p-5 sm:p-6"
            style={{
              backgroundColor: "var(--putih)",
              borderColor: "var(--garis)",
              color: "var(--tinta)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-start justify-between gap-3 border-b pb-3"
              style={{ borderColor: "var(--garis)" }}
            >
              <div>
                <h2 id="brk-addr-modal-title" className="text-lg font-bold">
                  Ajukan Alamat Toko Terverifikasi (Titik Ambil)
                </h2>
                <p className="mt-0.5 text-xs" style={{ color: "var(--muted-brk)" }}>
                  Perubahan alamat ditolak bila ada pesanan aktif (409 ACTIVE_ORDERS_EXIST).
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Tutup modal alamat"
                className="size-10 shrink-0 rounded-lg"
                onClick={() => setAddressModalOpen(false)}
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </div>

            {addressError && (
              <div className="mt-4">
                <ErrorBanner message={addressError} />
              </div>
            )}

            <form className="mt-4 space-y-4" onSubmit={handleSubmitAddress}>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { step: 1 as const, label: "1. Alamat" },
                  { step: 2 as const, label: "2. Pin & tempat" },
                  { step: 3 as const, label: "3. Foto & bukti" },
                ].map((s) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setAddrStep(s.step)}
                    className="brk-btn min-h-10 px-2 text-xs sm:text-sm"
                    style={{
                      backgroundColor:
                        addrStep === s.step
                          ? "var(--indigo-btn)"
                          : "var(--kertas)",
                      color: addrStep === s.step ? "#ffffff" : "var(--tinta)",
                      borderColor:
                        addrStep === s.step
                          ? "var(--indigo-btn)"
                          : "var(--garis)",
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {addrStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FieldWrapper
                      id="addr-jalan"
                      label="Nama jalan, nomor, blok/lantai"
                      required
                    >
                      <input
                        id="addr-jalan"
                        className="brk-input"
                        maxLength={255}
                        value={jalanNomor}
                        onChange={(e) => setJalanNomor(e.target.value)}
                        placeholder="Contoh: Jl. Cihampelas No. 12"
                        required
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="addr-rtrw"
                      label="RT/RW"
                      required
                      helper="Tulis 'Tidak ada' jika tidak memiliki RT/RW."
                    >
                      <input
                        id="addr-rtrw"
                        className="brk-input"
                        maxLength={40}
                        value={rtRw}
                        onChange={(e) => setRtRw(e.target.value)}
                        placeholder="RT 03/RW 05"
                        required
                      />
                    </FieldWrapper>
                  </div>

                  <FieldWrapper
                    label="Wilayah administratif (wajib sampai Kelurahan / Desa)"
                    required
                    helper="Pastikan berada dalam wilayah penugasan koordinator."
                  >
                    <WilayahCascader
                      value={wilayah}
                      onChange={setWilayah}
                      maxLevel="village"
                    />
                  </FieldWrapper>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FieldWrapper
                      id="addr-pos"
                      label="Kode pos"
                      required
                      helper="Harus tepat 5 digit angka."
                    >
                      <input
                        id="addr-pos"
                        className="brk-input brk-num"
                        inputMode="numeric"
                        minLength={5}
                        maxLength={5}
                        value={kodePos}
                        onChange={(e) => setKodePos(e.target.value)}
                        placeholder="40131"
                        required
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="addr-kontak"
                      label="Nomor kontak toko aktif"
                      required
                    >
                      <input
                        id="addr-kontak"
                        className="brk-input brk-num"
                        inputMode="tel"
                        maxLength={50}
                        value={kontakToko}
                        onChange={(e) => setKontakToko(e.target.value)}
                        placeholder="0812 3456 7890"
                        required
                      />
                    </FieldWrapper>
                  </div>

                  <FieldWrapper
                    id="addr-patokan"
                    label="Patokan (penanda dekat)"
                    required
                    helper="Minimal 5 karakter agar mudah ditemukan saat penjemputan atau ambil di tempat."
                  >
                    <input
                      id="addr-patokan"
                      className="brk-input"
                      minLength={5}
                      maxLength={255}
                      value={patokan}
                      onChange={(e) => setPatokan(e.target.value)}
                      placeholder="Dekat Masjid Al-Hidayah, gerbang biru"
                      required
                    />
                  </FieldWrapper>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      className="brk-btn brk-btn-primary"
                      onClick={() => setAddrStep(2)}
                    >
                      Lanjut ke pin peta
                    </button>
                  </div>
                </div>
              )}

              {addrStep === 2 && (
                <div className="space-y-4">
                  <div
                    className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                    style={{
                      backgroundColor: "var(--kertas)",
                      borderColor: "var(--garis)",
                    }}
                  >
                    <div>
                      <p className="text-sm font-bold">Titik koordinat lokasi</p>
                      <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                        Ambil dari GPS perangkat agar cocok dengan patokan (V3).
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="brk-btn brk-btn-secondary"
                        disabled={locatingGps}
                        onClick={() => {
                          if (!navigator.geolocation) {
                            toast.error("Browser tidak mendukung GPS.");
                            return;
                          }
                          setLocatingGps(true);
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setLat(pos.coords.latitude.toFixed(6));
                              setLng(pos.coords.longitude.toFixed(6));
                              setLocatingGps(false);
                              toast.success("Koordinat GPS berhasil diambil");
                            },
                            () => {
                              setLocatingGps(false);
                              toast.error("Gagal mengambil GPS.");
                            },
                          );
                        }}
                      >
                        <Crosshair className="size-4" aria-hidden="true" />
                        <span>{locatingGps ? "Mencari..." : "Gunakan GPS"}</span>
                      </button>
                      {lat && lng && (
                        <a
                          href={`https://www.google.com/maps?q=${lat},${lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="brk-btn brk-btn-ghost"
                        >
                          <ExternalLink className="size-4" aria-hidden="true" />
                          <span>Cek di Maps</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FieldWrapper id="addr-lat" label="Latitude" required>
                      <input
                        id="addr-lat"
                        className="brk-input brk-num"
                        value={lat}
                        onChange={(e) => setLat(e.target.value)}
                        required
                      />
                    </FieldWrapper>

                    <FieldWrapper id="addr-lng" label="Longitude" required>
                      <input
                        id="addr-lng"
                        className="brk-input brk-num"
                        value={lng}
                        onChange={(e) => setLng(e.target.value)}
                        required
                      />
                    </FieldWrapper>
                  </div>

                  <StoreMapPreview
                    lat={lat}
                    lng={lng}
                    label={nama || "Pin Peta Toko"}
                    height={190}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FieldWrapper id="addr-jenis" label="Jenis tempat" required>
                      <ConsoleSelect
                        id="addr-jenis"
                        value={jenisTempat}
                        onChange={(v) =>
                          setJenisTempat(v as "rumah" | "ruko" | "gudang")
                        }
                        options={[
                          { value: "rumah", label: "Rumah" },
                          { value: "ruko", label: "Ruko" },
                          { value: "gudang", label: "Gudang" },
                        ]}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="addr-penguasaan"
                      label="Status penguasaan tempat"
                      required
                    >
                      <ConsoleSelect
                        id="addr-penguasaan"
                        value={statusPenguasaan}
                        onChange={(v) =>
                          setStatusPenguasaan(v as "milik" | "sewa" | "pinjam")
                        }
                        options={[
                          { value: "milik", label: "Milik sendiri" },
                          { value: "sewa", label: "Sewa" },
                          {
                            value: "pinjam",
                            label: "Pinjam (dengan izin pemilik)",
                          },
                        ]}
                      />
                    </FieldWrapper>
                  </div>

                  <div className="flex justify-between gap-2">
                    <button
                      type="button"
                      className="brk-btn brk-btn-secondary"
                      onClick={() => setAddrStep(1)}
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      className="brk-btn brk-btn-primary"
                      onClick={() => setAddrStep(3)}
                    >
                      Lanjut ke foto & bukti
                    </button>
                  </div>
                </div>
              )}

              {addrStep === 3 && (
                <div className="space-y-4">
                  <FieldWrapper
                    id="addr-bukti"
                    label="Referensi bukti alamat (V5)"
                    required
                    helper="Nomor/tautan surat domisili, tagihan listrik/air, bukti sewa, atau izin pemilik/RT."
                  >
                    <input
                      id="addr-bukti"
                      className="brk-input"
                      maxLength={255}
                      value={buktiRef}
                      onChange={(e) => setBuktiRef(e.target.value)}
                      placeholder="Contoh: Tagihan PLN November 2026 / Surat Domisili RT 03"
                      required
                    />
                  </FieldWrapper>

                  <div
                    className="rounded-xl border p-4"
                    style={{
                      backgroundColor: "var(--kertas)",
                      borderColor: "var(--garis)",
                    }}
                  >
                    <p className="mb-2 text-sm font-bold">
                      Foto tampak depan (min. 2 sudut) & ruang penyimpanan (V4)
                    </p>
                    <MediaUploadQueue
                      ownerType={resolvedAddressUuid ? "store_address" : "store"}
                      ownerUuid={resolvedAddressUuid || resolvedStoreUuid}
                      fallbackOwner={
                        resolvedAddressUuid && resolvedStoreUuid
                          ? { ownerType: "store", ownerUuid: resolvedStoreUuid }
                          : null
                      }
                      guideLabel="Ambil foto tampak depan dari 2 sudut berbeda dan ruang penyimpanan yang bersih."
                      buttonLabel="Ambil foto lokasi"
                      onUploaded={(media) =>
                        setUploadedPhotos((prev) => [...prev, media])
                      }
                      onRemoved={(removed) =>
                        setUploadedPhotos((prev) =>
                          prev.filter((m) => m.uuid !== removed.uuid),
                        )
                      }
                    />
                    {uploadedPhotos.length > 0 && (
                      <p
                        className="brk-num mt-2 text-xs font-semibold"
                        style={{ color: "var(--daun)" }}
                      >
                        {uploadedPhotos.length} foto lokasi siap dilampirkan.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap justify-between gap-2">
                    <button
                      type="button"
                      className="brk-btn brk-btn-secondary"
                      onClick={() => setAddrStep(2)}
                    >
                      Kembali
                    </button>
                    <button
                      type="submit"
                      className="brk-btn brk-btn-primary"
                      disabled={submitAddressMut.isPending}
                    >
                      {submitAddressMut.isPending
                        ? "Mengajukan..."
                        : "Ajukan verifikasi alamat"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pauseOpen}
        title="Jeda toko sementara (cuti)"
        description="Selama toko dijeda, barang tidak tampil di katalog dan pembeli tidak dapat membuat pesanan baru."
        consequences="Pesanan yang sudah dibayar sebelum jeda tetap wajib diselesaikan sesuai SLA 48 jam. Maksimal jeda adalah 30 hari per kali."
        confirmLabel="Jeda toko sekarang"
        loading={pauseMut.isPending}
        onCancel={() => setPauseOpen(false)}
        onConfirm={() => pauseMut.mutate()}
      >
        <FieldWrapper
          id="pause-days"
          label="Lama jeda (hari)"
          required
          helper="Isi antara 1 sampai 30 hari."
        >
          <input
            id="pause-days"
            type="number"
            min={1}
            max={30}
            className="brk-input brk-num"
            value={pauseDays}
            onChange={(e) => setPauseDays(e.target.value)}
          />
        </FieldWrapper>
      </ConfirmDialog>
    </div>
  );
}
