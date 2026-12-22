import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  History,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getAdminCoordinatorDetail,
  getAdminCoordinators,
  getAdminStores,
  getWilayahProvinces,
  getWilayahRegencies,
  moderateAdminStore,
  parseBarokahiinError,
  recordStoreAddressCheck,
  rejectStoreAddress,
  sanctionAdminCoordinator,
  updateAdminCoordinator,
  verifyAdminCoordinator,
  verifyStoreAddress,
  type AddressCheckCode,
  type CoordinatorStore,
  type CoordinatorSummary,
  type StoreAddress,
} from "@/services/barokahiin";
import {
  ConfirmDialog,
  ConsolePanel,
  ConsoleSelect,
  EmptyState,
  ErrorBanner,
  FieldWrapper,
  LevelBadge,
  LoadingSkeleton,
  StatusBadge,
} from "../components/ui/ConsoleUi";
import {
  ADDRESS_CHECKS_SPEC,
  formatDateId,
  maskSensitive,
  unwrapList,
} from "../components/ui/utils";
import { StoreMapPreview } from "../components/ui/StoreMapPreview";
import { openPreviewModal } from "@/utils/previewUtils";

type QueueFilter =
  | "all"
  | "needs_action"
  | "pending_coord"
  | "pending_addr"
  | "ready";

type StepperStep = 1 | 2 | 3;

interface UnifiedEntry {
  key: string;
  coordinator: CoordinatorSummary | null;
  store: CoordinatorStore | null;
  displayName: string;
  username: string | null;
  email: string | null;
  storeName: string | null;
  wilayahLabel: string;
  canVerifyCoord: boolean;
  isCoordVerified: boolean;
  targetAddress: StoreAddress | null;
  isAddressPending: boolean;
  isAddressVerified: boolean;
  itemsCount: number | null;
  sanctionsCount: number;
}

function pickFirstString(
  obj: Record<string, unknown> | null | undefined,
  keys: string[],
): string {
  if (!obj) return "";
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim() !== "") {
      return val.trim();
    }
  }
  return "";
}

