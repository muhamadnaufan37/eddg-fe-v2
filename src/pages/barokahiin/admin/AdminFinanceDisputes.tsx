import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  MessageSquareWarning,
  Scale,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  createAdminLedgerAdjustment,
  createIdempotencyKey,
  decideAdminDispute,
  exportAdminLedgerCsv,
  exportAdminSalesCsv,
  getAdminDisputeDetail,
  getAdminDisputes,
  getAdminLedgerReconciliation,
  getAdminPayouts,
  parseBarokahiinError,
  rejectAdminPayout,
  transferAdminPayout,
  type PayoutRecord,
} from "@/services/barokahiin";
import {
  ConfirmDialog,
  ConsolePanel,
  ConsoleSelect,
  EmptyState,
  ErrorBanner,
  FieldWrapper,
  InfoBanner,
  LoadingSkeleton,
  Pager,
  StatusBadge,
} from "../components/ui/ConsoleUi";
import { formatDateId, formatRupiah, unwrapList } from "../components/ui/utils";
import { openPreviewModal } from "@/utils/previewUtils";

export default function AdminFinanceDisputes({
  initialSubTab = "payouts",
}: {
  initialSubTab?: "payouts" | "ledger" | "disputes";
} = {}) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<"payouts" | "ledger" | "disputes">(
    initialSubTab,
  );

  // Payout modals
  const [transferTarget, setTransferTarget] = useState<PayoutRecord | null>(
    null,
  );
  const [buktiRef, setBuktiRef] = useState("");
  const [rejectTarget, setRejectTarget] = useState<PayoutRecord | null>(null);
  const [rejectAlasan, setRejectAlasan] = useState("");

  // Ledger adjustment
  const [debitAccount, setDebitAccount] = useState("");
  const [creditAccount, setCreditAccount] = useState("");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjAlasan, setAdjAlasan] = useState("");
  const [adjConfirmOpen, setAdjConfirmOpen] = useState(false);
  const [adjKey, setAdjKey] = useState(() => createIdempotencyKey("ledger-adj"));

  // Dispute list & decision form (GET /admin/disputes + POST /admin/disputes/{uuid}/decide)
  const [disputeStatusFilter, setDisputeStatusFilter] = useState("");
  const [disputePage, setDisputePage] = useState(1);
  const [disputeUuid, setDisputeUuid] = useState("");
  const [disputeConfirmOpen, setDisputeConfirmOpen] = useState(false);
  const [putusan, setPutusan] = useState<
    "tolak" | "refund_sebagian" | "refund_penuh"
  >("tolak");
  const [nominalRefund, setNominalRefund] = useState("");
  const [kelalaian, setKelalaian] = useState(false);
  const [biayaRetur, setBiayaRetur] = useState("0");
  const [disputeCatatan, setDisputeCatatan] = useState("");

  // CSV Export filters (WAL-07)
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exportSalesStatus, setExportSalesStatus] = useState("");
  const [exportingType, setExportingType] = useState<"sales" | "ledger" | null>(
    null,
  );

  const [payoutStatusFilter, setPayoutStatusFilter] = useState("");
  const [payoutPage, setPayoutPage] = useState(1);

  const payoutsQuery = useQuery({
    queryKey: [
      "barokahiin",
      "admin",
      "payouts",
      payoutStatusFilter,
      payoutPage,
    ],
    queryFn: () =>
      getAdminPayouts({
        status: payoutStatusFilter || undefined,
        page: payoutPage,
        per_page: 20,
      }),
    enabled: subTab === "payouts",
  });

  const reconQuery = useQuery({
    queryKey: ["barokahiin", "admin", "ledger-reconciliation"],
    queryFn: getAdminLedgerReconciliation,
    enabled: subTab === "ledger",
  });

  const disputesQuery = useQuery({
    queryKey: [
      "barokahiin",
      "admin",
      "disputes",
      disputeStatusFilter,
      disputePage,
    ],
    queryFn: () =>
      getAdminDisputes({
        status: disputeStatusFilter,
        page: disputePage,
        per_page: 20,
      }),
    enabled: subTab === "disputes",
  });

  const disputeDetailQuery = useQuery({
    queryKey: ["barokahiin", "admin", "dispute-detail", disputeUuid],
    queryFn: () => getAdminDisputeDetail(disputeUuid),
    enabled: Boolean(subTab === "disputes" && disputeUuid),
  });

  const handleExport = async (type: "sales" | "ledger") => {
    setExportingType(type);
    try {
      if (type === "sales") {
        await exportAdminSalesCsv({
          from: exportFrom || undefined,
          to: exportTo || undefined,
          status: exportSalesStatus || undefined,
        });
        toast.success("Laporan penjualan CSV berhasil diunduh");
      } else {
        await exportAdminLedgerCsv({
          from: exportFrom || undefined,
          to: exportTo || undefined,
        });
        toast.success("Laporan ledger CSV berhasil diunduh");
      }
    } catch (err) {
      toast.error(parseBarokahiinError(err).message);
    } finally {
      setExportingType(null);
    }
  };

  const transferMut = useMutation({
    mutationFn: () => transferAdminPayout(transferTarget!.uuid, buktiRef.trim()),
    onSuccess: () => {
      setTransferTarget(null);
      setBuktiRef("");
      toast.success("Penarikan ditandai selesai dengan bukti transfer");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const rejectPayoutMut = useMutation({
    mutationFn: () =>
      rejectAdminPayout(rejectTarget!.uuid, rejectAlasan.trim()),
    onSuccess: () => {
      setRejectTarget(null);
      setRejectAlasan("");
      toast.success("Penarikan ditolak dan dana dikembalikan ke saldo Tersedia");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const adjMut = useMutation({
    mutationFn: () =>
      createAdminLedgerAdjustment(
        {
          debit_account: debitAccount.trim(),
          credit_account: creditAccount.trim(),
          amount_idr: Number(adjAmount) || 0,
          alasan: adjAlasan.trim(),
        },
        adjKey,
      ),
    onSuccess: () => {
      setAdjConfirmOpen(false);
      setDebitAccount("");
      setCreditAccount("");
      setAdjAmount("");
      setAdjAlasan("");
      setAdjKey(createIdempotencyKey("ledger-adj"));
      toast.success("Entri koreksi ledger tercatat");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin", "ledger-reconciliation"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const decideMut = useMutation({
    mutationFn: () =>
      decideAdminDispute(disputeUuid.trim(), {
        putusan,
        nominal_refund_idr:
          putusan === "refund_sebagian" || putusan === "refund_penuh"
            ? Number(nominalRefund) || undefined
            : undefined,
        kelalaian_koordinator: kelalaian,
        biaya_retur_idr: Number(biayaRetur) || 0,
        catatan: disputeCatatan.trim() || undefined,
      }),
    onSuccess: () => {
      setDisputeConfirmOpen(false);
      setDisputeUuid("");
      setDisputeCatatan("");
      toast.success("Putusan komplain tercatat");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "admin"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const { items: payouts } = unwrapList(payoutsQuery.data);
  const { items: disputes, pagination: disputePagination } = unwrapList(
    disputesQuery.data,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`brk-btn ${subTab === "payouts" ? "brk-btn-primary" : "brk-btn-secondary"}`}
          onClick={() => setSubTab("payouts")}
        >
          <Wallet className="size-4" aria-hidden="true" />
          <span>Penarikan koordinator</span>
        </button>
        <button
          type="button"
          className={`brk-btn ${subTab === "ledger" ? "brk-btn-primary" : "brk-btn-secondary"}`}
          onClick={() => setSubTab("ledger")}
        >
          <Scale className="size-4" aria-hidden="true" />
          <span>Rekonsiliasi dan koreksi ledger</span>
        </button>
        <button
          type="button"
          className={`brk-btn ${subTab === "disputes" ? "brk-btn-primary" : "brk-btn-secondary"}`}
          onClick={() => setSubTab("disputes")}
        >
          <MessageSquareWarning className="size-4" aria-hidden="true" />
          <span>Putusan komplain</span>
        </button>
      </div>

      {subTab === "payouts" && (
        <ConsolePanel
          icon={Wallet}
          title="Antrean penarikan saldo koordinator"
          description="Verifikasi kesesuaian nama rekening dengan identitas koordinator, lakukan transfer, lalu catat referensi bukti transfer."
          action={
            <div className="w-44">
              <ConsoleSelect
                value={payoutStatusFilter}
                onChange={(v) => {
                  setPayoutStatusFilter(v);
                  setPayoutPage(1);
                }}
                options={[
                  { value: "", label: "Semua status" },
                  { value: "diajukan", label: "Diajukan" },
                  { value: "diproses", label: "Diproses" },
                  { value: "selesai", label: "Selesai / Ditransfer" },
                  { value: "ditolak", label: "Ditolak" },
                ]}
              />
            </div>
          }
        >
          {payoutsQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : payoutsQuery.error ? (
            <ErrorBanner
              message={parseBarokahiinError(payoutsQuery.error).message}
              onRetry={() => void payoutsQuery.refetch()}
            />
          ) : payouts.length === 0 ? (
            <EmptyState
              title="Tidak ada antrean penarikan"
              description="Pengajuan penarikan dari koordinator akan muncul di sini."
            />
          ) : (
            <div className="space-y-3">
              {payouts.map((p) => (
                <article
                  key={p.uuid}
                  className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderColor: "var(--garis)" }}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="brk-display brk-num text-lg font-bold">
                        {formatRupiah(p.jumlah_idr)}
                      </span>
                      <StatusBadge value={p.status} />
                    </div>
                    <p className="mt-1 text-sm font-semibold">
                      {p.coordinator_name || p.coordinator_uuid || "Koordinator"}
                    </p>
                    <p
                      className="text-xs"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      {p.bank_name ? `${p.bank_name}, ` : ""}
                      {p.account_number_masked || "Rekening terverifikasi"}
                      {p.account_holder ? ` a.n. ${p.account_holder}` : ""},{" "}
                      {formatDateId(p.created_at)}
                    </p>
                    {p.bukti_ref && (
                      <p className="mt-1 text-xs font-semibold" style={{ color: "var(--daun)" }}>
                        Bukti transfer: {p.bukti_ref}
                      </p>
                    )}
                  </div>

                  {(p.status === "diajukan" || p.status === "diproses") && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="brk-btn brk-btn-daun"
                        onClick={() => {
                          setTransferTarget(p);
                          setBuktiRef("");
                        }}
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>Catat transfer</span>
                      </button>
                      <button
                        type="button"
                        className="brk-btn brk-btn-danger"
                        onClick={() => {
                          setRejectTarget(p);
                          setRejectAlasan("");
                        }}
                      >
                        <XCircle className="size-4" aria-hidden="true" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
          <Pager
            pagination={unwrapList(payoutsQuery.data).pagination}
            onChange={setPayoutPage}
          />
        </ConsolePanel>
      )}

      {subTab === "ledger" && (
        <div className="space-y-5">
          <ConsolePanel
            icon={Scale}
            title="Rekonsiliasi ledger internal"
            description="Memastikan jumlah seluruh entri ledger berimbang sempurna (total_entries_sum = 0)."
          >
            {reconQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : reconQuery.error ? (
              <ErrorBanner
                message={parseBarokahiinError(reconQuery.error).message}
                onRetry={() => void reconQuery.refetch()}
              />
            ) : reconQuery.data ? (
              <div className="space-y-4">
                <InfoBanner
                  tone={reconQuery.data.balanced ? "success" : "danger"}
                  title={
                    reconQuery.data.balanced
                      ? "Ledger seimbang (balanced = true)"
                      : "Selisih rekonsiliasi terdeteksi"
                  }
                  message={`Total jumlah seluruh entri ledger: ${formatRupiah(reconQuery.data.total_entries_sum)}.`}
                />

                {reconQuery.data.accounts &&
                  reconQuery.data.accounts.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr
                            className="border-b text-xs font-semibold"
                            style={{
                              borderColor: "var(--garis)",
                              color: "var(--muted-brk)",
                            }}
                          >
                            <th className="py-2.5 pr-4">Akun Ledger</th>
                            <th className="py-2.5 text-right">Saldo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reconQuery.data.accounts.map((acc) => (
                            <tr
                              key={acc.account}
                              className="border-b"
                              style={{ borderColor: "var(--garis)" }}
                            >
                              <td className="py-2.5 pr-4 font-semibold">
                                {acc.account}
                              </td>
                              <td className="brk-num py-2.5 text-right font-bold">
                                {formatRupiah(acc.balance_idr)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </div>
            ) : null}
          </ConsolePanel>

          <ConsolePanel
            icon={Download}
            title="Export laporan keuangan CSV (WAL-07)"
            description="Unduh laporan penjualan dan laporan entri ledger dalam format CSV untuk rekonsiliasi dan audit keuangan."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FieldWrapper id="adm-exp-from" label="Dari tanggal">
                <input
                  id="adm-exp-from"
                  type="date"
                  className="brk-input"
                  value={exportFrom}
                  onChange={(e) => setExportFrom(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper id="adm-exp-to" label="Sampai tanggal">
                <input
                  id="adm-exp-to"
                  type="date"
                  className="brk-input"
                  value={exportTo}
                  onChange={(e) => setExportTo(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper
                id="adm-exp-status"
                label="Filter status (khusus penjualan)"
              >
                <ConsoleSelect
                  id="adm-exp-status"
                  value={exportSalesStatus}
                  onChange={setExportSalesStatus}
                  options={[
                    { value: "", label: "Semua status" },
                    { value: "dibayar", label: "Dibayar" },
                    { value: "disiapkan", label: "Disiapkan" },
                    { value: "dikirim", label: "Dikirim" },
                    { value: "diterima", label: "Diterima" },
                    { value: "selesai", label: "Selesai" },
                    { value: "refund", label: "Refund" },
                  ]}
                />
              </FieldWrapper>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="brk-btn brk-btn-primary"
                disabled={exportingType !== null}
                onClick={() => void handleExport("sales")}
              >
                <Download className="size-4" aria-hidden="true" />
                <span>
                  {exportingType === "sales"
                    ? "Mengunduh..."
                    : "Export Penjualan CSV"}
                </span>
              </button>
              <button
                type="button"
                className="brk-btn brk-btn-neutral"
                disabled={exportingType !== null}
                onClick={() => void handleExport("ledger")}
              >
                <Download className="size-4" aria-hidden="true" />
                <span>
                  {exportingType === "ledger"
                    ? "Mengunduh..."
                    : "Export Ledger CSV"}
                </span>
              </button>
            </div>
          </ConsolePanel>

          <ConsolePanel
            icon={Scale}
            title="Entri koreksi ledger (immutable)"
            description="Ledger tidak pernah dihapus atau diubah. Gunakan entri koreksi berpasangan (debit dan kredit) dengan alasan wajib dan Idempotency-Key."
          >
            <form
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !debitAccount.trim() ||
                  !creditAccount.trim() ||
                  !adjAmount ||
                  !adjAlasan.trim()
                ) {
                  toast.error("Seluruh kolom koreksi ledger wajib diisi.");
                  return;
                }
                setAdjKey(createIdempotencyKey("ledger-adj"));
                setAdjConfirmOpen(true);
              }}
            >
              <FieldWrapper id="adj-debit" label="Akun Debit" required>
                {reconQuery.data?.accounts &&
                reconQuery.data.accounts.length > 0 ? (
                  <ConsoleSelect
                    id="adj-debit"
                    value={debitAccount}
                    onChange={setDebitAccount}
                    placeholder="Pilih akun debit..."
                    options={[
                      { value: "", label: "Pilih akun debit..." },
                      ...reconQuery.data.accounts.map((acc) => ({
                        value: acc.account,
                        label: `${acc.account} (${formatRupiah(acc.balance_idr)})`,
                      })),
                    ]}
                  />
                ) : (
                  <input
                    id="adj-debit"
                    className="brk-input"
                    value={debitAccount}
                    onChange={(e) => setDebitAccount(e.target.value)}
                    placeholder="Contoh: PLATFORM_OPERATIONAL"
                    required
                  />
                )}
              </FieldWrapper>

              <FieldWrapper id="adj-credit" label="Akun Kredit" required>
                {reconQuery.data?.accounts &&
                reconQuery.data.accounts.length > 0 ? (
                  <ConsoleSelect
                    id="adj-credit"
                    value={creditAccount}
                    onChange={setCreditAccount}
                    placeholder="Pilih akun kredit..."
                    options={[
                      { value: "", label: "Pilih akun kredit..." },
                      ...reconQuery.data.accounts.map((acc) => ({
                        value: acc.account,
                        label: `${acc.account} (${formatRupiah(acc.balance_idr)})`,
                      })),
                    ]}
                  />
                ) : (
                  <input
                    id="adj-credit"
                    className="brk-input"
                    value={creditAccount}
                    onChange={(e) => setCreditAccount(e.target.value)}
                    placeholder="Contoh: GUARANTEE_FUND"
                    required
                  />
                )}
              </FieldWrapper>

              <FieldWrapper
                id="adj-amount"
                label="Nominal koreksi (Rp, bilangan bulat)"
                required
              >
                <input
                  id="adj-amount"
                  type="number"
                  min={1}
                  className="brk-input brk-num"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  required
                />
              </FieldWrapper>

              <FieldWrapper id="adj-alasan" label="Alasan koreksi (wajib)" required>
                <input
                  id="adj-alasan"
                  className="brk-input"
                  value={adjAlasan}
                  onChange={(e) => setAdjAlasan(e.target.value)}
                  placeholder="Jelaskan dasar audit koreksi ini"
                  required
                />
              </FieldWrapper>

              <div className="sm:col-span-2">
                <button type="submit" className="brk-btn brk-btn-primary">
                  Tinjau dan catat koreksi ledger
                </button>
              </div>
            </form>
          </ConsolePanel>
        </div>
      )}

      {subTab === "disputes" && (
        <div className="space-y-5">
          <ConsolePanel
            icon={MessageSquareWarning}
            title="Daftar komplain pembeli"
            description="Tinjau komplain yang masuk dan pilih salah satu untuk menetapkan putusan Admin."
          >
            <div className="mb-4 w-full sm:max-w-60">
              <ConsoleSelect
                value={disputeStatusFilter}
                onChange={(v) => {
                  setDisputeStatusFilter(v);
                  setDisputePage(1);
                }}
                options={[
                  { value: "", label: "Semua status" },
                  { value: "dibuka", label: "Dibuka" },
                  { value: "ditanggapi", label: "Ditanggapi" },
                  { value: "diputus", label: "Diputus" },
                  { value: "selesai", label: "Selesai" },
                ]}
              />
            </div>

            {disputesQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : disputesQuery.error ? (
              <ErrorBanner
                message={parseBarokahiinError(disputesQuery.error).message}
                onRetry={() => void disputesQuery.refetch()}
              />
            ) : disputes.length === 0 ? (
              <EmptyState
                title="Tidak ada komplain"
                description="Komplain pembeli yang memerlukan putusan Admin akan tampil di sini."
              />
            ) : (
              <div className="space-y-3">
                {disputes.map((d) => {
                  const selected = disputeUuid === d.uuid;
                  return (
                    <article
                      key={d.uuid}
                      className="rounded-xl border p-4"
                      style={{
                        borderColor: selected ? "var(--indigo)" : "var(--garis)",
                        backgroundColor: selected
                          ? "var(--indigo-muda)"
                          : "var(--putih)",
                      }}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="brk-num text-sm font-bold">
                              {d.order_code || d.order?.kode_pesanan || d.uuid}
                            </span>
                            <StatusBadge value={d.status} />
                          </div>
                          <p className="mt-1 text-sm font-semibold">
                            Alasan: {d.alasan}
                          </p>
                          {(d.buyer_name || d.store_name || d.order?.store?.nama) && (
                            <p
                              className="mt-0.5 text-xs"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              {d.buyer_name ? `Pembeli: ${d.buyer_name}` : ""}
                              {d.buyer_name && (d.store_name || d.order?.store?.nama)
                                ? " · "
                                : ""}
                              {d.store_name || d.order?.store?.nama
                                ? `Toko: ${d.store_name || d.order?.store?.nama}`
                                : ""}
                            </p>
                          )}
                          {d.keterangan && (
                            <p
                              className="mt-0.5 text-xs"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              {d.keterangan}
                            </p>
                          )}
                          <p
                            className="mt-1 text-xs"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Dibuka {formatDateId(d.dibuka_pada || d.created_at)}
                            {d.putusan
                              ? ` | Putusan: ${d.putusan.replaceAll("_", " ")}`
                              : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={
                            d.status === "diputus" || d.status === "selesai"
                          }
                          className={`brk-btn shrink-0 ${selected ? "brk-btn-primary" : "brk-btn-secondary"}`}
                          onClick={() => setDisputeUuid(d.uuid)}
                        >
                          {d.status === "diputus" || d.status === "selesai"
                            ? "Sudah diputus"
                            : selected
                              ? "Sedang dipilih"
                              : "Pilih untuk putusan"}
                        </button>
                      </div>

                      {d.media && d.media.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {d.media.map((m, idx) => (
                            <button
                              key={m.uuid || `dm-${idx}`}
                              type="button"
                              onClick={() => openPreviewModal(m.url)}
                              aria-label={`Lihat bukti komplain ${idx + 1}`}
                              className="overflow-hidden rounded-lg border"
                              style={{ borderColor: "var(--garis)" }}
                            >
                              <img
                                src={m.thumbnail_url || m.url}
                                alt={m.alt || `Bukti komplain ${idx + 1}`}
                                className="size-16 object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {d.messages && d.messages.length > 0 && (
                        <div
                          className="mt-3 space-y-1.5 border-t pt-2.5 text-xs"
                          style={{ borderColor: "var(--garis)" }}
                        >
                          <p
                            className="font-bold"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            Percakapan ({d.messages.length})
                          </p>
                          {d.messages.map((msg, idx) => (
                            <div
                              key={msg.id ?? `msg-${idx}`}
                              className="rounded-lg border px-2.5 py-2"
                              style={{
                                backgroundColor: "var(--kertas)",
                                borderColor: "var(--garis)",
                              }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold capitalize">
                                  {msg.sender?.nama ||
                                    msg.sender_name ||
                                    msg.sender_role ||
                                    "Pengguna"}
                                </span>
                                <span style={{ color: "var(--muted-brk)" }}>
                                  {formatDateId(msg.created_at)}
                                </span>
                              </div>
                              <p className="mt-1">{msg.pesan}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            <Pager pagination={disputePagination} onChange={setDisputePage} />
          </ConsolePanel>

          <ConsolePanel
            icon={MessageSquareWarning}
            title="Tetapkan putusan komplain"
          description="Pilih salah satu komplain dari daftar di atas untuk menetapkan putusan tolak, refund sebagian, atau refund penuh. Biaya retur karena kelalaian koordinator dipotong dari komisi barang tersebut."
        >
          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!disputeUuid.trim()) {
                toast.error("Pilih komplain dari daftar di atas terlebih dahulu.");
                return;
              }
              if (
                putusan === "refund_sebagian" &&
                (!nominalRefund || Number(nominalRefund) <= 0)
              ) {
                toast.error("Nominal refund sebagian wajib diisi lebih dari Rp 0.");
                return;
              }
              setDisputeConfirmOpen(true);
            }}
          >
            <div className="sm:col-span-2 space-y-3">
              {disputeUuid ? (
                <>
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--indigo-muda)",
                      borderColor: "var(--indigo)",
                      color: "var(--indigo)",
                    }}
                  >
                    <span className="font-semibold">
                      Komplain terpilih:{" "}
                      {disputeDetailQuery.data?.order?.kode_pesanan ||
                        disputes.find((d) => d.uuid === disputeUuid)
                          ?.order_code ||
                        disputeUuid.slice(0, 8)}
                    </span>
                    <button
                      type="button"
                      className="underline"
                      onClick={() => setDisputeUuid("")}
                    >
                      Ganti pilihan
                    </button>
                  </div>

                  {disputeDetailQuery.isLoading ? (
                    <LoadingSkeleton rows={2} />
                  ) : disputeDetailQuery.data ? (
                    <div
                      className="space-y-3 rounded-xl border p-3.5 text-xs"
                      style={{
                        backgroundColor: "var(--kertas)",
                        borderColor: "var(--garis)",
                      }}
                    >
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {disputeDetailQuery.data.order?.total_idr !==
                          undefined && (
                          <span>
                            Total pesanan:{" "}
                            <strong className="brk-num">
                              {formatRupiah(
                                disputeDetailQuery.data.order.total_idr,
                              )}
                            </strong>
                          </span>
                        )}
                        {(disputeDetailQuery.data.buyer?.nama_lengkap ||
                          disputeDetailQuery.data.buyer?.nama) && (
                          <span>
                            Pembeli:{" "}
                            <strong>
                              {disputeDetailQuery.data.buyer.nama_lengkap ||
                                disputeDetailQuery.data.buyer.nama}
                            </strong>
                          </span>
                        )}
                        {(disputeDetailQuery.data.coordinator?.nama ||
                          disputeDetailQuery.data.coordinator?.user
                            ?.nama_lengkap) && (
                          <span>
                            Koordinator:{" "}
                            <strong>
                              {disputeDetailQuery.data.coordinator.nama ||
                                disputeDetailQuery.data.coordinator.user
                                  ?.nama_lengkap}
                            </strong>
                          </span>
                        )}
                      </div>

                      {(() => {
                        const proofs = [
                          ...(disputeDetailQuery.data.evidence_media ?? []),
                          ...(disputeDetailQuery.data.media ?? []),
                          ...(disputeDetailQuery.data.bukti_kemas_media
                            ? [disputeDetailQuery.data.bukti_kemas_media]
                            : []),
                        ];
                        if (proofs.length === 0) return null;
                        return (
                          <div className="flex flex-wrap gap-2">
                            {proofs.map((m, idx) => (
                              <button
                                key={m.uuid || `ddm-${idx}`}
                                type="button"
                                onClick={() => openPreviewModal(m.url)}
                                className="overflow-hidden rounded-lg border"
                                style={{ borderColor: "var(--garis)" }}
                              >
                                <img
                                  src={m.thumbnail_url || m.url}
                                  alt={m.alt || `Bukti ${idx + 1}`}
                                  className="size-16 object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        );
                      })()}

                      {disputeDetailQuery.data.messages &&
                        disputeDetailQuery.data.messages.length > 0 && (
                          <div className="space-y-1.5">
                            <p
                              className="font-bold"
                              style={{ color: "var(--muted-brk)" }}
                            >
                              Kronologi percakapan (
                              {disputeDetailQuery.data.messages.length})
                            </p>
                            {disputeDetailQuery.data.messages.map((msg, i) => (
                              <div
                                key={msg.id ?? `ddmsg-${i}`}
                                className="rounded-lg border px-2.5 py-2"
                                style={{
                                  backgroundColor: "var(--putih)",
                                  borderColor: "var(--garis)",
                                }}
                              >
                                <div className="flex justify-between gap-2">
                                  <span className="font-bold capitalize">
                                    {msg.sender_name || msg.sender_role}
                                  </span>
                                  <span style={{ color: "var(--muted-brk)" }}>
                                    {formatDateId(msg.created_at)}
                                  </span>
                                </div>
                                <p className="mt-1">{msg.pesan}</p>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-xs italic" style={{ color: "var(--muted-brk)" }}>
                  Belum ada komplain yang dipilih. Klik <strong>Pilih untuk putusan</strong> pada daftar komplain di atas.
                </p>
              )}
            </div>

            <FieldWrapper id="dsp-putusan" label="Putusan Admin" required>
              <ConsoleSelect
                id="dsp-putusan"
                value={putusan}
                onChange={(v) =>
                  setPutusan(
                    v as "tolak" | "refund_sebagian" | "refund_penuh",
                  )
                }
                options={[
                  { value: "tolak", label: "Tolak komplain (pesanan selesai)" },
                  { value: "refund_sebagian", label: "Refund sebagian" },
                  { value: "refund_penuh", label: "Refund penuh (+ retur barang)" },
                ]}
              />
            </FieldWrapper>

            {(putusan === "refund_sebagian" || putusan === "refund_penuh") && (
              <FieldWrapper id="dsp-nominal" label="Nominal refund (Rp)">
                <input
                  id="dsp-nominal"
                  type="number"
                  className="brk-input brk-num"
                  value={nominalRefund}
                  onChange={(e) => setNominalRefund(e.target.value)}
                />
              </FieldWrapper>
            )}

            <FieldWrapper id="dsp-retur" label="Biaya retur (Rp)">
              <input
                id="dsp-retur"
                type="number"
                className="brk-input brk-num"
                value={biayaRetur}
                onChange={(e) => setBiayaRetur(e.target.value)}
              />
            </FieldWrapper>

            <div className="sm:col-span-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={kelalaian}
                  onChange={(e) => setKelalaian(e.target.checked)}
                  className="size-4"
                />
                <span>
                  Terdapat kelalaian koordinator (potong komisi dan biaya retur)
                </span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <FieldWrapper id="dsp-catatan" label="Catatan putusan">
                <textarea
                  id="dsp-catatan"
                  className="brk-textarea"
                  value={disputeCatatan}
                  onChange={(e) => setDisputeCatatan(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <div className="sm:col-span-2">
              <button type="submit" className="brk-btn brk-btn-primary">
                Tinjau dan tetapkan putusan
              </button>
            </div>
          </form>
        </ConsolePanel>
        </div>
      )}

      {/* Payout transfer modal */}
      <ConfirmDialog
        open={Boolean(transferTarget)}
        title="Catat transfer penarikan selesai"
        description={`Konfirmasi transfer sebesar ${formatRupiah(transferTarget?.jumlah_idr)} untuk ${transferTarget?.coordinator_name || "koordinator"}.`}
        consequences="Saldo Ditahan Penarikan akan didebit permanen dan penarikan ditandai selesai."
        confirmLabel="Tandai sudah ditransfer"
        tone="daun"
        loading={transferMut.isPending}
        onCancel={() => setTransferTarget(null)}
        onConfirm={() => {
          if (!buktiRef.trim()) {
            toast.error("Referensi bukti transfer wajib diisi.");
            return;
          }
          transferMut.mutate();
        }}
      >
        <FieldWrapper
          id="payout-bukti"
          label="Nomor referensi atau bukti transfer"
          required
        >
          <input
            id="payout-bukti"
            className="brk-input"
            value={buktiRef}
            onChange={(e) => setBuktiRef(e.target.value)}
            placeholder="Contoh: TRF-BCA-20261123-0042"
          />
        </FieldWrapper>
      </ConfirmDialog>

      {/* Payout reject modal */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Tolak permintaan penarikan"
        description="Dana akan dikembalikan dari Ditahan Penarikan ke saldo Tersedia koordinator."
        confirmLabel="Tolak penarikan"
        tone="danger"
        loading={rejectPayoutMut.isPending}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (!rejectAlasan.trim()) {
            toast.error("Alasan penolakan wajib diisi.");
            return;
          }
          rejectPayoutMut.mutate();
        }}
      >
        <FieldWrapper id="payout-rej-alasan" label="Alasan penolakan" required>
          <textarea
            id="payout-rej-alasan"
            className="brk-textarea"
            value={rejectAlasan}
            onChange={(e) => setRejectAlasan(e.target.value)}
          />
        </FieldWrapper>
      </ConfirmDialog>

      {/* Ledger adjustment confirm */}
      <ConfirmDialog
        open={adjConfirmOpen}
        title="Konfirmasi entri koreksi ledger"
        description={`Debit ${debitAccount} dan Kredit ${creditAccount} sebesar ${formatRupiah(Number(adjAmount))}.`}
        consequences="Entri koreksi bersifat immutable dan akan tercatat di Audit Log beserta alasan Anda."
        confirmLabel="Catat koreksi"
        tone="danger"
        loading={adjMut.isPending}
        onCancel={() => setAdjConfirmOpen(false)}
        onConfirm={() => adjMut.mutate()}
      />

      {/* Dispute decide confirm */}
      <ConfirmDialog
        open={disputeConfirmOpen}
        title={`Konfirmasi putusan komplain`}
        description={`Tetapkan putusan "${putusan.replaceAll("_", " ")}" untuk komplain UUID ${disputeUuid}.`}
        consequences="Putusan refund akan membuat entri lawan atau koreksi negatif pada dompet koordinator sesuai ketentuan PRD 8.7."
        confirmLabel="Tetapkan putusan"
        tone="primary"
        loading={decideMut.isPending}
        onCancel={() => setDisputeConfirmOpen(false)}
        onConfirm={() => decideMut.mutate()}
      />
    </div>
  );
}
