import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Download,
  HeartHandshake,
  Landmark,
  Receipt,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  createIdempotencyKey,
  exportConsoleWalletCsv,
  getConsoleKyc,
  getConsolePayouts,
  getConsolePrograms,
  getConsoleWallet,
  getConsoleWalletEntries,
  parseBarokahiinError,
  requestConsolePayout,
  saveConsoleKyc,
  updateWalletCharityShare,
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
import { formatDateId, formatRupiah, unwrapList } from "../components/ui/utils";

export default function CoordinatorWallet() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  // Charity share settings
  const [charityPct, setCharityPct] = useState("0");
  const [charityProgramId, setCharityProgramId] = useState("");

  // Payout modal
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState("100000");
  const [payoutIdempotencyKey, setPayoutIdempotencyKey] = useState(() =>
    createIdempotencyKey("payout"),
  );

  // CSV Export filters
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);

  // Payout history filter & page
  const [payoutStatusFilter, setPayoutStatusFilter] = useState("");
  const [payoutPage, setPayoutPage] = useState(1);

  // Bank Account / KYC form (GET/PUT /console/kyc)
  const [rekeningBank, setRekeningBank] = useState("");
  const [rekeningNo, setRekeningNo] = useState("");
  const [rekeningAtasNama, setRekeningAtasNama] = useState("");
  const [dokumenRef, setDokumenRef] = useState("");
  const [kycCatatan, setKycCatatan] = useState("");

  const walletQuery = useQuery({
    queryKey: ["barokahiin", "console", "wallet"],
    queryFn: getConsoleWallet,
  });

  const kycQuery = useQuery({
    queryKey: ["barokahiin", "console", "kyc"],
    queryFn: getConsoleKyc,
  });

  const payoutsQuery = useQuery({
    queryKey: [
      "barokahiin",
      "console",
      "payouts",
      payoutStatusFilter,
      payoutPage,
    ],
    queryFn: () =>
      getConsolePayouts({
        status: payoutStatusFilter || undefined,
        page: payoutPage,
        per_page: 10,
      }),
  });

  const entriesQuery = useQuery({
    queryKey: ["barokahiin", "console", "wallet-entries", page],
    queryFn: () => getConsoleWalletEntries({ page, per_page: 20 }),
  });

  const programsQuery = useQuery({
    queryKey: ["barokahiin", "console", "programs", "wallet-select"],
    queryFn: () => getConsolePrograms({ per_page: 50 }),
  });

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await exportConsoleWalletCsv({
        from: exportFrom || undefined,
        to: exportTo || undefined,
      });
      toast.success("File mutasi dompet CSV berhasil diunduh");
    } catch (err) {
      toast.error(parseBarokahiinError(err).message);
    } finally {
      setExportingCsv(false);
    }
  };

  useEffect(() => {
    if (!walletQuery.data) return;
    setCharityPct(String(walletQuery.data.charity_share_pct ?? 0));
    if (walletQuery.data.charity_program_id) {
      setCharityProgramId(String(walletQuery.data.charity_program_id));
    }
  }, [walletQuery.data]);

  useEffect(() => {
    if (!kycQuery.data) return;
    setRekeningBank(kycQuery.data.rekening_bank ?? "");
    setRekeningNo(kycQuery.data.rekening_no ?? "");
    setRekeningAtasNama(kycQuery.data.rekening_atas_nama ?? "");
    setDokumenRef(kycQuery.data.dokumen_ref ?? "");
    setKycCatatan(kycQuery.data.catatan ?? "");
  }, [kycQuery.data]);

  const saveKycMut = useMutation({
    mutationFn: () =>
      saveConsoleKyc({
        rekening_bank: rekeningBank.trim(),
        rekening_no: rekeningNo.trim(),
        rekening_atas_nama: rekeningAtasNama.trim(),
        dokumen_ref: dokumenRef.trim() || undefined,
        catatan: kycCatatan.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Data rekening bank dan KYC berhasil disimpan");
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const charityShareMut = useMutation({
    mutationFn: () =>
      updateWalletCharityShare({
        charity_share_pct: Math.min(100, Math.max(0, Number(charityPct) || 0)),
        charity_program_id: charityProgramId
          ? Number(charityProgramId) || charityProgramId
          : null,
      }),
    onSuccess: () => {
      toast.success(
        "Pengaturan alokasi sukarela ke Charity disimpan untuk pesanan berikutnya",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console", "wallet"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  const payoutMut = useMutation({
    mutationFn: () =>
      requestConsolePayout(Number(payoutAmount), payoutIdempotencyKey),
    onSuccess: () => {
      setPayoutOpen(false);
      setPayoutIdempotencyKey(createIdempotencyKey("payout"));
      toast.success(
        "Permintaan penarikan diajukan. Saldo dipindahkan ke Ditahan Penarikan.",
      );
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "console"],
      });
    },
    onError: (err) => toast.error(parseBarokahiinError(err).message),
  });

  if (walletQuery.isLoading) return <LoadingSkeleton rows={4} />;
  if (walletQuery.error) {
    return (
      <ErrorBanner
        message={parseBarokahiinError(walletQuery.error).message}
        onRetry={() => void walletQuery.refetch()}
      />
    );
  }

  const wallet = walletQuery.data;
  const minPayout = wallet?.min_payout_idr ?? 100000;
  const { items: entries, pagination } = unwrapList(entriesQuery.data);
  const { items: payouts, pagination: payoutPagination } = unwrapList(
    payoutsQuery.data,
  );
  const { items: allPrograms } = unwrapList(programsQuery.data);
  const approvedPrograms = allPrograms.filter(
    (p) => p.status === "disetujui" || p.status === "berjalan",
  );
  const hasBankAccount = Boolean(
    wallet?.bank_account_masked ||
      (kycQuery.data?.rekening_bank && kycQuery.data?.rekening_no),
  );

  return (
    <div className="space-y-5">
      {/* Balance cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="brk-card p-5">
          <p className="text-sm font-medium" style={{ color: "var(--muted-brk)" }}>
            Saldo Tersedia
          </p>
          <p
            className="brk-display brk-num mt-2 text-2xl font-bold"
            style={{ color: "var(--daun)" }}
          >
            {formatRupiah(wallet?.available_idr)}
          </p>
          <p className="mt-1.5 text-xs" style={{ color: "var(--muted-brk)" }}>
            Komisi pesanan selesai serta penggantian ongkir dan biaya kemas yang siap ditarik.
          </p>
          <button
            type="button"
            className="brk-btn brk-btn-primary mt-4 w-full"
            disabled={(wallet?.available_idr ?? 0) < minPayout || !hasBankAccount}
            onClick={() => {
              setPayoutAmount(String(Math.max(minPayout, wallet?.available_idr ?? minPayout)));
              setPayoutIdempotencyKey(createIdempotencyKey("payout"));
              setPayoutOpen(true);
            }}
          >
            <ArrowUpRight className="size-4" aria-hidden="true" />
            <span>Ajukan penarikan</span>
          </button>
          <p className="brk-num mt-2 text-xs" style={{ color: "var(--muted-brk)" }}>
            Minimal penarikan: {formatRupiah(minPayout)}
            {!hasBankAccount
              ? " | Lengkapi rekening bank di bawah terlebih dahulu."
              : ""}
          </p>
        </div>

        <div className="brk-card p-5">
          <p className="text-sm font-medium" style={{ color: "var(--muted-brk)" }}>
            Saldo Tertunda
          </p>
          <p className="brk-display brk-num mt-2 text-2xl font-bold">
            {formatRupiah(wallet?.pending_idr)}
          </p>
          <p className="mt-1.5 text-xs" style={{ color: "var(--muted-brk)" }}>
            Komisi dari pesanan berbayar yang menunggu masa jendela komplain 48 jam berakhir.
          </p>
        </div>

        <div className="brk-card p-5">
          <p className="text-sm font-medium" style={{ color: "var(--muted-brk)" }}>
            Ditahan untuk Penarikan
          </p>
          <p
            className="brk-display brk-num mt-2 text-2xl font-bold"
            style={{ color: "var(--indigo)" }}
          >
            {formatRupiah(wallet?.payout_hold_idr)}
          </p>
          <p className="mt-1.5 text-xs" style={{ color: "var(--muted-brk)" }}>
            Dana yang sedang diproses transfer oleh Admin Keuangan ke rekening terverifikasi Anda.
          </p>
        </div>
      </div>

      {/* Rekening Bank & KYC (GET/PUT /console/kyc) */}
      <ConsolePanel
        icon={Landmark}
        title="Rekening Bank & KYC Pencairan"
        description="Simpan rekening atas nama Anda sendiri agar Admin Keuangan dapat mentransfer penarikan saldo."
        action={
          kycQuery.data?.status ? (
            <StatusBadge value={kycQuery.data.status} />
          ) : undefined
        }
      >
        {kycQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : (
          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !rekeningBank.trim() ||
                !rekeningNo.trim() ||
                !rekeningAtasNama.trim()
              ) {
                toast.error(
                  "Nama bank, nomor rekening, dan nama pemilik rekening wajib diisi.",
                );
                return;
              }
              saveKycMut.mutate();
            }}
          >
            <FieldWrapper id="kyc-bank" label="Nama Bank / E-Wallet" required>
              <input
                id="kyc-bank"
                className="brk-input"
                value={rekeningBank}
                onChange={(e) => setRekeningBank(e.target.value)}
                placeholder="Contoh: BSI / BCA / BRI"
                required
              />
            </FieldWrapper>

            <FieldWrapper id="kyc-no" label="Nomor rekening" required>
              <input
                id="kyc-no"
                className="brk-input brk-num"
                value={rekeningNo}
                onChange={(e) => setRekeningNo(e.target.value)}
                placeholder="Contoh: 7123456789"
                required
              />
            </FieldWrapper>

            <FieldWrapper
              id="kyc-holder"
              label="Atas nama rekening"
              required
            >
              <input
                id="kyc-holder"
                className="brk-input"
                value={rekeningAtasNama}
                onChange={(e) => setRekeningAtasNama(e.target.value)}
                placeholder="Sesuai buku tabungan"
                required
              />
            </FieldWrapper>

            <FieldWrapper
              id="kyc-doc"
              label="Referensi dokumen KYC (opsional)"
            >
              <input
                id="kyc-doc"
                className="brk-input"
                value={dokumenRef}
                onChange={(e) => setDokumenRef(e.target.value)}
                placeholder="Contoh: KTP-3273..."
              />
            </FieldWrapper>

            <FieldWrapper id="kyc-note" label="Catatan (opsional)">
              <input
                id="kyc-note"
                className="brk-input"
                value={kycCatatan}
                onChange={(e) => setKycCatatan(e.target.value)}
                placeholder="Rekening aktif untuk pencairan"
              />
            </FieldWrapper>

            <div className="flex items-end">
              <button
                type="submit"
                className="brk-btn brk-btn-primary w-full"
                disabled={saveKycMut.isPending}
              >
                {saveKycMut.isPending
                  ? "Menyimpan..."
                  : "Simpan rekening & KYC"}
              </button>
            </div>
          </form>
        )}
      </ConsolePanel>

      {/* Riwayat Penarikan Dana (GET /console/payouts) */}
      <ConsolePanel
        icon={Wallet}
        title="Riwayat Pengajuan Penarikan Dana"
        description="Pantau status transfer penarikan saldo, referensi bukti transfer, atau alasan penolakan."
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
          <LoadingSkeleton rows={2} />
        ) : payoutsQuery.error ? (
          <ErrorBanner
            message={parseBarokahiinError(payoutsQuery.error).message}
            onRetry={() => void payoutsQuery.refetch()}
          />
        ) : payouts.length === 0 ? (
          <EmptyState
            title="Belum ada pengajuan penarikan"
            description="Riwayat penarikan saldo Anda akan tampil di sini setelah Anda mengajukan penarikan."
          />
        ) : (
          <div className="space-y-2.5">
            {payouts.map((p) => (
              <div
                key={p.uuid}
                className="flex flex-col gap-2 rounded-xl border p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                style={{ borderColor: "var(--garis)" }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="brk-num font-bold">
                      {formatRupiah(p.jumlah_idr)}
                    </span>
                    <StatusBadge value={p.status} />
                  </div>
                  <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
                    Diajukan: {formatDateId(p.created_at)}
                    {p.processed_at
                      ? ` | Diproses: ${formatDateId(p.processed_at)}`
                      : ""}
                  </p>
                  {p.bukti_ref && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: "var(--daun-tua)" }}
                    >
                      Bukti transfer: {p.bukti_ref}
                    </p>
                  )}
                  {p.alasan_tolak && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: "var(--bahaya)" }}
                    >
                      Alasan ditolak: {p.alasan_tolak}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <Pager pagination={payoutPagination} onChange={setPayoutPage} />
      </ConsolePanel>

      {/* Voluntary charity share from commission */}
      <ConsolePanel
        icon={HeartHandshake}
        title="Alokasi sukarela komisi ke Charity"
        description="Anda dapat mengalihkan 0% sampai 100% komisi ke satu program Charity yang disetujui. Pengaturan ini berlaku untuk pesanan berikutnya."
      >
        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            charityShareMut.mutate();
          }}
        >
          <FieldWrapper
            id="wallet-charity-pct"
            label="Persentase komisi ke Charity (%)"
            helper="Bilangan bulat 0 sampai 100."
          >
            <input
              id="wallet-charity-pct"
              type="number"
              min={0}
              max={100}
              className="brk-input brk-num"
              value={charityPct}
              onChange={(e) => setCharityPct(e.target.value)}
            />
          </FieldWrapper>

          <FieldWrapper
            id="wallet-charity-prog"
            label="Program Charity tujuan"
            helper="Pilih program Charity yang disetujui Admin."
          >
            <ConsoleSelect
              id="wallet-charity-prog"
              value={charityProgramId}
              onChange={setCharityProgramId}
              placeholder="Pilih program Charity"
              options={[
                { value: "", label: "Tidak dipilih" },
                ...approvedPrograms.map((p) => ({
                  value: String(p.id ?? p.uuid),
                  label: p.judul,
                })),
              ]}
            />
          </FieldWrapper>

          <button
            type="submit"
            className="brk-btn brk-btn-daun"
            disabled={charityShareMut.isPending}
          >
            {charityShareMut.isPending ? "Menyimpan..." : "Simpan alokasi"}
          </button>
        </form>
      </ConsolePanel>

      {/* Ledger history + Export CSV (WAL-07) */}
      <ConsolePanel
        icon={Receipt}
        title="Riwayat entri dompet (ledger)"
        description="Seluruh pencatatan bersifat immutable. Penggantian ongkir dan biaya kemas tercatat terpisah dari komisi."
      >
        <div
          className="mb-4 flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-end sm:justify-between"
          style={{
            backgroundColor: "var(--kertas)",
            borderColor: "var(--garis)",
          }}
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label
                htmlFor="wallet-export-from"
                className="mb-1 block text-xs font-semibold"
                style={{ color: "var(--muted-brk)" }}
              >
                Dari tanggal
              </label>
              <input
                id="wallet-export-from"
                type="date"
                className="brk-input"
                value={exportFrom}
                onChange={(e) => setExportFrom(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="wallet-export-to"
                className="mb-1 block text-xs font-semibold"
                style={{ color: "var(--muted-brk)" }}
              >
                Sampai tanggal
              </label>
              <input
                id="wallet-export-to"
                type="date"
                className="brk-input"
                value={exportTo}
                onChange={(e) => setExportTo(e.target.value)}
              />
            </div>
          </div>
          <button
            type="button"
            className="brk-btn brk-btn-neutral shrink-0"
            disabled={exportingCsv}
            onClick={() => void handleExportCsv()}
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{exportingCsv ? "Mengunduh..." : "Export CSV Mutasi"}</span>
          </button>
        </div>
        {entriesQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : entriesQuery.error ? (
          <ErrorBanner
            message={parseBarokahiinError(entriesQuery.error).message}
            onRetry={() => void entriesQuery.refetch()}
          />
        ) : entries.length === 0 ? (
          <EmptyState
            title="Belum ada mutasi dompet"
            description="Komisi, penggantian ongkir, dan penarikan Anda akan tercatat di sini."
          />
        ) : (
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
                  <th className="py-3 pr-4">Waktu</th>
                  <th className="py-3 pr-4">Jenis dan keterangan</th>
                  <th className="py-3 pr-4">Bucket</th>
                  <th className="py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, idx) => {
                  const raw = entry as unknown as Record<string, unknown>;
                  const entryLabel = String(
                    entry.jenis ??
                      raw.entry_type ??
                      raw.type ??
                      raw.ref_type ??
                      raw.account_code ??
                      "Mutasi",
                  ).replaceAll("_", " ");
                  const entryBucket = String(
                    entry.bucket ?? raw.account_bucket ?? raw.status ?? "-",
                  );
                  const entryAmount = Number(
                    entry.amount_idr ?? raw.nominal_idr ?? raw.amount ?? 0,
                  );

                  return (
                    <tr
                      key={entry.uuid || entry.id || idx}
                      className="border-b"
                      style={{ borderColor: "var(--garis)" }}
                    >
                      <td
                        className="brk-num whitespace-nowrap py-3 pr-4 text-xs"
                        style={{ color: "var(--muted-brk)" }}
                      >
                        {formatDateId(entry.created_at)}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold capitalize">{entryLabel}</p>
                        {(entry.keterangan || entry.order_code) && (
                          <p
                            className="text-xs"
                            style={{ color: "var(--muted-brk)" }}
                          >
                            {entry.order_code
                              ? `Pesanan ${entry.order_code}`
                              : ""}{" "}
                            {entry.keterangan || ""}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs font-semibold">
                        {entryBucket}
                      </td>
                      <td
                        className="brk-num whitespace-nowrap py-3 text-right font-bold"
                        style={{
                          color:
                            entryAmount >= 0 ? "var(--daun)" : "var(--bahaya)",
                        }}
                      >
                        {formatRupiah(entryAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager pagination={pagination} onChange={setPage} />
      </ConsolePanel>

      <ConfirmDialog
        open={payoutOpen}
        title="Ajukan penarikan saldo"
        description="Dana akan ditransfer manual per batch oleh Admin Keuangan hanya ke rekening terverifikasi atas nama Anda sendiri."
        consequences="Saldo yang diajukan akan langsung dipindahkan ke Ditahan Penarikan sampai Admin Keuangan mengunggah bukti transfer."
        confirmLabel="Konfirmasi penarikan"
        tone="primary"
        loading={payoutMut.isPending}
        onCancel={() => setPayoutOpen(false)}
        onConfirm={() => {
          const amt = Number(payoutAmount) || 0;
          if (amt < minPayout) {
            toast.error(`Minimal penarikan adalah ${formatRupiah(minPayout)}.`);
            return;
          }
          if (amt > (wallet?.available_idr ?? 0)) {
            toast.error("Nominal melebihi saldo Tersedia.");
            return;
          }
          payoutMut.mutate();
        }}
      >
        <div className="space-y-3">
          <FieldWrapper
            id="payout-amount"
            label="Nominal penarikan (Rp)"
            required
            helper={`Saldo Tersedia: ${formatRupiah(wallet?.available_idr)}`}
          >
            <input
              id="payout-amount"
              type="number"
              min={minPayout}
              step={1000}
              className="brk-input brk-num"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
            />
          </FieldWrapper>
          {wallet?.bank_account_masked && (
            <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
              Rekening tujuan: <strong>{wallet.bank_account_masked}</strong>
            </p>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}
