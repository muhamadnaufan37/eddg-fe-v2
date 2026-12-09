import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardEdit,
  Loader2,
  MapPin,
  PackagePlus,
  Phone,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import {
  getConsoleDonationRequests,
  parseBarokahiinError,
  pickupConsoleDonationRequest,
  updateConsoleDonationRequest,
  type ConsoleDonationRequest,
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

export default function CoordinatorDonationRequests({
  onStartAddItemForDonor,
}: {
  onStartAddItemForDonor?: (donorUuid: string) => void;
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  // Pickup modal
  const [pickupTarget, setPickupTarget] =
    useState<ConsoleDonationRequest | null>(null);
  const [consentRef, setConsentRef] = useState("");
  const [pickupNote, setPickupNote] = useState("");

  // Update status/note modal
  const [editTarget, setEditTarget] = useState<ConsoleDonationRequest | null>(
    null,
  );
  const [nextStatus, setNextStatus] =
    useState<DonationRequestStatus>("dijadwalkan");
  const [editNote, setEditNote] = useState("");

  const requestsQuery = useQuery({
    queryKey: ["barokahiin", "console", "donation-requests", statusFilter, page],
    queryFn: () =>
      getConsoleDonationRequests({
        status: statusFilter,
        page,
        per_page: 20,
      }),
  });

  const pickupMut = useMutation({
    mutationFn: () => {
      if (!pickupTarget) throw new Error("Pengajuan belum dipilih");
      return pickupConsoleDonationRequest(pickupTarget.uuid, {
        bukti_consent_ref: consentRef.trim() || undefined,
        catatan: pickupNote.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      const donorUuid = res?.donor_uuid || res?.donor?.uuid;
      setPickupTarget(null);
      setConsentRef("");
      setPickupNote("");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });

      if (donorUuid && onStartAddItemForDonor) {
        toast.success(
          "Barang ditandai diambil dan data Donatur beserta 2 persetujuan dibuat. Membuka formulir Tambah Barang...",
        );
        onStartAddItemForDonor(donorUuid);
      } else {
        toast.success(
          "Barang ditandai diambil. Data Donatur dan 2 persetujuan wajib otomatis tercatat.",
        );
      }
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const updateMut = useMutation({
    mutationFn: ({
      uuid,
      status,
      catatan,
    }: {
      uuid: string;
      status: DonationRequestStatus;
      catatan?: string;
    }) => updateConsoleDonationRequest(uuid, { status, catatan }),
    onSuccess: () => {
      setEditTarget(null);
      setEditNote("");
      toast.success("Status pengajuan donasi diperbarui");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console", "donation-requests"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const { items: requests, pagination } = unwrapList(requestsQuery.data);

  return (
    <div className="space-y-5">
      <ConsolePanel
        icon={Truck}
        title="Pengajuan Donasi Barang dari Storefront"
        description="Pengajuan dari calon donatur di wilayah Anda. Setelah barang dijemput, klik Tandai sudah diambil untuk otomatis membuat data Donatur + 2 persetujuan wajib lalu lanjut input detail barang."
      >
        <div className="mb-4 w-full sm:max-w-64">
          <ConsoleSelect
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            placeholder="Semua status pengajuan"
            options={[
              { value: "", label: "Semua status" },
              { value: "diajukan", label: "Diajukan (baru masuk)" },
              { value: "dijadwalkan", label: "Dijadwalkan jemput" },
              { value: "diambil", label: "Sudah diambil (input barang)" },
              { value: "selesai", label: "Selesai dicatat" },
              { value: "dibatalkan", label: "Dibatalkan" },
            ]}
          />
        </div>

        {requestsQuery.isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : requestsQuery.error ? (
          <ErrorBanner
            message={parseBarokahiinError(requestsQuery.error).message}
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title="Belum ada pengajuan donasi barang"
            description="Pengajuan dari menu Donasi Barang di Storefront untuk wilayah Anda akan muncul di sini."
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const donorName = req.nama_donatur || req.nama || "Calon Donatur";
              const donorPhone = req.kontak || req.no_hp;
              const summary = req.ringkasan_barang || req.deskripsi_barang;
              const shortAddress = req.alamat_singkat || req.alamat;

              return (
                <article
                  key={req.uuid}
                  className="rounded-xl border p-4 text-sm"
                  style={{ borderColor: "var(--garis)" }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{donorName}</span>
                        {(req.kode_pengajuan || req.kode) && (
                          <span
                            className="brk-num text-xs font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            ({req.kode_pengajuan || req.kode})
                          </span>
                        )}
                        <StatusBadge value={req.status} />
                      </div>

                      {donorPhone && (
                        <p
                          className="brk-num flex items-center gap-1.5 text-xs font-semibold"
                          style={{ color: "var(--indigo)" }}
                        >
                          <Phone className="size-3.5 shrink-0" aria-hidden="true" />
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

                      {(shortAddress || req.region_name) && (
                        <p
                          className="flex items-start gap-1.5 text-xs"
                          style={{ color: "var(--muted-brk)" }}
                        >
                          <MapPin
                            className="mt-0.5 size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {[shortAddress, req.region_name]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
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

                      <p
                        className="brk-num text-xs"
                        style={{ color: "var(--muted-brk)" }}
                      >
                        Masuk: {formatDateId(req.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(req.status === "diajukan" ||
                        req.status === "dijadwalkan") && (
                        <button
                          type="button"
                          className="brk-btn brk-btn-primary"
                          onClick={() => {
                            setPickupTarget(req);
                            setConsentRef(
                              `PICKUP-DON-${new Date().getFullYear()}-${String(req.kode || req.uuid).slice(0, 6).toUpperCase()}`,
                            );
                            setPickupNote("");
                          }}
                        >
                          <Truck className="size-4" aria-hidden="true" />
                          <span>Tandai sudah diambil</span>
                        </button>
                      )}

                      {req.status === "diambil" &&
                        req.donor_uuid &&
                        onStartAddItemForDonor && (
                          <button
                            type="button"
                            className="brk-btn brk-btn-primary"
                            onClick={() =>
                              onStartAddItemForDonor(req.donor_uuid!)
                            }
                          >
                            <PackagePlus className="size-4" aria-hidden="true" />
                            <span>Input detail barang</span>
                          </button>
                        )}

                      {req.status === "diambil" && (
                        <button
                          type="button"
                          className="brk-btn brk-btn-daun"
                          disabled={updateMut.isPending}
                          onClick={() =>
                            updateMut.mutate({
                              uuid: req.uuid,
                              status: "selesai",
                            })
                          }
                        >
                          {updateMut.isPending &&
                          updateMut.variables?.uuid === req.uuid ? (
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              className="size-4"
                              aria-hidden="true"
                            />
                          )}
                          <span>Tandai selesai</span>
                        </button>
                      )}

                      {req.status !== "selesai" &&
                        req.status !== "dibatalkan" && (
                          <button
                            type="button"
                            className="brk-btn brk-btn-secondary"
                            onClick={() => {
                              setEditTarget(req);
                              setNextStatus(
                                req.status === "diajukan"
                                  ? "dijadwalkan"
                                  : req.status,
                              );
                              setEditNote(req.catatan || "");
                            }}
                          >
                            <ClipboardEdit
                              className="size-4"
                              aria-hidden="true"
                            />
                            <span>Ubah status</span>
                          </button>
                        )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pager pagination={pagination} onChange={setPage} />
      </ConsolePanel>

      {/* Pickup Confirm Modal */}
      <ConfirmDialog
        open={Boolean(pickupTarget)}
        title="Konfirmasi penjemputan donasi barang"
        description={`Tandai pengajuan dari ${pickupTarget?.nama_donatur || pickupTarget?.nama || "donatur"} sudah dijemput.`}
        consequences="Sistem akan otomatis membuat data Donatur beserta 2 persetujuan wajib (jual dan publikasi media), lalu mengarahkan Anda ke formulir Tambah Barang."
        confirmLabel="Konfirmasi diambil & lanjut input barang"
        tone="primary"
        loading={pickupMut.isPending}
        onCancel={() => setPickupTarget(null)}
        onConfirm={() => pickupMut.mutate()}
      >
        <div className="space-y-3">
          <FieldWrapper
            id="pickup-consent-ref"
            label="Referensi bukti persetujuan (opsional)"
          >
            <input
              id="pickup-consent-ref"
              className="brk-input"
              value={consentRef}
              onChange={(e) => setConsentRef(e.target.value)}
              placeholder="Contoh: PICKUP-DON-2026-0001"
            />
          </FieldWrapper>
          <FieldWrapper id="pickup-note" label="Catatan penjemputan (opsional)">
            <textarea
              id="pickup-note"
              className="brk-textarea"
              value={pickupNote}
              onChange={(e) => setPickupNote(e.target.value)}
              placeholder="Contoh: Sudah dijemput, kondisi layak jual"
            />
          </FieldWrapper>
        </div>
      </ConfirmDialog>

      {/* Update Status / Note Modal */}
      <ConfirmDialog
        open={Boolean(editTarget)}
        title="Perbarui status pengajuan donasi"
        description={`Atur status dan catatan penjemputan untuk ${editTarget?.nama_donatur || editTarget?.nama || "donatur"}.`}
        confirmLabel="Simpan perubahan"
        tone="primary"
        loading={updateMut.isPending}
        onCancel={() => setEditTarget(null)}
        onConfirm={() => {
          if (!editTarget) return;
          updateMut.mutate({
            uuid: editTarget.uuid,
            status: nextStatus,
            catatan: editNote.trim() || undefined,
          });
        }}
      >
        <div className="space-y-3">
          <FieldWrapper
            id="don-req-status"
            label="Status pengajuan"
            required
            helper="Untuk menandai barang sudah dijemput/diambil, gunakan tombol Tandai sudah diambil agar data Donatur dan 2 persetujuan wajib otomatis dibuat."
          >
            <ConsoleSelect
              id="don-req-status"
              value={nextStatus}
              onChange={(v) => setNextStatus(v as DonationRequestStatus)}
              options={[
                { value: "dijadwalkan", label: "Dijadwalkan jemput" },
                { value: "selesai", label: "Selesai dicatat ke katalog" },
                { value: "dibatalkan", label: "Dibatalkan" },
              ]}
            />
          </FieldWrapper>
          <FieldWrapper id="don-req-note" label="Catatan">
            <textarea
              id="don-req-note"
              className="brk-textarea"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Tulis jadwal penjemputan atau alasan pembatalan..."
            />
          </FieldWrapper>
        </div>
      </ConfirmDialog>
    </div>
  );
}
