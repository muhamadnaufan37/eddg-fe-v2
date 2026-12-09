import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  MapPin,
  Phone,
  Search,
  Store,
  Trash2,
  Truck,
  UserCheck,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAdminDonationRequest,
  getAdminCoordinators,
  getAdminDonationRequests,
  parseBarokahiinError,
  updateAdminDonationRequest,
  type AdminDonationRequest,
  type DonationRequestStatus,
} from "@/services/barokahiin";
import {
  ConfirmDialog,
  ConsolePanel,
  ConsoleSelect,
  EmptyState,
  ErrorBanner,
  FieldWrapper,
  LoadingSkeleton,
  Pager,
  StatusBadge,
} from "../components/ui/ConsoleUi";
import { formatDateId, unwrapList } from "../components/ui/utils";
import { openPreviewModal } from "@/utils/previewUtils";

const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "diajukan", label: "Diajukan (baru masuk)" },
  { value: "dijadwalkan", label: "Dijadwalkan jemput" },
  { value: "diambil", label: "Sudah diambil" },
  { value: "selesai", label: "Selesai dicatat" },
  { value: "dibatalkan", label: "Dibatalkan" },
];

const EDIT_STATUS_OPTIONS = STATUS_OPTIONS.filter((opt) => opt.value !== "");