function formatSnapshotValue(val: unknown): string {
  if (val === null || val === undefined) return "-";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) {
    return val.map((item) => formatSnapshotValue(item)).join(", ") || "-";
  }
  if (typeof val === "object") {
    const entries = Object.entries(val as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${k}: ${formatSnapshotValue(v)}`);
    return entries.length > 0 ? entries.join(" | ") : "-";
  }
  return String(val);
}

function resolveTargetAddress(
  store: CoordinatorStore | null,
  coord: CoordinatorSummary | null,
): StoreAddress | null {
  const fromStore =
    store?.pending_address ||
    store?.latest_address ||
    store?.active_address ||
    store?.addresses?.[0] ||
    null;

  const fallbackAddr = coord?.store_detail?.alamat_terakhir ?? null;

  if (fromStore && fallbackAddr) {
    const sameAddress =
      !fromStore.uuid ||
      !fallbackAddr.uuid ||
      fromStore.uuid === fallbackAddr.uuid;
    if (sameAddress) {
      const fbAny = fallbackAddr as unknown as Record<string, unknown>;
      return {
        ...fromStore,
        jalan_nomor: fromStore.jalan_nomor || fallbackAddr.jalan_nomor || "",
        rt_rw: fromStore.rt_rw || fallbackAddr.rt_rw || "",
        kode_pos: fromStore.kode_pos || fallbackAddr.kode_pos || "",
        patokan: fromStore.patokan || fallbackAddr.patokan || "",
        area_publik: fromStore.area_publik || fallbackAddr.area_publik || null,
        kontak_toko: fromStore.kontak_toko || fallbackAddr.kontak_toko || null,
        bukti_ref:
          fromStore.bukti_ref ||
          fallbackAddr.bukti_ref ||
          pickFirstString(fbAny, [
            "bukti_alamat_ref",
            "bukti_alamat",
            "bukti_domisili",
            "bukti_dokumen",
            "proof_ref",
            "bukti_url",
          ]) ||
          null,
        jenis_tempat:
          fromStore.jenis_tempat ||
          (fallbackAddr.jenis_tempat as "rumah" | "ruko" | "gudang") ||
          "rumah",
        status_penguasaan:
          fromStore.status_penguasaan ||
          (fallbackAddr.status_penguasaan as "milik" | "sewa" | "pinjam") ||
          "milik",
        region: fromStore.region || fallbackAddr.region || null,
      };
    }
  }

  if (fromStore) return fromStore;
  if (!fallbackAddr) return null;

  const fbAny = fallbackAddr as unknown as Record<string, unknown>;
  return {
    uuid: fallbackAddr.uuid,
    status: fallbackAddr.status,
    is_active: fallbackAddr.is_active,
    area_publik: fallbackAddr.area_publik,
    jalan_nomor: fallbackAddr.jalan_nomor ?? "",
    rt_rw: fallbackAddr.rt_rw ?? "",
    region_id: fallbackAddr.region?.id ?? "",
    region: fallbackAddr.region ?? null,
    kode_pos: fallbackAddr.kode_pos ?? "",
    patokan: fallbackAddr.patokan ?? "",
    lat:
      fallbackAddr.lat != null && Number.isFinite(Number(fallbackAddr.lat))
        ? Number(fallbackAddr.lat)
        : null,
    lng:
      fallbackAddr.lng != null && Number.isFinite(Number(fallbackAddr.lng))
        ? Number(fallbackAddr.lng)
        : null,
    wilayah_code: fallbackAddr.wilayah_code ?? null,
    regency_code: fallbackAddr.regency_code ?? null,
    foto_media_ids: fallbackAddr.foto_media_ids ?? [],
    jenis_tempat:
      (fallbackAddr.jenis_tempat as "rumah" | "ruko" | "gudang") ?? "rumah",
    status_penguasaan:
      (fallbackAddr.status_penguasaan as "milik" | "sewa" | "pinjam") ?? "milik",
    kontak_toko: fallbackAddr.kontak_toko ?? null,
    bukti_ref:
      pickFirstString(fbAny, [
        "bukti_ref",
        "bukti_alamat_ref",
        "bukti_alamat",
        "bukti_domisili",
        "bukti_dokumen",
        "proof_ref",
        "bukti_url",
      ]) || null,
  };
}

export default function AdminCoordinatorsStores({
  initialFilter = "all",
}: {
  initialFilter?: QueueFilter;
} = {}) {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QueueFilter>(initialFilter);

  // Stepper modal state
  const [modalKey, setModalKey] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<StepperStep>(1);
  const [expandedMapKeys, setExpandedMapKeys] = useState<Record<string, boolean>>({});

  // Step 1: Coordinator verify/edit form state (inline inside Step 1)
  const [verifyStatus, setVerifyStatus] = useState("aktif");
  const [verifyLevel, setVerifyLevel] = useState<1 | 2 | 3>(1);
  const [verifyProvCode, setVerifyProvCode] = useState("32");
  const [verifyRegencies, setVerifyRegencies] = useState<
    Array<{ code: string; name: string }>
  >([]);
  const [verifyAlasan, setVerifyAlasan] = useState("");

  // Step 2: Address V1-V8 check notes & inline reject form
  const [checkNotes, setCheckNotes] = useState<Record<string, string>>({});
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectStatus, setRejectStatus] = useState<
    "perlu_perbaikan" | "ditolak"
  >("perlu_perbaikan");
  const [rejectReason, setRejectReason] = useState("");

  // Store moderation modal
  const [modStore, setModStore] = useState<CoordinatorStore | null>(null);
  const [modStatus, setModStatus] = useState<
    "aktif" | "dibatasi" | "ditangguhkan" | "ditutup"
  >("aktif");
  const [modNote, setModNote] = useState("");

  // Coordinator sanction modal
  const [sanctionTarget, setSanctionTarget] =
    useState<CoordinatorSummary | null>(null);
  const [sanctionTier, setSanctionTier] = useState<
    "ringan" | "sedang" | "berat"
  >("ringan");
  const [sanctionJenis, setSanctionJenis] = useState("");
  const [sanctionAlasan, setSanctionAlasan] = useState("");
  const [sanctionSelesai, setSanctionSelesai] = useState("");

  const coordsQuery = useQuery({
    queryKey: ["barokahiin", "admin", "coordinators", "unified"],
    queryFn: () => getAdminCoordinators({ per_page: 100 }),
  });

  const storesQuery = useQuery({
    queryKey: ["barokahiin", "admin", "stores", "unified"],
    queryFn: () => getAdminStores({ per_page: 100 }),
  });

  const provincesQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "provinces"],
    queryFn: getWilayahProvinces,
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(modalKey),
  });

  const regenciesQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "regencies", verifyProvCode],
    queryFn: () => getWilayahRegencies(verifyProvCode),
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(modalKey && verifyProvCode),
  });

  // Merge Coordinators + Stores into a single unified list
  const unifiedEntries = useMemo<UnifiedEntry[]>(() => {
    const coords = unwrapList(coordsQuery.data).items;
    const stores = unwrapList(storesQuery.data).items;

    const matchedStoreUuids = new Set<string>();
    const entries: UnifiedEntry[] = [];

    for (const c of coords) {
      const matchedStore =
        stores.find(
          (s) =>
            (c.store_detail?.uuid && s.uuid === c.store_detail.uuid) ||
            (c.store?.uuid && s.uuid === c.store.uuid) ||
            s.coordinator?.uuid === c.uuid,
        ) ?? null;

      if (matchedStore) matchedStoreUuids.add(matchedStore.uuid);

      const targetAddress = resolveTargetAddress(matchedStore, c);
      const isCoordVerified =
        typeof c.is_verified === "boolean"
          ? c.is_verified
          : c.status === "aktif" || c.status === "diverifikasi";
      const canVerifyCoord =
        typeof c.can_verify === "boolean" ? c.can_verify : !isCoordVerified;

      const addrStatus =
        targetAddress?.status || c.store_detail?.alamat_status || null;
      const isAddressVerified = Boolean(
        matchedStore?.address_verified ||
          matchedStore?.active_address?.status === "terverifikasi" ||
          addrStatus === "terverifikasi",
      );
      const isAddressPending = Boolean(
        targetAddress &&
          (addrStatus === "diajukan" || addrStatus === "dalam_verifikasi"),
      );

      const displayName =
        c.nama ||
        c.user?.nama_lengkap ||
        c.user?.name ||
        matchedStore?.koordinator_nama ||
        c.username ||
        c.email ||
        c.uuid;

      const wilayahLabel =
        c.wilayah_label ||
        matchedStore?.wilayah_label ||
        matchedStore?.region_name ||
        c.store_detail?.area_publik ||
        (c.regions?.length ? c.regions.map((r) => r.nama).join(", ") : "") ||
        "Wilayah belum ditetapkan";

      entries.push({
        key: `coord:${c.uuid}`,
        coordinator: c,
        store: matchedStore,
        displayName,
        username: c.username || matchedStore?.koordinator_username || null,
        email: c.email || matchedStore?.koordinator_email || null,
        storeName: matchedStore?.nama || c.store_detail?.nama || null,
        wilayahLabel,
        canVerifyCoord,
        isCoordVerified,
        targetAddress,
        isAddressPending,
        isAddressVerified,
        itemsCount:
          typeof matchedStore?.items_count === "number"
            ? matchedStore.items_count
            : typeof c.store_detail?.items_count === "number"
              ? c.store_detail.items_count
              : null,
        sanctionsCount: c.sanctions_count ?? c.sanctions?.length ?? 0,
      });
    }

    for (const s of stores) {
      if (matchedStoreUuids.has(s.uuid)) continue;
      const targetAddress = resolveTargetAddress(s, null);
      const addrStatus = targetAddress?.status || null;
      const isAddressVerified = Boolean(
        s.address_verified ||
          s.active_address?.status === "terverifikasi" ||
          addrStatus === "terverifikasi",
      );
      const isAddressPending = Boolean(
        targetAddress &&
          (addrStatus === "diajukan" || addrStatus === "dalam_verifikasi"),
      );

      entries.push({
        key: `store:${s.uuid}`,
        coordinator: null,
        store: s,
        displayName:
          s.koordinator_nama ||
          s.coordinator?.nama ||
          s.coordinator?.user?.nama_lengkap ||
          "Koordinator",
        username: s.koordinator_username || null,
        email: s.koordinator_email || null,
        storeName: s.nama,
        wilayahLabel:
          s.wilayah_label || s.region_name || "Wilayah belum ditetapkan",
        canVerifyCoord: false,
        isCoordVerified: true,
        targetAddress,
        isAddressPending,
        isAddressVerified,
        itemsCount: typeof s.items_count === "number" ? s.items_count : null,
        sanctionsCount: 0,
      });
    }

    return entries;
  }, [coordsQuery.data, storesQuery.data]);

  const counts = useMemo(() => {
    let needsAction = 0;
    let pendingCoord = 0;
    let pendingAddr = 0;
    let ready = 0;

    for (const e of unifiedEntries) {
      if (e.canVerifyCoord) pendingCoord += 1;
      if (e.isAddressPending) pendingAddr += 1;
      if (e.canVerifyCoord || e.isAddressPending) needsAction += 1;
      if (e.isCoordVerified && e.isAddressVerified) ready += 1;
    }
    return {
      all: unifiedEntries.length,
      needsAction,
      pendingCoord,
      pendingAddr,
      ready,
    };
  }, [unifiedEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedEntries.filter((e) => {
      if (filter === "needs_action" && !e.canVerifyCoord && !e.isAddressPending)
        return false;
      if (filter === "pending_coord" && !e.canVerifyCoord) return false;
      if (filter === "pending_addr" && !e.isAddressPending) return false;
      if (filter === "ready" && !(e.isCoordVerified && e.isAddressVerified))
        return false;

      if (!q) return true;
      const haystack = [
        e.displayName,
        e.username,
        e.email,
        e.storeName,
        e.wilayahLabel,
        e.coordinator?.uuid,
        e.store?.uuid,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [unifiedEntries, filter, search]);

  const modalEntry = useMemo(
    () =>
      modalKey ? (unifiedEntries.find((e) => e.key === modalKey) ?? null) : null,
    [modalKey, unifiedEntries],
  );

  const activeCoord = modalEntry?.coordinator ?? null;
  const activeStore = modalEntry?.store ?? null;
  const targetAddr = modalEntry?.targetAddress ?? null;

  const coordDetailQuery = useQuery({
    queryKey: ["barokahiin", "admin", "coordinator-detail", activeCoord?.uuid],
    queryFn: () => getAdminCoordinatorDetail(activeCoord!.uuid),
    enabled: Boolean(modalKey && activeCoord?.uuid && activeStep === 3),
  });

  useEffect(() => {
    if (!modalKey || modStore || sanctionTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalKey, modStore, sanctionTarget]);

  const openStepperModal = (entry: UnifiedEntry, initialStep?: StepperStep) => {
    const c = entry.coordinator;
    setModalKey(entry.key);
    setCheckNotes({});
    setRejectOpen(false);
    setRejectReason("");

    if (c) {
      setVerifyStatus(entry.canVerifyCoord ? "aktif" : c.status || "aktif");
      setVerifyLevel(c.level || 1);
      setVerifyAlasan("");
      const seen = new Set<string>();
      const existing: Array<{ code: string; name: string }> = [];
      for (const r of c.regions ?? []) {
        const rAny = r as unknown as Record<string, unknown>;
        const rawCode = String(
          rAny.wilayah_code ??
            rAny.regency_code ??
            rAny.kode_wilayah ??
            rAny.code ??
            rAny.kode ??
            "",
        ).trim();
        if (!rawCode || !rawCode.includes(".")) continue;
        const parts = rawCode.split(".");
        const regencyCode = `${parts[0]}.${parts[1]}`;
        if (seen.has(regencyCode)) continue;
        seen.add(regencyCode);
        existing.push({
          code: regencyCode,
          name: String(r.nama ?? rAny.name ?? regencyCode),
        });
      }
      if (existing.length === 0 && entry.targetAddress) {
        const addrCode = String(
          entry.targetAddress.regency_code ||
            entry.targetAddress.wilayah_code ||
            entry.targetAddress.region?.kode_resmi ||
            "",
        ).trim();
        if (addrCode.includes(".")) {
          const p = addrCode.split(".");
          const regCode = `${p[0]}.${p[1]}`;
          existing.push({
            code: regCode,
            name: entry.targetAddress.region?.nama || regCode,
          });
        }
      }
      setVerifyRegencies(existing);
      setVerifyProvCode(existing[0]?.code.split(".")[0] || "32");
    }

    if (initialStep) {
      setActiveStep(initialStep);
    } else if (entry.canVerifyCoord && entry.coordinator) {
      setActiveStep(1);
    } else if (entry.isAddressPending || !entry.coordinator) {
      setActiveStep(2);
    } else {
      setActiveStep(1);
    }
  };

  // Mutations
  const verifyCoordMut = useMutation({
    mutationFn: (goNext: boolean) => {
      if (!activeCoord) throw new Error("Koordinator tidak ditemukan");
      const regencyCodes = verifyRegencies.map((r) => r.code);
      const isEdit = !modalEntry?.canVerifyCoord;
      const payload = {
        status: verifyStatus,
        level: verifyLevel,
        ...(regencyCodes.length > 0 ? { regency_codes: regencyCodes } : {}),
        alasan: verifyAlasan.trim() || undefined,
      };
      return (
        isEdit
          ? updateAdminCoordinator(activeCoord.uuid, payload)
          : verifyAdminCoordinator(activeCoord.uuid, payload)
      ).then(() => ({ isEdit, goNext }));
    },
    onSuccess: ({ isEdit, goNext }) => {
      setVerifyAlasan("");
      toast.success(
        isEdit
          ? "Perubahan wilayah, level, dan status koordinator disimpan"
          : "Verifikasi awal koordinator berhasil disimpan",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
      if (goNext) {
        setActiveStep(2);
      }
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const checkMut = useMutation({
    mutationFn: ({
      addressUuid,
      kode,
      lulus,
      catatan,
    }: {
      addressUuid: string;
      kode: AddressCheckCode;
      lulus: boolean;
      catatan?: string;
    }) => recordStoreAddressCheck(addressUuid, { kode, lulus, catatan }),
    onSuccess: () => {
      toast.success("Hasil pemeriksaan alamat tersimpan");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const verifyAddrMut = useMutation({
    mutationFn: (addressUuid: string) => verifyStoreAddress(addressUuid),
    onSuccess: () => {
      toast.success("Alamat toko terverifikasi dan diaktifkan secara atomik");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const rejectAddrMut = useMutation({
    mutationFn: (addressUuid: string) =>
      rejectStoreAddress(addressUuid, {
        status: rejectStatus,
        alasan: rejectReason.trim(),
      }),
    onSuccess: () => {
      setRejectOpen(false);
      setRejectReason("");
      toast.success("Status pengajuan alamat diperbarui");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const moderateMut = useMutation({
    mutationFn: () =>
      moderateAdminStore(modStore!.uuid, {
        status: modStatus,
        note: modNote.trim() || undefined,
      }),
    onSuccess: () => {
      setModStore(null);
      setModNote("");
      toast.success("Status moderasi toko diperbarui");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const sanctionMut = useMutation({
    mutationFn: () =>
      sanctionAdminCoordinator(sanctionTarget!.uuid, {
        tingkat: sanctionTier,
        jenis: sanctionJenis.trim(),
        alasan: sanctionAlasan.trim(),
        selesai: sanctionSelesai || null,
      }),
    onSuccess: () => {
      setSanctionTarget(null);
      setSanctionJenis("");
      setSanctionAlasan("");
      toast.success(
        sanctionTier === "berat"
          ? "Sanksi berat dicatat: koordinator dan toko otomatis ditangguhkan"
          : "Sanksi koordinator berhasil dicatat",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  // Derived address details for active modal entry
  const addrSources = [
    targetAddr,
    activeCoord?.store_detail?.alamat_terakhir,
    activeStore?.pending_address,
    activeStore?.latest_address,
    activeStore?.active_address,
    ...(activeStore?.addresses ?? []),
  ].filter(Boolean) as unknown as Array<Record<string, unknown>>;

  const resolvedJalanNomor =
    addrSources
      .map((src) =>
        pickFirstString(src, [
          "jalan_nomor",
          "jalan",
          "alamat",
          "alamat_lengkap",
          "street",
        ]),
      )
      .find(Boolean) || "";

  const resolvedBuktiAlamat =
    addrSources
      .map((src) =>
        pickFirstString(src, [
          "bukti_ref",
          "bukti_alamat_ref",
          "bukti_alamat",
          "bukti_domisili",
          "bukti_dokumen",
          "proof_ref",
          "bukti_url",
        ]),
      )
      .find(Boolean) || "";

  const resolvedKontakToko =
    addrSources
      .map((src) =>
        pickFirstString(src, [
          "kontak_toko",
          "kontak_toko_plain",
          "kontak_toko_decrypted",
          "kontak",
          "no_hp",
          "phone",
          "telepon",
        ]),
      )
      .find(Boolean) ||
    pickFirstString(activeCoord as unknown as Record<string, unknown>, [
      "kontak",
      "no_hp",
      "phone",
    ]) ||
    pickFirstString(
      activeStore?.coordinator?.user as unknown as Record<string, unknown>,
      ["no_hp", "phone", "kontak"],
    ) ||
    "";

  const resolvedAreaPublik =
    targetAddr?.area_publik ||
    targetAddr?.region?.nama ||
    targetAddr?.region_name ||
    modalEntry?.wilayahLabel ||
    "";

  const addrPhotoUrls: Array<{ key: string; url: string; alt: string }> = [
    ...(targetAddr?.media ?? []).map((m, idx) => ({
      key: m.uuid || `media-${idx}`,
      url: m.url,
      alt: m.alt || `Foto lokasi toko ${idx + 1}`,
    })),
    ...(Array.isArray(targetAddr?.foto_urls)
      ? targetAddr.foto_urls.map((url, idx) => ({
          key: `foto-url-${idx}`,
          url,
          alt: `Foto lokasi toko ${idx + 1}`,
        }))
      : []),
  ];

  const coordLevel = activeCoord?.level ?? activeStore?.coordinator?.level ?? 1;
  const requiredAddressCodes =
    coordLevel === 1
      ? ["V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8"]
      : ["V1", "V2", "V3", "V4", "V5", "V6", "V7"];
  const passedAddressChecksCount = requiredAddressCodes.filter((code) =>
    targetAddr?.checks?.some((c) => c.kode === code && c.lulus),
  ).length;
  const allRequiredAddressChecksPassed =
    passedAddressChecksCount === requiredAddressCodes.length;

  const isLoading = coordsQuery.isLoading || storesQuery.isLoading;
  const loadError = coordsQuery.error || storesQuery.error;

  const filterChips: Array<{ id: QueueFilter; label: string; count: number }> = [
    { id: "all", label: "Semua", count: counts.all },
    { id: "needs_action", label: "Perlu tindakan", count: counts.needsAction },
    {
      id: "pending_coord",
      label: "Verifikasi koordinator",
      count: counts.pendingCoord,
    },
    { id: "pending_addr", label: "Antrean alamat V1–V8", count: counts.pendingAddr },
    { id: "ready", label: "Aktif & lengkap", count: counts.ready },
  ];

  const handleSaveStep1 = (goNext: boolean) => {
    const requiresRegion =
      verifyStatus === "aktif" ||
      verifyStatus === "disetujui" ||
      verifyStatus === "diverifikasi";
    if (requiresRegion && verifyRegencies.length === 0) {
      toast.error("Pilih minimal satu Kabupaten/Kota penugasan.");
      return;
    }
    verifyCoordMut.mutate(goNext);
  };

  return (
    <div className="space-y-5">
      <ConsolePanel
        icon={Users}
        title="Koordinator, Wilayah & Verifikasi Alamat Toko"
        description="Klik Kelola & Verifikasi pada salah satu koordinator untuk membuka modal stepper terpadu: Langkah 1 (Koordinator & Wilayah), Langkah 2 (Alamat V1–V8), dan Langkah 3 (Riwayat & Sanksi)."
      >
        {/* Search & Filter Chips */}
        <div className="mb-4 space-y-3">
          <div className="relative sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
              style={{ color: "var(--muted-brk)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari koordinator, toko, atau wilayah"
              className="brk-input pl-9"
              placeholder="Cari nama koordinator, @username, toko, atau wilayah..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {filterChips.map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`brk-btn min-h-9 px-3 py-1.5 text-xs ${
                    active ? "brk-btn-primary" : "brk-btn-secondary"
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className="brk-num rounded-full px-1.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: active
                        ? "rgba(255,255,255,0.2)"
                        : "var(--kertas)",
                      color: active ? "#ffffff" : "var(--muted-brk)",
                    }}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean 2-column Card List */}
        {isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : loadError ? (
          <ErrorBanner
            message={parseBarokahiinError(loadError).message}
            onRetry={() => {
              void coordsQuery.refetch();
              void storesQuery.refetch();
            }}
          />
        ) : filteredEntries.length === 0 ? (
          <EmptyState
            title="Tidak ada koordinator atau toko yang cocok"
            description="Coba ubah filter antrean atau kata kunci pencarian."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredEntries.map((entry) => {
              const needsAction =
                entry.canVerifyCoord || entry.isAddressPending;
              return (
                <article
                  key={entry.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border p-4"
                  style={{
                    backgroundColor: "var(--putih)",
                    borderColor: needsAction ? "var(--indigo)" : "var(--garis)",
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-base font-bold">
                            {entry.displayName}
                          </h3>
                          {entry.username && (
                            <span
                              className="text-xs"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              @{entry.username}
                            </span>
                          )}
                        </div>
                        <p
                          className="mt-0.5 flex items-center gap-1.5 text-xs"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          <Store
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate font-medium">
                            {entry.storeName || "Belum membuat profil toko"}
                          </span>
                          {entry.itemsCount !== null && (
                            <span className="brk-num shrink-0">
                              ({entry.itemsCount} barang)
                            </span>
                          )}
                        </p>
                        <p
                          className="mt-0.5 flex items-center gap-1.5 text-xs"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          <MapPin
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{entry.wilayahLabel}</span>
                        </p>
                      </div>
                      <LevelBadge
                        level={
                          entry.coordinator?.level ??
                          entry.store?.coordinator?.level
                        }
                      />
                    </div>

                    {/* Compact 2-step status summary */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                        style={{
                          backgroundColor: entry.isCoordVerified
                            ? "var(--daun-muda)"
                            : "var(--kunyit-muda)",
                          color: entry.isCoordVerified
                            ? "var(--daun-tua)"
                            : "var(--peringatan-teks)",
                        }}
                      >
                        {entry.isCoordVerified ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : (
                          <Clock className="size-3" aria-hidden="true" />
                        )}
                        <span>
                          1. Koordinator:{" "}
                          {entry.isCoordVerified ? "OK" : "Perlu verifikasi"}
                        </span>
                      </span>

                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                        style={{
                          backgroundColor: entry.isAddressVerified
                            ? "var(--daun-muda)"
                            : entry.isAddressPending
                              ? "var(--kunyit-muda)"
                              : "var(--kertas)",
                          color: entry.isAddressVerified
                            ? "var(--daun-tua)"
                            : entry.isAddressPending
                              ? "var(--peringatan-teks)"
                              : "var(--muted-brk)",
                        }}
                      >
                        {entry.isAddressVerified ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : (
                          <Clock className="size-3" aria-hidden="true" />
                        )}
                        <span>
                          2. Alamat:{" "}
                          {entry.isAddressVerified
                            ? "Terverifikasi"
                            : entry.isAddressPending
                              ? "Antre V1–V8"
                              : entry.targetAddress
                                ? entry.targetAddress.status.replace(/_/g, " ")
                                : "Belum diajukan"}
                        </span>
                      </span>

                      {entry.sanctionsCount > 0 && (
                        <span
                          className="brk-num inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                          style={{
                            backgroundColor: "var(--bahaya-muda)",
                            color: "var(--bahaya)",
                          }}
                        >
                          <ShieldAlert className="size-3" aria-hidden="true" />
                          <span>{entry.sanctionsCount} sanksi</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action bar */}
                  {expandedMapKeys[entry.key] && entry.targetAddress && (
                    <div className="pt-1">
                      <StoreMapPreview
                        lat={entry.targetAddress.lat}
                        lng={entry.targetAddress.lng}
                        label={entry.storeName || entry.displayName}
                        height={180}
                      />
                    </div>
                  )}
                  <div
                    className="flex flex-wrap items-center gap-2 border-t pt-3"
                    style={{ borderColor: "var(--garis)" }}
                  >
                    <button
                      type="button"
                      className={`brk-btn min-h-10 flex-1 text-xs ${
                        needsAction ? "brk-btn-primary" : "brk-btn-secondary"
                      }`}
                      onClick={() => openStepperModal(entry)}
                    >
                      <ClipboardCheck className="size-4" aria-hidden="true" />
                      <span>
                        {needsAction
                          ? "Verifikasi sekarang"
                          : "Kelola & detail"}
                      </span>
                    </button>

                    {entry.targetAddress?.lat !== null &&
                      entry.targetAddress?.lat !== undefined &&
                      entry.targetAddress?.lng !== null &&
                      entry.targetAddress?.lng !== undefined && (
                        <button
                          type="button"
                          className="brk-btn brk-btn-secondary min-h-10 px-3 text-xs"
                          onClick={() =>
                            setExpandedMapKeys((prev) => ({
                              ...prev,
                              [entry.key]: !prev[entry.key],
                            }))
                          }
                          aria-expanded={Boolean(expandedMapKeys[entry.key])}
                        >
                          <MapPin className="size-4" aria-hidden="true" />
                          <span>
                            {expandedMapKeys[entry.key] ? "Tutup peta" : "Peta"}
                          </span>
                        </button>
                      )}

                    {entry.coordinator && (
                      <button
                        type="button"
                        className="brk-btn brk-btn-ghost min-h-10 px-3 text-xs"
                        onClick={() => openStepperModal(entry, 3)}
                        aria-label={`Lihat riwayat ${entry.displayName}`}
                      >
                        <History className="size-4" aria-hidden="true" />
                        <span>Riwayat</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </ConsolePanel>

      {/* UNIFIED 3-STEP VERIFICATION MODAL */}
      {modalEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="brk-stepper-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4"
          onClick={() => setModalKey(null)}
        >
          <div
            className="brk-float brk-safe-bottom flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-4xl border"
            style={{
              backgroundColor: "var(--putih)",
              borderColor: "var(--garis)",
              color: "var(--tinta)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Modal Header + Stepper */}
            <div
              className="shrink-0 space-y-3 border-b px-5 py-4 sm:px-6"
              style={{ borderColor: "var(--garis)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="brk-stepper-modal-title"
                      className="truncate text-lg font-bold"
                    >
                      {modalEntry.displayName}
                    </h2>
                    {modalEntry.username && (
                      <span
                        className="text-xs font-medium"
                        style={{ color: "var(--muted-brk)" }}
                      >
                        @{modalEntry.username}
                      </span>
                    )}
                    {activeCoord && <StatusBadge value={activeCoord.status} />}
                    <LevelBadge level={coordLevel} />
                  </div>
                  <p
                    className="mt-0.5 text-xs"
                    style={{ color: "var(--muted-brk)" }}
                  >
                    {modalEntry.storeName
                      ? `Toko: ${modalEntry.storeName}`
                      : "Belum membuat profil toko"}{" "}
                    | {modalEntry.wilayahLabel}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Tutup modal verifikasi"
                  className="size-10 shrink-0 rounded-lg"
                  onClick={() => setModalKey(null)}
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
              </div>

              {/* 3-Step Interactive Stepper Bar */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    step: 1 as const,
                    title: "1. Koordinator",
                    done: modalEntry.isCoordVerified,
                    disabled: !activeCoord,
                  },
                  {
                    step: 2 as const,
                    title: "2. Alamat V1–V8",
                    done: modalEntry.isAddressVerified,
                    disabled: false,
                  },
                  {
                    step: 3 as const,
                    title: "3. Riwayat & Aksi",
                    done: false,
                    disabled: !activeCoord && !activeStore,
                  },
                ].map((s) => {
                  const isActive = activeStep === s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      disabled={s.disabled}
                      onClick={() => setActiveStep(s.step)}
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                      style={{
                        backgroundColor: isActive
                          ? "var(--indigo-btn)"
                          : s.done
                            ? "var(--daun-muda)"
                            : "var(--kertas)",
                        color: isActive
                          ? "#ffffff"
                          : s.done
                            ? "var(--daun-tua)"
                            : "var(--tinta)",
                        borderColor: isActive
                          ? "var(--indigo-btn)"
                          : s.done
                            ? "var(--daun)"
                            : "var(--garis)",
                      }}
                    >
                      {s.done && !isActive && (
                        <CheckCircle2
                          className="size-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{s.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {/* STEP 1: Coordinator Verification & Wilayah */}
              {activeStep === 1 && activeCoord && (
                <div className="space-y-4">
                  <div
                    className="rounded-xl border p-3.5 text-xs"
                    style={{
                      backgroundColor: "var(--kertas)",
                      borderColor: "var(--garis)",
                      color: "var(--muted-brk)",
                    }}
                  >
                    <p>
                      <strong>Mode: </strong>
                      <span style={{ color: "var(--tinta)" }}>
                        {modalEntry.canVerifyCoord
                          ? "Verifikasi Awal Koordinator (POST /verify)"
                          : "Perbarui Wilayah / Level / Status (PATCH /{uuid})"}
                      </span>
                    </p>
                    <p className="mt-1">
                      {modalEntry.email ? `Email: ${modalEntry.email}` : null}
                      {modalEntry.email && activeCoord.kontak ? " | " : null}
                      {activeCoord.kontak
                        ? `Kontak: ${maskSensitive(activeCoord.kontak)}`
                        : null}
                    </p>
                    {(activeCoord.wilayah_label ||
                      activeCoord.store_detail?.area_publik) && (
                      <p className="mt-1">
                        Lokasi toko / wilayah saat ini:{" "}
                        <strong style={{ color: "var(--tinta)" }}>
                          {activeCoord.wilayah_label ||
                            activeCoord.store_detail?.area_publik}
                        </strong>
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldWrapper id="stp-status" label="Status koordinator" required>
                      <ConsoleSelect
                        id="stp-status"
                        value={verifyStatus}
                        onChange={setVerifyStatus}
                        options={
                          modalEntry.canVerifyCoord
                            ? [
                                { value: "aktif", label: "Aktif" },
                                { value: "disetujui", label: "Disetujui" },
                                {
                                  value: "perlu_perbaikan",
                                  label: "Perlu perbaikan",
                                },
                                { value: "ditolak", label: "Ditolak" },
                              ]
                            : [
                                { value: "aktif", label: "Aktif" },
                                { value: "diverifikasi", label: "Diverifikasi" },
                                { value: "ditangguhkan", label: "Ditangguhkan" },
                                { value: "dicabut", label: "Dicabut" },
                                {
                                  value: "perlu_perbaikan",
                                  label: "Perlu perbaikan",
                                },
                                { value: "ditolak", label: "Ditolak" },
                              ]
                        }
                      />
                    </FieldWrapper>

                    <FieldWrapper id="stp-level" label="Level koordinator" required>
                      <ConsoleSelect
                        id="stp-level"
                        value={String(verifyLevel)}
                        onChange={(v) => setVerifyLevel(Number(v) as 1 | 2 | 3)}
                        options={[
                          { value: "1", label: "Level 1, Baru" },
                          { value: "2", label: "Level 2, Terpercaya" },
                          { value: "3", label: "Level 3, Utama" },
                        ]}
                      />
                    </FieldWrapper>
                  </div>

                  <FieldWrapper
                    label="Wilayah penugasan Kabupaten/Kota (regency_codes[])"
                    required={
                      verifyStatus === "aktif" ||
                      verifyStatus === "disetujui" ||
                      verifyStatus === "diverifikasi"
                    }
                    helper="Pilih provinsi lalu pilih satu atau lebih Kabupaten/Kota. Bisa lintas provinsi."
                  >
                    <div className="space-y-2.5">
                      {provincesQuery.error && (
                        <ErrorBanner
                          message="Gagal memuat daftar provinsi."
                          onRetry={() => void provincesQuery.refetch()}
                        />
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <ConsoleSelect
                          value={verifyProvCode}
                          onChange={setVerifyProvCode}
                          loading={provincesQuery.isLoading}
                          disabled={provincesQuery.isLoading}
                          placeholder={
                            provincesQuery.isLoading
                              ? "Memuat provinsi..."
                              : "1. Pilih provinsi..."
                          }
                          options={(provincesQuery.data ?? []).map((p) => ({
                            value: p.code,
                            label: p.name,
                          }))}
                        />

                        <ConsoleSelect
                          value=""
                          loading={regenciesQuery.isLoading}
                          disabled={!verifyProvCode || regenciesQuery.isLoading}
                          onChange={(code) => {
                            if (!code) return;
                            const found = (regenciesQuery.data ?? []).find(
                              (r) => r.code === code,
                            );
                            setVerifyRegencies((prev) =>
                              prev.some((item) => item.code === code)
                                ? prev
                                : [...prev, { code, name: found?.name || code }],
                            );
                          }}
                          placeholder={
                            !verifyProvCode
                              ? "Pilih provinsi dulu"
                              : regenciesQuery.isLoading
                                ? "Memuat Kab/Kota..."
                                : "2. Tambah Kab/Kota..."
                          }
                          options={(regenciesQuery.data ?? []).map((r) => {
                            const alreadyPicked = verifyRegencies.some(
                              (item) => item.code === r.code,
                            );
                            return {
                              value: r.code,
                              label: alreadyPicked
                                ? `${r.name} (${r.code}) - Sudah dipilih`
                                : `${r.name} (${r.code})`,
                              disabled: alreadyPicked,
                            };
                          })}
                        />
                      </div>

                      {regenciesQuery.error && (
                        <ErrorBanner
                          message="Gagal memuat daftar Kabupaten/Kota."
                          onRetry={() => void regenciesQuery.refetch()}
                        />
                      )}

                      {verifyRegencies.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className="font-semibold"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              Wilayah terpilih ({verifyRegencies.length})
                            </span>
                            {verifyRegencies.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setVerifyRegencies([])}
                                className="font-semibold underline"
                                style={{ color: "var(--bahaya)" }}
                              >
                                Hapus semua
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {verifyRegencies.map((item) => (
                              <span
                                key={item.code}
                                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
                                style={{
                                  backgroundColor: "var(--indigo-muda)",
                                  color: "var(--indigo)",
                                  borderColor: "var(--indigo)",
                                }}
                              >
                                <span>
                                  {item.name !== item.code
                                    ? `${item.name} (${item.code})`
                                    : item.code}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Hapus ${item.name}`}
                                  onClick={() =>
                                    setVerifyRegencies((prev) =>
                                      prev.filter((r) => r.code !== item.code),
                                    )
                                  }
                                  className="inline-flex size-5 items-center justify-center rounded-full hover:bg-black/10"
                                >
                                  <X className="size-3.5" aria-hidden="true" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p
                          className="text-xs italic"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          Belum ada Kabupaten/Kota penugasan yang dipilih.
                        </p>
                      )}
                    </div>
                  </FieldWrapper>

                  <FieldWrapper id="stp-alasan" label="Catatan atau alasan (opsional)">
                    <input
                      id="stp-alasan"
                      className="brk-input"
                      value={verifyAlasan}
                      onChange={(e) => setVerifyAlasan(e.target.value)}
                      placeholder="Contoh: Disetujui untuk wilayah Kota Bandung"
                    />
                  </FieldWrapper>
                </div>
              )}

              {/* STEP 2: Store Address V1-V8 Verification */}
              {activeStep === 2 && (
                <div className="space-y-4">
                  {!targetAddr ? (
                    <EmptyState
                      title="Belum ada pengajuan alamat toko"
                      description="Koordinator belum mengajukan alamat toko untuk diperiksa. Minta koordinator mengisi Profil & Alamat Toko terlebih dahulu."
                    />
                  ) : (
                    <>
                      {/* Compact Address Summary */}
                      <dl
                        className="grid grid-cols-1 gap-3 rounded-xl border p-3.5 text-xs sm:grid-cols-2"
                        style={{
                          backgroundColor: "var(--kertas)",
                          borderColor: "var(--garis)",
                        }}
                      >
                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Jalan & nomor
                          </dt>
                          <dd className="mt-0.5 font-semibold">
                            {resolvedJalanNomor || "-"}
                            {targetAddr.rt_rw ? ` (${targetAddr.rt_rw})` : ""}
                          </dd>
                        </div>

                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Wilayah / Area publik
                          </dt>
                          <dd className="mt-0.5">{resolvedAreaPublik || "-"}</dd>
                        </div>

                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Patokan & kode pos
                          </dt>
                          <dd className="mt-0.5">
                            {targetAddr.patokan || "-"}, Kode pos{" "}
                            <span className="brk-num font-semibold">
                              {targetAddr.kode_pos || "-"}
                            </span>
                          </dd>
                        </div>

                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Pin peta & tempat
                          </dt>
                          <dd className="mt-0.5 capitalize">
                            {targetAddr.jenis_tempat || "-"} (
                            {targetAddr.status_penguasaan || "-"})
                            {targetAddr.lat !== null &&
                              targetAddr.lat !== undefined &&
                              targetAddr.lng !== null &&
                              targetAddr.lng !== undefined && (
                                <a
                                  href={`https://www.google.com/maps?q=${targetAddr.lat},${targetAddr.lng}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="ml-2 inline-flex items-center gap-0.5 font-semibold normal-case underline"
                                  style={{ color: "var(--indigo)" }}
                                >
                                  <span>Maps</span>
                                  <ExternalLink
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              )}
                          </dd>
                        </div>

                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Bukti alamat (V5)
                          </dt>
                          <dd className="mt-0.5 wrap-break-word">
                            {resolvedBuktiAlamat ? (
                              /^https?:\/\//i.test(resolvedBuktiAlamat) ? (
                                <a
                                  href={resolvedBuktiAlamat}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-semibold underline"
                                  style={{ color: "var(--indigo)" }}
                                >
                                  {resolvedBuktiAlamat}
                                </a>
                              ) : (
                                <span className="font-medium">
                                  {resolvedBuktiAlamat}
                                </span>
                              )
                            ) : targetAddr.foto_media_ids?.length ? (
                              <span style={{ color: "var(--muted-brk)" }}>
                                Lampiran media (
                                {targetAddr.foto_media_ids.length} file)
                              </span>
                            ) : (
                              <span style={{ color: "var(--muted-brk)" }}>
                                Belum tersedia
                              </span>
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt
                            className="font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Kontak toko (V6)
                          </dt>
                          <dd className="brk-num mt-0.5 font-semibold">
                            {resolvedKontakToko || (
                              <span
                                className="font-normal"
                                style={{ color: "var(--muted-brk)" }}
                              >
                                Belum tersedia
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>

                      <StoreMapPreview
                        lat={targetAddr.lat}
                        lng={targetAddr.lng}
                        label={activeStore?.nama || modalEntry.displayName}
                        height={210}
                      />

                      {addrPhotoUrls.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                          {addrPhotoUrls.map((photo) => (
                            <button
                              key={photo.key}
                              type="button"
                              onClick={() => openPreviewModal(photo.url)}
                              aria-label={`Lihat ${photo.alt}`}
                              className="overflow-hidden rounded-lg border transition-transform hover:scale-[1.02]"
                              style={{ borderColor: "var(--garis)" }}
                            >
                              <img
                                src={photo.url}
                                alt={photo.alt}
                                className="aspect-4/3 w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {/* V1-V8 Checklist */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-wide">
                              Checklist V1–V8
                            </h3>
                            <StatusBadge value={targetAddr.status} />
                          </div>
                          <span
                            className="brk-num rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor: allRequiredAddressChecksPassed
                                ? "var(--daun-muda)"
                                : "var(--kunyit-muda)",
                              color: allRequiredAddressChecksPassed
                                ? "var(--daun-tua)"
                                : "var(--peringatan-teks)",
                            }}
                          >
                            {passedAddressChecksCount} /{" "}
                            {requiredAddressCodes.length} wajib lulus
                          </span>
                        </div>

                        <ul className="space-y-2">
                          {ADDRESS_CHECKS_SPEC.map((spec) => {
                            const existing = targetAddr.checks?.find(
                              (c) => c.kode === spec.kode,
                            );
                            return (
                              <li
                                key={spec.kode}
                                className="rounded-xl border p-2.5"
                                style={{
                                  backgroundColor: "var(--kertas)",
                                  borderColor: existing
                                    ? existing.lulus
                                      ? "var(--daun)"
                                      : "var(--bahaya)"
                                    : "var(--garis)",
                                }}
                              >
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold">
                                      {spec.kode} - {spec.judul}
                                    </p>
                                    <p
                                      className="text-[11px]"
                                      style={{ color: "var(--muted-brk)" }}
                                    >
                                      {spec.deskripsi}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 gap-1.5">
                                    <button
                                      type="button"
                                      className={`brk-btn min-h-9 px-2.5 py-1 text-xs ${
                                        existing?.lulus === true
                                          ? "brk-btn-daun"
                                          : "brk-btn-secondary"
                                      }`}
                                      disabled={checkMut.isPending}
                                      onClick={() =>
                                        checkMut.mutate({
                                          addressUuid: targetAddr.uuid,
                                          kode: spec.kode,
                                          lulus: true,
                                          catatan:
                                            checkNotes[spec.kode] || undefined,
                                        })
                                      }
                                    >
                                      <CheckCircle2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Lulus</span>
                                    </button>
                                    <button
                                      type="button"
                                      className={`brk-btn min-h-9 px-2.5 py-1 text-xs ${
                                        existing?.lulus === false
                                          ? "brk-btn-danger"
                                          : "brk-btn-secondary"
                                      }`}
                                      disabled={checkMut.isPending}
                                      onClick={() =>
                                        checkMut.mutate({
                                          addressUuid: targetAddr.uuid,
                                          kode: spec.kode,
                                          lulus: false,
                                          catatan:
                                            checkNotes[spec.kode] || undefined,
                                        })
                                      }
                                    >
                                      <XCircle
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Gagal</span>
                                    </button>
                                  </div>
                                </div>
                                <input
                                  aria-label={`Catatan ${spec.kode}`}
                                  className="brk-input mt-2 min-h-8 py-1 text-xs"
                                  placeholder="Catatan pemeriksaan (opsional)..."
                                  value={
                                    checkNotes[spec.kode] ??
                                    existing?.catatan ??
                                    ""
                                  }
                                  onChange={(e) =>
                                    setCheckNotes((prev) => ({
                                      ...prev,
                                      [spec.kode]: e.target.value,
                                    }))
                                  }
                                />
                              </li>
                            );
                          })}
                        </ul>

                        {/* Inline Reject / Perlu Perbaikan box */}
                        {rejectOpen && (
                          <div
                            className="space-y-2.5 rounded-xl border p-3.5"
                            style={{
                              backgroundColor: "var(--bahaya-muda)",
                              borderColor: "var(--bahaya)",
                            }}
                          >
                            <p
                              className="text-xs font-bold"
                              style={{ color: "var(--bahaya)" }}
                            >
                              Minta Perbaikan atau Tolak Alamat
                            </p>
                            <ConsoleSelect
                              value={rejectStatus}
                              onChange={(v) =>
                                setRejectStatus(
                                  v as "perlu_perbaikan" | "ditolak",
                                )
                              }
                              options={[
                                {
                                  value: "perlu_perbaikan",
                                  label: "Perlu perbaikan",
                                },
                                { value: "ditolak", label: "Ditolak" },
                              ]}
                            />
                            <textarea
                              className="brk-textarea min-h-20 text-xs"
                              placeholder="Tuliskan alasan dan bagian alamat yang perlu diperbaiki..."
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="brk-btn brk-btn-secondary min-h-9 px-3 text-xs"
                                onClick={() => setRejectOpen(false)}
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                className="brk-btn brk-btn-danger min-h-9 px-3 text-xs"
                                disabled={rejectAddrMut.isPending}
                                onClick={() => {
                                  if (!rejectReason.trim()) {
                                    toast.error("Alasan wajib diisi.");
                                    return;
                                  }
                                  rejectAddrMut.mutate(targetAddr.uuid);
                                }}
                              >
                                {rejectAddrMut.isPending
                                  ? "Menyimpan..."
                                  : "Kirim keputusan"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* STEP 3: History, Sanctions & Store Moderation */}
              {activeStep === 3 && (
                <div className="space-y-4">
                  {/* Quick Management Actions */}
                  <div className="flex flex-wrap gap-2">
                    {activeStore && (
                      <button
                        type="button"
                        className="brk-btn brk-btn-secondary text-xs"
                        onClick={() => {
                          setModStore(activeStore);
                          setModStatus(
                            (activeStore.status as
                              | "aktif"
                              | "dibatasi"
                              | "ditangguhkan"
                              | "ditutup") || "aktif",
                          );
                          setModNote("");
                        }}
                      >
                        <Store className="size-4" aria-hidden="true" />
                        <span>Moderasi toko</span>
                      </button>
                    )}
                    {activeCoord && (
                      <button
                        type="button"
                        className="brk-btn brk-btn-danger text-xs"
                        onClick={() => {
                          setSanctionTarget(activeCoord);
                          setSanctionTier("ringan");
                        }}
                      >
                        <ShieldAlert className="size-4" aria-hidden="true" />
                        <span>Jatuhkan sanksi</span>
                      </button>
                    )}
                  </div>

                  {activeCoord ? (
                    coordDetailQuery.isLoading ? (
                      <LoadingSkeleton rows={3} />
                    ) : coordDetailQuery.error ? (
                      <ErrorBanner
                        message={
                          parseBarokahiinError(coordDetailQuery.error).message
                        }
                        onRetry={() => void coordDetailQuery.refetch()}
                      />
                    ) : coordDetailQuery.data ? (
                      <>
                        <section className="space-y-2">
                          <h3 className="text-sm font-bold">
                            Riwayat Verifikasi & Perubahan (
                            {coordDetailQuery.data.verification_history
                              ?.length ?? 0}
                            )
                          </h3>
                          {coordDetailQuery.data.verification_history &&
                          coordDetailQuery.data.verification_history.length >
                            0 ? (
                            <ol className="space-y-2">
                              {coordDetailQuery.data.verification_history.map(
                                (entry, idx) => (
                                  <li
                                    key={entry.id ?? `vh-${idx}`}
                                    className="rounded-xl border p-3 text-xs"
                                    style={{ borderColor: "var(--garis)" }}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-bold capitalize">
                                        {entry.aksi.replace(/_/g, " ")}
                                      </span>
                                      {entry.waktu && (
                                        <span
                                          className="brk-num"
                                          style={{ color: "var(--muted-brk)" }}
                                        >
                                          {formatDateId(entry.waktu)}
                                        </span>
                                      )}
                                    </div>
                                    {entry.oleh && (
                                      <p
                                        className="mt-0.5"
                                        style={{ color: "var(--muted-brk)" }}
                                      >
                                        Oleh:{" "}
                                        <strong style={{ color: "var(--tinta)" }}>
                                          {entry.oleh.nama ||
                                            entry.oleh.username ||
                                            entry.oleh.email ||
                                            "-"}
                                        </strong>
                                      </p>
                                    )}
                                    {entry.alasan && (
                                      <p className="mt-1 italic">
                                        Alasan: {entry.alasan}
                                      </p>
                                    )}
                                    {(entry.sebelum || entry.sesudah) && (
                                      <div
                                        className="mt-2 grid grid-cols-1 gap-2 rounded-lg p-2 sm:grid-cols-2"
                                        style={{
                                          backgroundColor: "var(--kertas)",
                                        }}
                                      >
                                        <div>
                                          <span
                                            className="block font-semibold"
                                            style={{ color: "var(--muted-brk)" }}
                                          >
                                            Sebelum
                                          </span>
                                          <span className="wrap-break-word">
                                            {formatSnapshotValue(entry.sebelum)}
                                          </span>
                                        </div>
                                        <div>
                                          <span
                                            className="block font-semibold"
                                            style={{ color: "var(--muted-brk)" }}
                                          >
                                            Sesudah
                                          </span>
                                          <span className="wrap-break-word">
                                            {formatSnapshotValue(entry.sesudah)}
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </li>
                                ),
                              )}
                            </ol>
                          ) : (
                            <p
                              className="text-xs italic"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              Belum ada riwayat verifikasi atau perubahan.
                            </p>
                          )}
                        </section>

                        <section className="space-y-2">
                          <h3 className="text-sm font-bold">
                            Riwayat Sanksi (
                            {coordDetailQuery.data.sanctions?.length ?? 0})
                          </h3>
                          {coordDetailQuery.data.sanctions &&
                          coordDetailQuery.data.sanctions.length > 0 ? (
                            <ul className="space-y-2">
                              {coordDetailQuery.data.sanctions.map(
                                (snc, idx) => (
                                  <li
                                    key={snc.uuid ?? `snc-${idx}`}
                                    className="rounded-xl border p-3 text-xs"
                                    style={{
                                      borderColor:
                                        snc.tingkat === "berat"
                                          ? "var(--bahaya)"
                                          : "var(--garis)",
                                      backgroundColor:
                                        snc.tingkat === "berat"
                                          ? "var(--bahaya-muda)"
                                          : "transparent",
                                    }}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <span className="font-bold uppercase">
                                          {snc.tingkat}
                                        </span>
                                        <span className="font-semibold">
                                          {snc.jenis}
                                        </span>
                                      </div>
                                      {snc.created_at && (
                                        <span
                                          className="brk-num"
                                          style={{ color: "var(--muted-brk)" }}
                                        >
                                          {formatDateId(snc.created_at)}
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1">{snc.alasan}</p>
                                    <p
                                      className="mt-1"
                                      style={{ color: "var(--muted-brk)" }}
                                    >
                                      {snc.mulai
                                        ? `Mulai: ${formatDateId(snc.mulai, false)}`
                                        : null}
                                      {snc.selesai
                                        ? ` | Selesai: ${formatDateId(snc.selesai, false)}`
                                        : null}
                                      {snc.oleh
                                        ? ` | Oleh: ${snc.oleh.nama || snc.oleh.username || snc.oleh.email || "-"}`
                                        : null}
                                    </p>
                                  </li>
                                ),
                              )}
                            </ul>
                          ) : (
                            <p
                              className="text-xs italic"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              Tidak ada catatan sanksi untuk koordinator ini.
                            </p>
                          )}
                        </section>
                      </>
                    ) : null
                  ) : (
                    <p
                      className="text-xs italic"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      Data riwayat hanya tersedia untuk koordinator yang terdaftar.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Modal Footer */}
            <div
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 sm:px-6"
              style={{
                backgroundColor: "var(--kertas)",
                borderColor: "var(--garis)",
              }}
            >
              <div>
                {activeStep > 1 && !(activeStep === 2 && !activeCoord) && (
                  <button
                    type="button"
                    className="brk-btn brk-btn-secondary min-h-10 px-3 text-xs"
                    onClick={() =>
                      setActiveStep((prev) => (prev - 1) as StepperStep)
                    }
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeStep === 1 && activeCoord && (
                  <>
                    <button
                      type="button"
                      className="brk-btn brk-btn-secondary min-h-10 px-3 text-xs"
                      disabled={verifyCoordMut.isPending}
                      onClick={() => handleSaveStep1(false)}
                    >
                      {verifyCoordMut.isPending ? "Menyimpan..." : "Simpan saja"}
                    </button>
                    <button
                      type="button"
                      className="brk-btn brk-btn-daun min-h-10 px-3 text-xs"
                      disabled={verifyCoordMut.isPending}
                      onClick={() => handleSaveStep1(true)}
                    >
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      <span>
                        {verifyCoordMut.isPending
                          ? "Menyimpan..."
                          : "Simpan & Lanjut Alamat"}
                      </span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </button>
                  </>
                )}

                {activeStep === 2 && (
                  <>
                    {targetAddr && !rejectOpen && (
                      <button
                        type="button"
                        className="brk-btn brk-btn-danger min-h-10 px-3 text-xs"
                        onClick={() => {
                          setRejectStatus("perlu_perbaikan");
                          setRejectReason("");
                          setRejectOpen(true);
                        }}
                      >
                        Perlu perbaikan / tolak
                      </button>
                    )}
                    {targetAddr && (
                      <button
                        type="button"
                        className="brk-btn brk-btn-daun min-h-10 px-3 text-xs"
                        disabled={
                          verifyAddrMut.isPending ||
                          !allRequiredAddressChecksPassed
                        }
                        onClick={() => verifyAddrMut.mutate(targetAddr.uuid)}
                      >
                        <ShieldCheck className="size-4" aria-hidden="true" />
                        <span>
                          {verifyAddrMut.isPending
                            ? "Memverifikasi..."
                            : "Setujui & Verifikasi Alamat"}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="brk-btn brk-btn-secondary min-h-10 px-3 text-xs"
                      onClick={() => setActiveStep(3)}
                    >
                      <span>Riwayat</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </button>
                  </>
                )}

                {activeStep === 3 && (
                  <button
                    type="button"
                    className="brk-btn brk-btn-primary min-h-10 px-4 text-xs"
                    onClick={() => setModalKey(null)}
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Moderate store modal */}
      <ConfirmDialog
        open={Boolean(modStore)}
        title={`Moderasi toko: ${modStore?.nama || ""}`}
        description="Ubah status operasional toko sesuai hasil moderasi."
        confirmLabel="Simpan moderasi"
        loading={moderateMut.isPending}
        onCancel={() => setModStore(null)}
        onConfirm={() => moderateMut.mutate()}
      >
        <div className="space-y-3">
          <FieldWrapper id="mod-status" label="Status toko" required>
            <ConsoleSelect
              id="mod-status"
              value={modStatus}
              onChange={(v) =>
                setModStatus(
                  v as "aktif" | "dibatasi" | "ditangguhkan" | "ditutup",
                )
              }
              options={[
                { value: "aktif", label: "Aktif" },
                { value: "dibatasi", label: "Dibatasi" },
                { value: "ditangguhkan", label: "Ditangguhkan" },
                { value: "ditutup", label: "Ditutup" },
              ]}
            />
          </FieldWrapper>
          <FieldWrapper id="mod-note" label="Catatan moderasi">
            <textarea
              id="mod-note"
              className="brk-textarea"
              value={modNote}
              onChange={(e) => setModNote(e.target.value)}
            />
          </FieldWrapper>
        </div>
      </ConfirmDialog>

      {/* Sanction modal */}
      <ConfirmDialog
        open={Boolean(sanctionTarget)}
        title={`Jatuhkan sanksi: ${sanctionTarget?.nama || ""}`}
        description="Setiap sanksi tercatat dan terlihat di dasbor koordinator."
        consequences={
          sanctionTier === "berat"
            ? "Sanksi berat otomatis menangguhkan akun koordinator dan toko secara langsung."
            : "Koordinator memiliki hak menanggapi dan mengajukan banding dalam 7 hari sesuai Pasal 15."
        }
        confirmLabel="Catat sanksi"
        tone="danger"
        loading={sanctionMut.isPending}
        onCancel={() => setSanctionTarget(null)}
        onConfirm={() => {
          if (!sanctionJenis.trim() || !sanctionAlasan.trim()) {
            toast.error("Jenis dan alasan sanksi wajib diisi.");
            return;
          }
          sanctionMut.mutate();
        }}
      >
        <div className="space-y-3">
          <FieldWrapper id="snc-tier" label="Tingkat sanksi" required>
            <ConsoleSelect
              id="snc-tier"
              value={sanctionTier}
              onChange={(v) =>
                setSanctionTier(v as "ringan" | "sedang" | "berat")
              }
              options={[
                { value: "ringan", label: "Ringan (peringatan tertulis)" },
                { value: "sedang", label: "Sedang (pembatasan sementara)" },
                { value: "berat", label: "Berat (penangguhan segera)" },
              ]}
            />
          </FieldWrapper>
          <FieldWrapper id="snc-jenis" label="Jenis pelanggaran" required>
            <input
              id="snc-jenis"
              className="brk-input"
              value={sanctionJenis}
              onChange={(e) => setSanctionJenis(e.target.value)}
              placeholder="Contoh: Terlambat SLA berulang / Transaksi luar sistem"
            />
          </FieldWrapper>
          <FieldWrapper id="snc-alasan" label="Alasan dan bukti" required>
            <textarea
              id="snc-alasan"
              className="brk-textarea"
              value={sanctionAlasan}
              onChange={(e) => setSanctionAlasan(e.target.value)}
            />
          </FieldWrapper>
          <FieldWrapper id="snc-selesai" label="Tanggal berakhir (opsional)">
            <input
              id="snc-selesai"
              type="date"
              className="brk-input"
              value={sanctionSelesai}
              onChange={(e) => setSanctionSelesai(e.target.value)}
            />
          </FieldWrapper>
        </div>
      </ConfirmDialog>
    </div>
  );
}
