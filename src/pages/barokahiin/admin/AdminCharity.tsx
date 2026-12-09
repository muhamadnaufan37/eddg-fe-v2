import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Coins, HeartHandshake, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  EMPTY_WILAYAH,
  allocateAdminPool,
  approveAdminDisbursement,
  approveAdminProgram,
  createIdempotencyKey,
  getAdminDisbursements,
  getAdminPoolBalances,
  getAdminPrograms,
  parseBarokahiinError,
  rejectAdminDisbursement,
  rejectAdminProgram,
  type WilayahValue,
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
  RupiahInput,
  StatusBadge,
  WilayahCascader,
} from "../components/ui/ConsoleUi";
import { formatDateId, formatRupiah, unwrapList } from "../components/ui/utils";

export default function AdminCharity() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const programsQuery = useQuery({
    queryKey: ["barokahiin", "admin", "programs", statusFilter, page],
    queryFn: () =>
      getAdminPrograms({ status: statusFilter, page, per_page: 20 }),
  });

  const poolBalancesQuery = useQuery({
    queryKey: ["barokahiin", "admin", "pool-balances"],
    queryFn: getAdminPoolBalances,
  });

  const [disbStatusFilter, setDisbStatusFilter] = useState("diajukan");
  const [disbPage, setDisbPage] = useState(1);

  const disbursementsQuery = useQuery({
    queryKey: [
      "barokahiin",
      "admin",
      "disbursements",
      disbStatusFilter,
      disbPage,
    ],
    queryFn: () =>
      getAdminDisbursements({
        status: disbStatusFilter || undefined,
        page: disbPage,
        per_page: 15,
      }),
  });

  const { items: programs, pagination } = unwrapList(programsQuery.data);
  const { items: disbursements, pagination: disbPagination } = unwrapList(
    disbursementsQuery.data,
  );

  // Reject Program or Disbursement dialog
  const [rejectTarget, setRejectTarget] = useState<{
    kind: "program" | "disbursement";
    uuid: string;
    label: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Pool allocation form (POST /admin/pool/allocate)
  const [wilayah, setWilayah] = useState<WilayahValue>(EMPTY_WILAYAH);
  const [programUuid, setProgramUuid] = useState("");
  const [amountIdr, setAmountIdr] = useState("500000");
  const [catatan, setCatatan] = useState("");
  const [allocConfirmOpen, setAllocConfirmOpen] = useState(false);
  const [allocKey, setAllocKey] = useState(() =>
    createIdempotencyKey("pool-alloc"),
  );

  const approvedProgramsQuery = useQuery({
    queryKey: ["barokahiin", "admin", "programs", "approved-for-pool"],
    queryFn: () => getAdminPrograms({ status: "disetujui", per_page: 100 }),
  });

  const approvedPrograms = unwrapList(approvedProgramsQuery.data).items;
  const selectedAllocProgram = approvedPrograms.find(
    (p) => p.uuid === programUuid,
  );

  const approveProgMut = useMutation({
    mutationFn: (uuid: string) => approveAdminProgram(uuid),
    onSuccess: () => {
      toast.success("Program Charity disetujui untuk menerima dana");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const rejectMut = useMutation({
    mutationFn: async (): Promise<unknown> => {
      if (!rejectTarget) throw new Error("Target tidak valid");
      return rejectTarget.kind === "program"
        ? rejectAdminProgram(rejectTarget.uuid, rejectReason.trim())
        : rejectAdminDisbursement(rejectTarget.uuid, rejectReason.trim());
    },
    onSuccess: () => {
      const kind = rejectTarget?.kind;
      setRejectTarget(null);
      setRejectReason("");
      toast.success(
        kind === "program"
          ? "Pengajuan program Charity ditolak"
          : "Pengajuan pencairan dana ditolak",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const allocateMut = useMutation({
    mutationFn: () =>
      allocateAdminPool(
        {
          province_code: wilayah.province_code || undefined,
          regency_code: wilayah.regency_code,
          program_uuid: programUuid.trim(),
          amount_idr: Number(amountIdr) || 0,
          catatan: catatan.trim() || undefined,
        },
        allocKey,
      ),
    onSuccess: () => {
      setAllocConfirmOpen(false);
      setCatatan("");
      setAllocKey(createIdempotencyKey("pool-alloc"));
      toast.success(
        "Dana Kegiatan wilayah berhasil dialokasikan ke Dompet Program",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const approveDisbMut = useMutation({
    mutationFn: (uuid: string) => approveAdminDisbursement(uuid),
    onSuccess: () => {
      toast.success("Pencairan Dompet Program disetujui");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  return (
    <div className="space-y-5">
      {/* Live Programs List (GET /admin/programs) */}
      <ConsolePanel
        icon={HeartHandshake}
        title="Daftar program Charity"
        description="Tinjau pengajuan program, setujui program baru, alokasikan Dana Kegiatan wilayah, dan setujui pengajuan pencairan."
      >
        <div className="mb-4 w-full sm:max-w-60">
          <ConsoleSelect
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: "", label: "Semua status" },
              { value: "diajukan", label: "Diajukan (butuh persetujuan)" },
              { value: "disetujui", label: "Disetujui" },
              { value: "berjalan", label: "Berjalan" },
              { value: "selesai", label: "Selesai" },
              { value: "dilaporkan", label: "Dilaporkan" },
              { value: "ditolak", label: "Ditolak" },
            ]}
          />
        </div>

        {programsQuery.isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : programsQuery.error ? (
          <ErrorBanner
            message={parseBarokahiinError(programsQuery.error).message}
            onRetry={() => void programsQuery.refetch()}
          />
        ) : programs.length === 0 ? (
          <EmptyState
            title="Belum ada program Charity"
            description="Program Charity yang diajukan koordinator wilayah akan tampil di sini."
          />
        ) : (
          <div className="space-y-3">
            {programs.map((prog) => (
              <article
                key={prog.uuid}
                className="rounded-xl border p-4 text-sm"
                style={{ borderColor: "var(--garis)" }}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{prog.judul}</h3>
                      <StatusBadge value={prog.status} />
                    </div>
                    <p
                      className="mt-1 text-xs"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      {prog.coordinator_name ? `${prog.coordinator_name} · ` : ""}
                      {prog.region_name || ""}
                      {prog.periode_mulai
                        ? ` · ${formatDateId(prog.periode_mulai)} – ${formatDateId(prog.periode_selesai)}`
                        : ""}
                    </p>
                    <p
                      className="brk-num mt-1 text-xs font-semibold"
                      style={{ color: "var(--indigo)" }}
                    >
                      Saldo: {formatRupiah(prog.wallet_balance_idr ?? prog.terkumpul_idr)} / Target {formatRupiah(prog.target_idr)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {prog.status === "diajukan" && (
                      <>
                        <button
                          type="button"
                          className="brk-btn brk-btn-daun"
                          disabled={approveProgMut.isPending}
                          onClick={() => approveProgMut.mutate(prog.uuid)}
                        >
                          {approveProgMut.isPending &&
                          approveProgMut.variables === prog.uuid ? (
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                          )}
                          <span>
                            {approveProgMut.isPending &&
                            approveProgMut.variables === prog.uuid
                              ? "Menyetujui..."
                              : "Setujui program"}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="brk-btn brk-btn-danger"
                          onClick={() => {
                            setRejectTarget({
                              kind: "program",
                              uuid: prog.uuid,
                              label: prog.judul,
                            });
                            setRejectReason("");
                          }}
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="brk-btn brk-btn-secondary"
                      onClick={() => setProgramUuid(prog.uuid)}
                    >
                      <Coins className="size-4" aria-hidden="true" />
                      <span>Pilih untuk alokasi</span>
                    </button>
                  </div>
                </div>

                {prog.disbursements && prog.disbursements.length > 0 && (
                  <div
                    className="mt-3 space-y-2 border-t pt-3 text-xs"
                    style={{ borderColor: "var(--garis)" }}
                  >
                    <p className="font-bold" style={{ color: "var(--muted-brk)" }}>
                      Pengajuan pencairan ({prog.disbursements.length})
                    </p>
                    {prog.disbursements.map((d) => (
                      <div
                        key={d.uuid}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5"
                        style={{
                          backgroundColor: "var(--kertas)",
                          borderColor: "var(--garis)",
                        }}
                      >
                        <div>
                          <span className="brk-num font-bold">
                            {formatRupiah(d.jumlah_idr)}
                          </span>{" "}
                          - {d.keperluan} ({d.status})
                        </div>
                        {d.status === "diajukan" && (
                          <button
                            type="button"
                            className="brk-btn brk-btn-primary min-h-8 px-2.5 text-xs"
                            disabled={approveDisbMut.isPending}
                            onClick={() => approveDisbMut.mutate(d.uuid)}
                          >
                            {approveDisbMut.isPending &&
                            approveDisbMut.variables === d.uuid ? (
                              <>
                                <Loader2
                                  className="size-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                                <span>Menyetujui...</span>
                              </>
                            ) : (
                              "Setujui pencairan"
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        <Pager pagination={pagination} onChange={setPage} />
      </ConsolePanel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Allocate regional activity pool */}
        <ConsolePanel
          className="lg:col-span-6"
          icon={Coins}
          title="Alokasi Dana Kegiatan wilayah"
          description="Pindahkan dana dari pool Dana Kegiatan wilayah (30%) ke Dompet Program yang sudah disetujui menggunakan Idempotency-Key."
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!wilayah.regency_code) {
                toast.error("Pilih wilayah pool asal (Provinsi & Kabupaten/Kota).");
                return;
              }
              if (!programUuid.trim() || !amountIdr) {
                toast.error("UUID program tujuan dan nominal wajib diisi.");
                return;
              }
              setAllocKey(createIdempotencyKey("pool-alloc"));
              setAllocConfirmOpen(true);
            }}
          >
            <FieldWrapper label="Wilayah asal pool (Kabupaten / Kota)" required>
              <WilayahCascader
                value={wilayah}
                onChange={setWilayah}
                maxLevel="regency"
              />
            </FieldWrapper>

            <FieldWrapper
              id="alloc-prog"
              label="Program Charity tujuan"
              required
            >
              <ConsoleSelect
                id="alloc-prog"
                value={programUuid}
                onChange={setProgramUuid}
                loading={approvedProgramsQuery.isLoading}
                placeholder="Pilih program yang disetujui"
                options={approvedPrograms.map((p) => ({
                  value: p.uuid,
                  label: p.judul,
                }))}
              />
            </FieldWrapper>

            <FieldWrapper
              id="alloc-amount"
              label="Nominal alokasi (Rp)"
              required
            >
              <RupiahInput
                id="alloc-amount"
                value={amountIdr}
                onChange={setAmountIdr}
                step={10000}
                required
              />
            </FieldWrapper>

            <FieldWrapper id="alloc-note" label="Catatan alokasi">
              <input
                id="alloc-note"
                className="brk-input"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </FieldWrapper>

            <button type="submit" className="brk-btn brk-btn-daun w-full">
              Alokasikan dana ke program
            </button>
          </form>
        </ConsolePanel>

        {/* Pool Balances + Live Disbursements Queue (GET /admin/pool/balances & GET /admin/disbursements) */}
        <div className="space-y-5 lg:col-span-6">
          <ConsolePanel
            icon={Coins}
            title="Saldo Pool Dana Kegiatan"
            description="Saldo global dan pool wilayah yang tersedia sebelum dialokasikan ke Dompet Program."
          >
            {poolBalancesQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : poolBalancesQuery.error ? (
              <ErrorBanner
                message={parseBarokahiinError(poolBalancesQuery.error).message}
                onRetry={() => void poolBalancesQuery.refetch()}
              />
            ) : (
              <div className="space-y-3 text-xs">
                {poolBalancesQuery.data?.global && (
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(poolBalancesQuery.data.global).map(
                      ([key, val]) => (
                        <div
                          key={key}
                          className="rounded-lg border p-2.5"
                          style={{
                            backgroundColor: "var(--kertas)",
                            borderColor: "var(--garis)",
                          }}
                        >
                          <p
                            className="truncate font-semibold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            {key.replaceAll("_", " ")}
                          </p>
                          <p className="brk-num mt-0.5 text-sm font-bold">
                            {formatRupiah(Number(val))}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                )}

                {poolBalancesQuery.data?.regional_pools &&
                  poolBalancesQuery.data.regional_pools.length > 0 && (
                    <div className="space-y-1.5">
                      <p
                        className="font-bold"
                        style={{ color: "var(--muted-brk)" }}
                      >
                        Pool Wilayah
                      </p>
                      <ul className="max-h-40 space-y-1 overflow-y-auto">
                        {poolBalancesQuery.data.regional_pools.map((rp, i) => (
                          <li
                            key={rp.region_id ?? rp.regency_code ?? i}
                            className="flex items-center justify-between rounded-lg border px-2.5 py-1.5"
                            style={{ borderColor: "var(--garis)" }}
                          >
                            <span className="truncate font-medium">
                              {rp.region_name ||
                                rp.nama ||
                                rp.regency_code ||
                                "Wilayah"}
                            </span>
                            <span className="brk-num font-bold">
                              {formatRupiah(rp.balance_idr ?? rp.saldo_idr ?? 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}
          </ConsolePanel>

          <ConsolePanel
            icon={CheckCircle2}
            title="Antrean Pencairan Dompet Program"
            description="Setujui atau tolak pengajuan pencairan dana program oleh koordinator."
            action={
              <div className="w-40">
                <ConsoleSelect
                  value={disbStatusFilter}
                  onChange={(v) => {
                    setDisbStatusFilter(v);
                    setDisbPage(1);
                  }}
                  options={[
                    { value: "", label: "Semua status" },
                    { value: "diajukan", label: "Diajukan" },
                    { value: "disetujui", label: "Disetujui" },
                    { value: "ditolak", label: "Ditolak" },
                  ]}
                />
              </div>
            }
          >
            {disbursementsQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : disbursementsQuery.error ? (
              <ErrorBanner
                message={parseBarokahiinError(disbursementsQuery.error).message}
                onRetry={() => void disbursementsQuery.refetch()}
              />
            ) : disbursements.length === 0 ? (
              <EmptyState
                title="Tidak ada pengajuan pencairan"
                description="Pengajuan pencairan dari koordinator akan tampil di sini."
              />
            ) : (
              <div className="space-y-2.5">
                {disbursements.map((d) => (
                  <div
                    key={d.uuid}
                    className="rounded-xl border p-3 text-xs"
                    style={{ borderColor: "var(--garis)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="brk-num text-sm font-bold">
                        {formatRupiah(d.jumlah_idr)}
                      </span>
                      <StatusBadge value={d.status} />
                    </div>
                    <p className="mt-1 font-semibold">
                      {d.program?.judul || d.program_judul || "Program Charity"}
                    </p>
                    <p
                      className="mt-0.5"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      {d.keperluan}
                    </p>
                    {d.status === "diajukan" && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="brk-btn brk-btn-daun min-h-9 px-3 text-xs"
                          disabled={approveDisbMut.isPending}
                          onClick={() => approveDisbMut.mutate(d.uuid)}
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          className="brk-btn brk-btn-danger min-h-9 px-3 text-xs"
                          onClick={() => {
                            setRejectTarget({
                              kind: "disbursement",
                              uuid: d.uuid,
                              label: `${formatRupiah(d.jumlah_idr)} (${d.program?.judul || d.program_judul || "Pencairan"})`,
                            });
                            setRejectReason("");
                          }}
                        >
                          <XCircle className="size-3.5" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <Pager pagination={disbPagination} onChange={setDisbPage} />
          </ConsolePanel>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title={
          rejectTarget?.kind === "program"
            ? "Tolak pengajuan program Charity"
            : "Tolak pengajuan pencairan dana"
        }
        description={`Berikan alasan penolakan untuk ${rejectTarget?.label || "pengajuan ini"}.`}
        confirmLabel="Tolak pengajuan"
        tone="danger"
        loading={rejectMut.isPending}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (!rejectReason.trim()) {
            toast.error("Alasan penolakan wajib diisi.");
            return;
          }
          rejectMut.mutate();
        }}
      >
        <FieldWrapper id="charity-reject-reason" label="Alasan penolakan" required>
          <textarea
            id="charity-reject-reason"
            className="brk-textarea"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Jelaskan alasan penolakan agar koordinator dapat menindaklanjuti..."
          />
        </FieldWrapper>
      </ConfirmDialog>

      <ConfirmDialog
        open={allocConfirmOpen}
        title="Konfirmasi alokasi Dana Kegiatan"
        description={`Alokasikan ${formatRupiah(Number(amountIdr))} dari pool wilayah ${wilayah.regency_code} ke program "${selectedAllocProgram?.judul || programUuid}".`}
        consequences="Transaksi ini menggunakan Idempotency-Key dan langsung tercatat di ledger."
        confirmLabel="Konfirmasi alokasi"
        tone="daun"
        loading={allocateMut.isPending}
        onCancel={() => setAllocConfirmOpen(false)}
        onConfirm={() => allocateMut.mutate()}
      />
    </div>
  );
}