export default function AdminDonationRequests() {
  const queryClient = useQueryClient();

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [coordinatorFilter, setCoordinatorFilter] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Assign / Manage modal state
  const [manageTarget, setManageTarget] =
    useState<AdminDonationRequest | null>(null);
  const [assignedCoordUuid, setAssignedCoordUuid] = useState("");
  const [nextStatus, setNextStatus] =
    useState<DonationRequestStatus>("diajukan");
  const [editNote, setEditNote] = useState("");

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] =
    useState<AdminDonationRequest | null>(null);

  const coordinatorsQuery = useQuery({
    queryKey: ["barokahiin", "admin", "coordinators", "options"],
    queryFn: () => getAdminCoordinators({ per_page: 100 }),
  });

  const requestsQuery = useQuery({
    queryKey: [
      "barokahiin",
      "admin",
      "donation-requests",
      q,
      statusFilter,
      coordinatorFilter,
      unassignedOnly,
      page,
    ],
    queryFn: () =>
      getAdminDonationRequests({
        q: q.trim() || undefined,
        status: statusFilter || undefined,
        unassigned: unassignedOnly || undefined,
        coordinator_uuid: unassignedOnly
          ? undefined
          : coordinatorFilter || undefined,
        page,
        per_page: 20,
      }),
  });

  const coordinators = useMemo(
    () => unwrapList(coordinatorsQuery.data).items,
    [coordinatorsQuery.data],
  );

  const coordinatorFilterOptions = useMemo(
    () => [
      { value: "", label: "Semua koordinator" },
      ...coordinators.map((c) => {
        const storeName = c.store_detail?.nama || c.store?.nama;
        const labelParts = [
          c.nama || c.username || c.email || (c.uuid ? c.uuid.slice(0, 8) : "-"),
          storeName ? `(${storeName})` : null,
          `Lv ${c.level}`,
        ].filter(Boolean);
        return {
          value: c.uuid,
          label: labelParts.join(" "),
        };
      }),
    ],
    [coordinators],
  );

  const assignOptions = useMemo(
    () => [
      { value: "", label: "Lepas penugasan (tanpa koordinator)" },
      ...coordinators.map((c) => {
        const isActiveCoord =
          c.is_verified === true ||
          c.status === "aktif" ||
          c.status === "diverifikasi";
        const storeName = c.store_detail?.nama || c.store?.nama;
        const regionsText =
          c.wilayah_label ||
          (c.regions && c.regions.length > 0
            ? c.regions.map((r) => r.nama).join(", ")
            : null);
        const labelParts = [
          c.nama || c.username || c.email || (c.uuid ? c.uuid.slice(0, 8) : "-"),
          storeName ? `Toko: ${storeName}` : null,
          regionsText ? `[${regionsText}]` : null,
          !isActiveCoord ? `(Status: ${c.status})` : null,
        ].filter(Boolean);
        return {
          value: c.uuid,
          label: labelParts.join(" - "),
          disabled: !isActiveCoord,
        };
      }),
    ],
    [coordinators],
  );

  const updateMut = useMutation({
    mutationFn: () => {
      if (!manageTarget) throw new Error("Pengajuan belum dipilih");
      return updateAdminDonationRequest(manageTarget.uuid, {
        coordinator_uuid: assignedCoordUuid ? assignedCoordUuid : null,
        status: nextStatus,
        catatan: editNote.trim() || undefined,
      });
    },
    onSuccess: () => {
      setManageTarget(null);
      setEditNote("");
      toast.success("Penugasan dan status pengajuan donasi berhasil diperbarui");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin", "donation-requests"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const deleteMut = useMutation({
    mutationFn: () => {
      if (!deleteTarget) throw new Error("Pengajuan belum dipilih");
      return deleteAdminDonationRequest(deleteTarget.uuid);
    },
    onSuccess: (res) => {
      const kode = res?.kode_pengajuan || deleteTarget?.kode_pengajuan || deleteTarget?.kode;
      setDeleteTarget(null);
      toast.success(
        kode
          ? `Pengajuan donasi ${kode} berhasil dihapus`
          : "Pengajuan donasi berhasil dihapus",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin", "donation-requests"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const { items: requests, pagination } = unwrapList(requestsQuery.data);

  const openManageDialog = (req: AdminDonationRequest) => {
    setManageTarget(req);
    setAssignedCoordUuid(req.assigned_coordinator?.uuid ?? "");
    setNextStatus(req.status);
    setEditNote(req.catatan ?? "");
  };

  return (
    <div className="space-y-5">
      <ConsolePanel
        icon={Truck}
        title="Pengajuan Donasi Barang Lintas Wilayah"
        description="Pantau seluruh pengajuan donasi dari Storefront, temukan pengajuan yang belum memiliki koordinator wilayah, lalu tugaskan atau perbarui statusnya."
      >
        {/* Filter Controls */}
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
              style={{ color: "var(--muted-brk)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari kode, nama donatur, ringkasan barang, atau alamat"
              className="brk-input pl-9"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode, donatur, barang, alamat..."
            />
          </div>

          <div className="md:col-span-3">
            <ConsoleSelect
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              placeholder="Semua status"
              options={STATUS_OPTIONS}
            />
          </div>

          <div className="md:col-span-3">
            <ConsoleSelect
              value={unassignedOnly ? "" : coordinatorFilter}
              onChange={(v) => {
                setCoordinatorFilter(v);
                setPage(1);
              }}
              disabled={unassignedOnly || coordinatorsQuery.isLoading}
              loading={coordinatorsQuery.isLoading}
              placeholder={
                coordinatorsQuery.isLoading
                  ? "Memuat koordinator..."
                  : "Semua koordinator"
              }
              options={coordinatorFilterOptions}
            />
          </div>

          <label
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-semibold md:col-span-2"
            style={{
              backgroundColor: unassignedOnly
                ? "var(--kunyit-muda)"
                : "var(--kertas)",
              borderColor: unassignedOnly ? "var(--kunyit)" : "var(--garis)",
              color: unassignedOnly ? "var(--peringatan-teks)" : "var(--tinta)",
            }}
          >
            <input
              type="checkbox"
              checked={unassignedOnly}
              onChange={(e) => {
                setUnassignedOnly(e.target.checked);
                if (e.target.checked) setCoordinatorFilter("");
                setPage(1);
              }}
              className="size-4 shrink-0"
            />
            <span>Belum ditugaskan</span>
          </label>
        </div>

        {requestsQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : requestsQuery.error ? (
          <ErrorBanner
            message={parseBarokahiinError(requestsQuery.error).message}
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title="Tidak ada pengajuan donasi yang cocok"
            description={
              unassignedOnly
                ? "Semua pengajuan donasi saat ini sudah memiliki koordinator wilayah."
                : "Coba ubah kata kunci pencarian atau filter status."
            }
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const donorName = req.nama_donatur || req.nama || "Calon Donatur";
              const donorPhone = req.kontak || req.no_hp;
              const code = req.kode_pengajuan || req.kode;
              const summary = req.ringkasan_barang || req.deskripsi_barang;
              const shortAddress = req.alamat_singkat || req.alamat;
              const regionLabel =
                req.region?.nama || req.region?.name || req.region_name;
              const assignedCoord = req.assigned_coordinator;
              const isUnassigned =
                !assignedCoord &&
                (req.assigned_coordinator_id === null ||
                  req.assigned_coordinator_id === undefined);
              const coordName =
                assignedCoord?.user?.nama_lengkap ||
                assignedCoord?.user?.name ||
                assignedCoord?.nama ||
                assignedCoord?.user?.email;

              return (
                <article
                  key={req.uuid}
                  className="rounded-xl border p-4 text-sm"
                  style={{ borderColor: "var(--garis)" }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{donorName}</span>
                        {code && (
                          <span
                            className="brk-num text-xs font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            ({code})
                          </span>
                        )}
                        <StatusBadge value={req.status} />
                        {isUnassigned && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: "var(--kunyit-muda)",
                              color: "var(--peringatan-teks)",
                            }}
                          >
                            <AlertTriangle
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>Belum ditugaskan</span>
                          </span>
                        )}
                      </div>

                      {donorPhone && (
                        <p
                          className="brk-num flex items-center gap-1.5 text-xs font-semibold"
                          style={{ color: "var(--indigo)" }}
                        >
                          <Phone
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{donorPhone}</span>
                        </p>
                      )}

                      {summary && (
                        <p className="text-sm font-medium">{summary}</p>
                      )}

                      {Array.isArray(req.foto_urls) &&
                        req.foto_urls.length > 0 && (
                          <div className="pt-1">
                            <p
                              className="mb-1.5 text-xs font-semibold"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              Foto awal barang ({req.foto_urls.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {req.foto_urls.map((url, idx) => (
                                <button
                                  key={`${req.uuid}-foto-${idx}`}
                                  type="button"
                                  onClick={() => openPreviewModal(url)}
                                  aria-label={`Lihat foto awal barang ${idx + 1}`}
                                  className="group relative overflow-hidden rounded-lg border transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                  style={{ borderColor: "var(--garis)" }}
                                >
                                  <img
                                    src={url}
                                    alt={`Foto awal donasi ${donorName} ${idx + 1}`}
                                    width={72}
                                    height={72}
                                    className="size-18 object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                      {(shortAddress || regionLabel) && (
                        <p
                          className="flex items-start gap-1.5 text-xs"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          <MapPin
                            className="mt-0.5 size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {[shortAddress, regionLabel]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </p>
                      )}

                      {assignedCoord && (
                        <div
                          className="inline-flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
                          style={{
                            backgroundColor: "var(--kertas)",
                            borderColor: "var(--garis)",
                          }}
                        >
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <UserCheck
                              className="size-3.5"
                              style={{ color: "var(--daun)" }}
                              aria-hidden="true"
                            />
                            <span>{coordName || assignedCoord.uuid}</span>
                          </span>
                          {assignedCoord.store?.nama && (
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              <Store className="size-3.5" aria-hidden="true" />
                              <span>{assignedCoord.store.nama}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {req.donor?.nama && (
                        <p
                          className="text-xs font-medium"
                          style={{ color: "var(--daun-tua)" }}
                        >
                          Tercatat sebagai donatur: {req.donor.nama}
                        </p>
                      )}

                      {req.catatan && (
                        <p
                          className="text-xs italic"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          Catatan: {req.catatan}
                        </p>
                      )}

                      {req.created_at && (
                        <p
                          className="text-xs"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          Masuk: {formatDateId(req.created_at)}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        className={`brk-btn text-xs ${
                          isUnassigned ? "brk-btn-primary" : "brk-btn-secondary"
                        }`}
                        onClick={() => openManageDialog(req)}
                      >
                        <UserCog className="size-4" aria-hidden="true" />
                        <span>
                          {isUnassigned
                            ? "Tugaskan koordinator"
                            : "Ubah penugasan / status"}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="brk-btn brk-btn-danger text-xs"
                        aria-label={`Hapus pengajuan ${code || donorName}`}
                        onClick={() => setDeleteTarget(req)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pager pagination={pagination} onChange={setPage} />
      </ConsolePanel>

      <ConfirmDialog
        open={Boolean(manageTarget)}
        title="Tugaskan Koordinator dan Kelola Status"
        description={
          manageTarget
            ? `Pengajuan dari ${manageTarget.nama_donatur || manageTarget.nama || "Calon Donatur"} (${manageTarget.kode_pengajuan || manageTarget.kode || manageTarget.uuid.slice(0, 8)}).`
            : ""
        }
        confirmLabel="Simpan perubahan"
        loading={updateMut.isPending}
        onCancel={() => setManageTarget(null)}
        onConfirm={() => updateMut.mutate()}
      >
        <div className="space-y-3">
          <FieldWrapper
            id="admin-dr-coord"
            label="Koordinator Wilayah"
            helper="Pilih koordinator yang bertanggung jawab menjemput, atau pilih Lepas penugasan untuk mengosongkan."
          >
            <ConsoleSelect
              id="admin-dr-coord"
              value={assignedCoordUuid}
              onChange={setAssignedCoordUuid}
              disabled={coordinatorsQuery.isLoading}
              loading={coordinatorsQuery.isLoading}
              placeholder="Pilih koordinator..."
              options={assignOptions}
            />
          </FieldWrapper>

          <FieldWrapper id="admin-dr-status" label="Status pengajuan" required>
            <ConsoleSelect
              id="admin-dr-status"
              value={nextStatus}
              onChange={(v) => setNextStatus(v as DonationRequestStatus)}
              options={EDIT_STATUS_OPTIONS}
            />
          </FieldWrapper>

          <FieldWrapper
            id="admin-dr-note"
            label="Catatan Admin (opsional)"
            helper="Catatan koordinasi atau alasan perubahan status."
          >
            <textarea
              id="admin-dr-note"
              className="brk-textarea"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Contoh: Ditugaskan ke koordinator Bandung Barat karena lokasi terdekat."
            />
          </FieldWrapper>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pengajuan Donasi Barang"
        description={
          deleteTarget
            ? `Yakin ingin menghapus pengajuan dari ${deleteTarget.nama_donatur || deleteTarget.nama || "Calon Donatur"} (${deleteTarget.kode_pengajuan || deleteTarget.kode || deleteTarget.uuid.slice(0, 8)})?`
            : ""
        }
        consequences="Data pengajuan beserta seluruh file foto awal yang tersimpan di server akan dihapus permanen dan tidak dapat dikembalikan."
        confirmLabel="Hapus permanen"
        tone="danger"
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteMut.mutate()}
      />
    </div>
  );
}
