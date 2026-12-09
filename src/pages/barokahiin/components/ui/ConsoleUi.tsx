import { useEffect, type ComponentType, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  Hourglass,
  Info,
  Package,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ReactSelect from "react-select";
import {
  getWilayahDistricts,
  getWilayahFilters,
  getWilayahProvinces,
  getWilayahRegencies,
  getWilayahVillages,
  type ItemGrade,
  type PaginationMeta,
  type StoreReadiness,
  type WilayahValue,
} from "@/services/barokahiin";
import { GRADE_GUIDELINES, formatRupiah } from "./utils";

interface BadgeStyle {
  bg: string;
  text: string;
  border: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const STATUS_MAP: Record<string, BadgeStyle> = {
  aktif: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Aktif",
    icon: CheckCircle2,
  },
  terverifikasi: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Terverifikasi",
    icon: ShieldCheck,
  },
  terbit: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Terbit",
    icon: CheckCircle2,
  },
  selesai: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Selesai",
    icon: CheckCircle2,
  },
  dilaporkan: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Dilaporkan",
    icon: CheckCircle2,
  },
  disetujui: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Disetujui",
    icon: CheckCircle2,
  },
  berjalan: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Berjalan",
    icon: Clock,
  },
  dibayar: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Dibayar",
    icon: CheckCircle2,
  },
  disiapkan: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Disiapkan",
    icon: Package,
  },
  siap_diambil: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Siap diambil",
    icon: Package,
  },
  dikirim: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Dikirim",
    icon: Truck,
  },
  diterima: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Diterima",
    icon: CheckCircle2,
  },
  menunggu_review: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Menunggu review",
    icon: Hourglass,
  },
  diajukan: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Diajukan",
    icon: Hourglass,
  },
  dalam_verifikasi: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Dalam verifikasi",
    icon: Clock,
  },
  perlu_revisi: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Perlu revisi",
    icon: AlertTriangle,
  },
  perlu_perbaikan: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Perlu perbaikan",
    icon: AlertTriangle,
  },
  draft: {
    bg: "var(--kertas)",
    text: "var(--muted-brk)",
    border: "var(--garis-kuat)",
    label: "Draf",
    icon: FileEdit,
  },
  dijeda: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Dijeda",
    icon: PauseCircle,
  },
  ditahan: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Ditahan",
    icon: Clock,
  },
  terjual: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Terjual",
    icon: CheckCircle2,
  },
  ditarik: {
    bg: "var(--kertas)",
    text: "var(--muted-brk)",
    border: "var(--garis-kuat)",
    label: "Ditarik",
    icon: Ban,
  },
  disalurkan: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Disalurkan",
    icon: CheckCircle2,
  },
  ditolak: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Ditolak",
    icon: Ban,
  },
  dibatasi: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Dibatasi",
    icon: ShieldAlert,
  },
  ditangguhkan: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Ditangguhkan",
    icon: ShieldAlert,
  },
  ditutup: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Ditutup",
    icon: Ban,
  },
  komplain: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Komplain",
    icon: AlertCircle,
  },
  refund: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Refund",
    icon: AlertCircle,
  },
  dibatalkan_refund: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Batal dan refund",
    icon: Ban,
  },
  ringan: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Sanksi ringan",
    icon: AlertTriangle,
  },
  sedang: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Sanksi sedang",
    icon: ShieldAlert,
  },
  berat: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Sanksi berat",
    icon: Ban,
  },
  diverifikasi: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Diverifikasi",
    icon: CheckCircle2,
  },
  dicabut: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Dicabut",
    icon: Ban,
  },
  dijadwalkan: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Dijadwalkan",
    icon: Clock,
  },
  diambil: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Sudah diambil",
    icon: CheckCircle2,
  },
  dibatalkan: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Dibatalkan",
    icon: Ban,
  },
  terbuka: {
    bg: "var(--kunyit-muda)",
    text: "var(--peringatan-teks)",
    border: "var(--kunyit)",
    label: "Terbuka",
    icon: AlertTriangle,
  },
  ditanggapi: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Ditanggapi",
    icon: Info,
  },
  diputus: {
    bg: "var(--daun-muda)",
    text: "var(--daun-tua)",
    border: "var(--daun)",
    label: "Diputus",
    icon: CheckCircle2,
  },
  diproses: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Diproses",
    icon: Clock,
  },
  diumumkan: {
    bg: "var(--indigo-muda)",
    text: "var(--indigo)",
    border: "var(--indigo)",
    label: "Diumumkan",
    icon: Info,
  },
  arsip: {
    bg: "var(--kertas)",
    text: "var(--muted-brk)",
    border: "var(--garis-kuat)",
    label: "Arsip",
    icon: Clock,
  },
  nonaktif: {
    bg: "var(--kertas)",
    text: "var(--muted-brk)",
    border: "var(--garis-kuat)",
    label: "Nonaktif",
    icon: Ban,
  },
  terlarang: {
    bg: "var(--bahaya-muda)",
    text: "var(--bahaya)",
    border: "var(--bahaya)",
    label: "Terlarang",
    icon: Ban,
  },
};

export function StatusBadge({ value }: { value?: string | null }) {
  const key = (value ?? "").toLowerCase();
  const cfg = STATUS_MAP[key] ?? {
    bg: "var(--kertas)",
    text: "var(--muted-brk)",
    border: "var(--garis-kuat)",
    label: value ? value.replaceAll("_", " ") : "Belum diatur",
    icon: Info,
  };
  const Icon = cfg.icon;

  return (
    <Badge
      variant="outline"
      className="gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.text,
        borderColor: cfg.border,
      }}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function GradeBadge({ grade }: { grade?: ItemGrade | string | null }) {
  if (!grade || !(grade in GRADE_GUIDELINES)) return null;
  const g = grade as ItemGrade;
  return (
    <Badge
      variant="outline"
      className="gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: "var(--indigo-muda)",
        color: "var(--indigo)",
        borderColor: "var(--garis)",
      }}
    >
      <Award className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{GRADE_GUIDELINES[g].label}</span>
    </Badge>
  );
}

export function LevelBadge({ level }: { level?: number | null }) {
  const lvl = level === 3 ? 3 : level === 2 ? 2 : 1;
  const labels: Record<1 | 2 | 3, string> = {
    1: "Level 1, Baru",
    2: "Level 2, Terpercaya",
    3: "Level 3, Utama",
  };
  return (
    <Badge
      variant="outline"
      className="gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: lvl === 3 ? "var(--daun-muda)" : "var(--indigo-muda)",
        color: lvl === 3 ? "var(--daun-tua)" : "var(--indigo)",
        borderColor: lvl === 3 ? "var(--daun)" : "var(--indigo)",
      }}
    >
      <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{labels[lvl]}</span>
    </Badge>
  );
}

export function SlaBadge({ hoursRemaining }: { hoursRemaining?: number | null }) {
  if (hoursRemaining === null || hoursRemaining === undefined) return null;
  const overdue = hoursRemaining <= 0;
  const urgent = hoursRemaining > 0 && hoursRemaining <= 12;

  return (
    <Badge
      variant="outline"
      className="brk-num gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: overdue
          ? "var(--bahaya-muda)"
          : urgent
            ? "var(--kunyit-muda)"
            : "var(--daun-muda)",
        color: overdue
          ? "var(--bahaya)"
          : urgent
            ? "var(--peringatan-teks)"
            : "var(--daun-tua)",
        borderColor: overdue
          ? "var(--bahaya)"
          : urgent
            ? "var(--kunyit)"
            : "var(--daun)",
      }}
    >
      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
      <span>
        {overdue
          ? `Lewat SLA ${Math.abs(hoursRemaining)} jam`
          : `Sisa ${hoursRemaining} jam`}
      </span>
    </Badge>
  );
}

export function ConsolePanel({
  title,
  description,
  icon: Icon,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`brk-card overflow-hidden shadow-none ${className}`}>
      <CardHeader
        className="flex flex-col gap-3 space-y-0 border-b px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
        style={{ borderColor: "var(--garis)" }}
      >
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span
              className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--indigo-muda)",
                color: "var(--indigo)",
              }}
            >
              <Icon className="size-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <CardTitle
              className="brk-display text-lg font-bold leading-snug"
              style={{ color: "var(--tinta)" }}
            >
              {title}
            </CardTitle>
            {description && (
              <CardDescription
                className="mt-1 max-w-[68ch] text-sm"
                style={{ color: "var(--muted-brk)" }}
              >
                {description}
              </CardDescription>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardHeader>
      <CardContent className="p-4 sm:p-6">{children}</CardContent>
    </Card>
  );
}

export function FieldWrapper({
  id,
  label,
  required,
  helper,
  error,
  children,
}: {
  id?: string;
  label: string;
  required?: boolean;
  helper?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={id}
        className="block text-sm font-semibold"
        style={{ color: "var(--tinta)" }}
      >
        {label}
        {required && (
          <span className="ml-1" style={{ color: "var(--bahaya)" }}>
            *
          </span>
        )}
      </Label>
      {children}
      {helper && !error && (
        <p className="text-xs" style={{ color: "var(--muted-brk)" }}>
          {helper}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium"
          style={{ color: "var(--bahaya)" }}
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
      style={{
        backgroundColor: "var(--bahaya-muda)",
        borderColor: "var(--bahaya)",
        color: "var(--bahaya)",
      }}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="font-medium">{message}</p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          className="brk-btn brk-btn-secondary shrink-0"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>Muat ulang</span>
        </Button>
      )}
    </div>
  );
}

export function InfoBanner({
  tone = "warning",
  title,
  message,
  action,
}: {
  tone?: "warning" | "info" | "success" | "danger";
  title: string;
  message: string;
  action?: ReactNode;
}) {
  const palette = {
    warning: {
      bg: "var(--kunyit-muda)",
      border: "var(--kunyit)",
      text: "var(--peringatan-teks)",
      icon: AlertTriangle,
    },
    info: {
      bg: "var(--indigo-muda)",
      border: "var(--indigo)",
      text: "var(--indigo)",
      icon: Info,
    },
    success: {
      bg: "var(--daun-muda)",
      border: "var(--daun)",
      text: "var(--daun-tua)",
      icon: CheckCircle2,
    },
    danger: {
      bg: "var(--bahaya-muda)",
      border: "var(--bahaya)",
      text: "var(--bahaya)",
      icon: ShieldAlert,
    },
  }[tone];
  const Icon = palette.icon;

  return (
    <div
      className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-bold">{title}</p>
          <p className="mt-0.5 text-sm">{message}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const READINESS_LABELS: Record<string, string> = {
  STORE_NOT_CREATED:
    "Buat profil toko terlebih dahulu melalui formulir Profil Toko.",
  STORE_ADDRESS_MISSING:
    "Isi dan ajukan alamat toko (titik ambil) untuk verifikasi V1 sampai V8.",
  STORE_ADDRESS_NOT_VERIFIED:
    "Alamat toko sudah diajukan, menunggu verifikasi V1 sampai V8 oleh Admin.",
  STORE_NOT_ACTIVE:
    "Toko masih menunggu moderasi atau belum berstatus aktif.",
  COORDINATOR_NOT_VERIFIED:
    "Menunggu Admin memverifikasi akun Koordinator Anda.",
  COORDINATOR_REGION_MISSING:
    "Menunggu Admin menetapkan wilayah cakupan penugasan Koordinator Anda.",
};

export function StoreReadinessBanner({
  readiness,
  onGoToStore,
}: {
  readiness?: StoreReadiness | null;
  onGoToStore?: () => void;
}) {
  if (!readiness || readiness.can_create_items) return null;
  const reqs = readiness.missing_requirements ?? [];

  return (
    <div
      className="rounded-xl border p-4"
      style={{
        backgroundColor: "var(--kunyit-muda)",
        borderColor: "var(--kunyit)",
        color: "var(--peringatan-teks)",
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-bold">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {readiness.has_store
                ? "Syarat operasional toko belum lengkap"
                : "Lengkapi profil & alamat toko untuk mulai menambah barang"}
            </span>
          </p>
          {reqs.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-medium">
              {reqs.map((code) => (
                <li key={code}>{READINESS_LABELS[code] ?? code}</li>
              ))}
            </ul>
          )}
        </div>
        {onGoToStore && (
          <button
            type="button"
            className="brk-btn brk-btn-primary shrink-0"
            onClick={onGoToStore}
          >
            Lengkapi Profil & Alamat Toko
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center" style={{ borderColor: "var(--garis-kuat)" }}>
      <span
        className="flex size-12 items-center justify-center rounded-xl"
        style={{
          backgroundColor: "var(--indigo-muda)",
          color: "var(--indigo)",
        }}
      >
        <Package className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-bold" style={{ color: "var(--tinta)" }}>
        {title}
      </h3>
      <p
        className="mt-1 max-w-md text-sm"
        style={{ color: "var(--muted-brk)" }}
      >
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-20 animate-pulse rounded-xl border"
          style={{
            backgroundColor: "var(--kertas)",
            borderColor: "var(--garis)",
          }}
        />
      ))}
    </div>
  );
}

export function Pager({
  pagination,
  onChange,
}: {
  pagination?: PaginationMeta;
  onChange: (page: number) => void;
}) {
  if (!pagination || pagination.last_page <= 1) return null;
  return (
    <div
      className="mt-4 flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between"
      style={{ borderColor: "var(--garis)" }}
    >
      <span className="brk-num" style={{ color: "var(--muted-brk)" }}>
        Menampilkan halaman {pagination.current_page} dari {pagination.last_page} ({pagination.total} data)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          className="brk-btn brk-btn-secondary"
          disabled={pagination.current_page <= 1}
          onClick={() => onChange(pagination.current_page - 1)}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          className="brk-btn brk-btn-secondary"
          disabled={pagination.current_page >= pagination.last_page}
          onClick={() => onChange(pagination.current_page + 1)}
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  consequences,
  confirmLabel,
  tone = "primary",
  loading = false,
  onCancel,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  consequences?: string;
  confirmLabel: string;
  tone?: "primary" | "danger" | "daun";
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const btnClass =
    tone === "danger"
      ? "brk-btn brk-btn-danger"
      : tone === "daun"
        ? "brk-btn brk-btn-daun"
        : "brk-btn brk-btn-primary";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brk-confirm-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4"
    >
      <div
        className="brk-float brk-safe-bottom max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-4xl border p-5 sm:p-6"
        style={{
          backgroundColor: "var(--putih)",
          borderColor: "var(--garis)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="brk-confirm-title"
            className="text-lg font-bold"
            style={{ color: "var(--tinta)" }}
          >
            {title}
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCancel}
            disabled={loading}
            aria-label="Tutup dialog"
            className="size-11 shrink-0 rounded-lg"
            style={{ color: "var(--muted-brk)" }}
          >
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>

        <p className="mt-2 text-sm" style={{ color: "var(--muted-brk)" }}>
          {description}
        </p>

        {consequences && (
          <div
            className="mt-3 rounded-lg border p-3 text-sm"
            style={{
              backgroundColor:
                tone === "danger" ? "var(--bahaya-muda)" : "var(--kunyit-muda)",
              borderColor: tone === "danger" ? "var(--bahaya)" : "var(--kunyit)",
              color:
                tone === "danger" ? "var(--bahaya)" : "var(--peringatan-teks)",
            }}
          >
            {consequences}
          </div>
        )}

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="brk-btn brk-btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Batal
          </button>
          <button
            type="button"
            className={btnClass}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ConsoleSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function ConsoleSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Pilih atau cari...",
  disabled,
  loading = false,
  searchable = true,
  className = "",
}: {
  id?: string;
  value: string;
  onChange: (val: string) => void;
  options: ConsoleSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  searchable?: boolean;
  className?: string;
}) {
  const selectedOption = options.find((opt) => opt.value === value) ?? null;

  return (
    <div className={className || "w-full"}>
      <ReactSelect<ConsoleSelectOption, false>
        inputId={id}
        unstyled
        isSearchable={searchable}
        isDisabled={disabled}
        isLoading={loading}
        loadingMessage={() => "Memuat data..."}
        options={options}
        value={selectedOption}
        onChange={(opt) => onChange(opt ? opt.value : "")}
        isOptionDisabled={(opt) => Boolean(opt.disabled)}
        placeholder={placeholder}
        noOptionsMessage={({ inputValue }) =>
          inputValue
            ? `Tidak ditemukan "${inputValue}"`
            : "Tidak ada pilihan tersedia"
        }
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
        menuPosition="fixed"
        menuPlacement="auto"
        styles={{
          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        }}
        classNames={{
          control: ({ isFocused, isDisabled }) =>
            [
              "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border-[1.5px] px-3 py-1.5 text-sm transition-colors",
              "bg-white text-[#171b3d] dark:bg-[#2a2a2a] dark:text-white",
              isFocused
                ? "border-[#1f2c7a] ring-2 ring-[#1f2c7a]/20 dark:border-[#7fb3d5] dark:ring-[#7fb3d5]/25"
                : "border-[#7a83a6] hover:border-[#1f2c7a] dark:border-[#4b5563] dark:hover:border-[#7fb3d5]",
              isDisabled ? "cursor-not-allowed opacity-60" : "cursor-text",
            ].join(" "),
          valueContainer: () => "flex flex-1 flex-wrap items-center gap-1 overflow-hidden",
          singleValue: () => "truncate text-sm text-[#171b3d] dark:text-white",
          placeholder: () => "truncate text-sm text-[#566083] dark:text-gray-400",
          input: () => "m-0 p-0 text-sm text-[#171b3d] dark:text-white",
          indicatorsContainer: () => "flex shrink-0 items-center gap-1",
          dropdownIndicator: ({ selectProps }) =>
            [
              "p-1 text-[#566083] transition-transform duration-150 dark:text-gray-400",
              selectProps.menuIsOpen ? "rotate-180" : "",
            ].join(" "),
          menu: () =>
            "mt-1.5 overflow-hidden rounded-lg border border-[#d9deee] bg-white shadow-lg dark:border-[#374151] dark:bg-[#2a2a2a]",
          menuList: () => "max-h-64 overflow-y-auto p-1",
          option: ({ isSelected, isFocused, isDisabled }) =>
            [
              "cursor-pointer rounded-md px-3 py-2 text-sm transition-colors",
              isDisabled ? "cursor-not-allowed opacity-45" : "",
              isSelected
                ? "bg-[#1f2c7a] font-semibold text-white dark:bg-[#457b9d] dark:text-white"
                : isFocused
                  ? "bg-[#e6e9f8] text-[#1f2c7a] dark:bg-[#1f3342] dark:text-[#7fb3d5]"
                  : "text-[#171b3d] dark:text-gray-100",
            ].join(" "),
          noOptionsMessage: () =>
            "px-3 py-4 text-center text-sm text-[#566083] dark:text-gray-400",
        }}
      />
    </div>
  );
}

export function WilayahCascader({
  value,
  onChange,
  maxLevel = "village",
}: {
  value: WilayahValue;
  onChange: (next: WilayahValue) => void;
  maxLevel?: "regency" | "district" | "village";
}) {
  const provincesQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "provinces"],
    queryFn: getWilayahProvinces,
    staleTime: 1000 * 60 * 30,
  });

  const regenciesQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "regencies", value.province_code],
    queryFn: () => getWilayahRegencies(value.province_code),
    staleTime: 1000 * 60 * 30,
    enabled: Boolean(value.province_code),
  });

  const districtsQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "districts", value.regency_code],
    queryFn: () => getWilayahDistricts(value.regency_code),
    staleTime: 1000 * 60 * 30,
    enabled: maxLevel !== "regency" && Boolean(value.regency_code),
  });

  const villagesQuery = useQuery({
    queryKey: ["barokahiin", "public-wilayah", "villages", value.district_code],
    queryFn: () => getWilayahVillages(value.district_code),
    staleTime: 1000 * 60 * 30,
    enabled: maxLevel === "village" && Boolean(value.district_code),
  });

  const provinces = provincesQuery.data ?? [];
  const regencies = regenciesQuery.data ?? [];
  const districts = districtsQuery.data ?? [];
  const villages = villagesQuery.data ?? [];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <span
          className="mb-1 block text-xs font-medium"
          style={{ color: "var(--muted-brk)" }}
        >
          Provinsi
        </span>
        <ConsoleSelect
          value={value.province_code}
          loading={provincesQuery.isLoading}
          onChange={(province_code) =>
            onChange({
              province_code,
              regency_code: "",
              district_code: "",
              village_code: "",
            })
          }
          placeholder={
            provincesQuery.isLoading ? "Memuat provinsi..." : "Pilih provinsi"
          }
          options={provinces.map((p) => ({ value: p.code, label: p.name }))}
        />
      </div>

      <div>
        <span
          className="mb-1 block text-xs font-medium"
          style={{ color: "var(--muted-brk)" }}
        >
          Kabupaten / Kota
        </span>
        <ConsoleSelect
          value={value.regency_code}
          loading={regenciesQuery.isLoading}
          disabled={!value.province_code || regenciesQuery.isLoading}
          onChange={(regency_code) =>
            onChange({
              ...value,
              regency_code,
              district_code: "",
              village_code: "",
            })
          }
          placeholder={
            !value.province_code
              ? "Pilih provinsi dulu"
              : regenciesQuery.isLoading
                ? "Memuat kab/kota..."
                : "Pilih kabupaten/kota"
          }
          options={regencies.map((r) => ({ value: r.code, label: r.name }))}
        />
      </div>

      {maxLevel !== "regency" && (
        <div>
          <span
            className="mb-1 block text-xs font-medium"
            style={{ color: "var(--muted-brk)" }}
          >
            Kecamatan
          </span>
          <ConsoleSelect
            value={value.district_code}
            loading={districtsQuery.isLoading}
            disabled={!value.regency_code || districtsQuery.isLoading}
            onChange={(district_code) =>
              onChange({
                ...value,
                district_code,
                village_code: "",
              })
            }
            placeholder={
              !value.regency_code
                ? "Pilih kab/kota dulu"
                : districtsQuery.isLoading
                  ? "Memuat kecamatan..."
                  : "Pilih kecamatan"
            }
            options={districts.map((d) => ({ value: d.code, label: d.name }))}
          />
        </div>
      )}

      {maxLevel === "village" && (
        <div>
          <span
            className="mb-1 block text-xs font-medium"
            style={{ color: "var(--muted-brk)" }}
          >
            Kelurahan / Desa
          </span>
          <ConsoleSelect
            value={value.village_code}
            loading={villagesQuery.isLoading}
            disabled={!value.district_code || villagesQuery.isLoading}
            onChange={(village_code) =>
              onChange({
                ...value,
                village_code,
              })
            }
            placeholder={
              !value.district_code
                ? "Pilih kecamatan dulu"
                : villagesQuery.isLoading
                  ? "Memuat kelurahan..."
                  : "Pilih kelurahan/desa"
            }
            options={villages.map((v) => ({ value: v.code, label: v.name }))}
          />
        </div>
      )}
    </div>
  );
}

export interface OrganisasiValue {
  daerah_id: string;
  desa_id: string;
  kelompok_id: string;
}

export function OrganisasiSelect({
  value,
  onChange,
}: {
  value: OrganisasiValue;
  onChange: (next: OrganisasiValue) => void;
}) {
  const filtersQuery = useQuery({
    queryKey: [
      "barokahiin",
      "public-wilayah",
      "filters",
      value.daerah_id,
      value.desa_id,
    ],
    queryFn: () =>
      getWilayahFilters({
        daerah_id: value.daerah_id || undefined,
        desa_id: value.desa_id || undefined,
      }),
    staleTime: 1000 * 60 * 15,
  });

  const org = filtersQuery.data?.organisasi;
  const daerahList = org?.daerah ?? [];
  const desaList = org?.desa ?? [];
  const kelompokList = org?.kelompok ?? [];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div>
        <span
          className="mb-1 block text-xs font-medium"
          style={{ color: "var(--muted-brk)" }}
        >
          Daerah (opsional)
        </span>
        <ConsoleSelect
          value={value.daerah_id}
          onChange={(daerah_id) =>
            onChange({ daerah_id, desa_id: "", kelompok_id: "" })
          }
          placeholder="Semua daerah"
          options={[
            { value: "", label: "Tidak dipilih" },
            ...daerahList.map((d) => ({ value: String(d.id), label: d.name })),
          ]}
        />
      </div>

      <div>
        <span
          className="mb-1 block text-xs font-medium"
          style={{ color: "var(--muted-brk)" }}
        >
          Desa (opsional)
        </span>
        <ConsoleSelect
          value={value.desa_id}
          disabled={!value.daerah_id}
          onChange={(desa_id) =>
            onChange({ ...value, desa_id, kelompok_id: "" })
          }
          placeholder={!value.daerah_id ? "Pilih daerah dulu" : "Pilih desa"}
          options={[
            { value: "", label: "Tidak dipilih" },
            ...desaList.map((d) => ({ value: String(d.id), label: d.name })),
          ]}
        />
      </div>

      <div>
        <span
          className="mb-1 block text-xs font-medium"
          style={{ color: "var(--muted-brk)" }}
        >
          Kelompok (opsional)
        </span>
        <ConsoleSelect
          value={value.kelompok_id}
          disabled={!value.desa_id}
          onChange={(kelompok_id) => onChange({ ...value, kelompok_id })}
          placeholder={!value.desa_id ? "Pilih desa dulu" : "Pilih kelompok"}
          options={[
            { value: "", label: "Tidak dipilih" },
            ...kelompokList.map((k) => ({ value: String(k.id), label: k.name })),
          ]}
        />
      </div>
    </div>
  );
}

export function RupiahInput({
  id,
  value,
  onChange,
  min,
  step = 500,
  placeholder = "0",
  required,
}: {
  id?: string;
  value: string;
  onChange: (rawDigits: string) => void;
  min?: number;
  step?: number;
  placeholder?: string;
  required?: boolean;
}) {
  const numeric = Number(value) || 0;
  return (
    <div className="space-y-1">
      <div className="relative flex items-center">
        <span
          className="pointer-events-none absolute left-3 text-sm font-bold"
          style={{ color: "var(--muted-brk)" }}
        >
          Rp
        </span>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          step={step}
          className="brk-input brk-num pl-10"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
          placeholder={placeholder}
          required={required}
        />
      </div>
      {numeric > 0 && (
        <p className="brk-num text-xs font-semibold" style={{ color: "var(--indigo)" }}>
          Terbaca: {formatRupiah(numeric)}
        </p>
      )}
    </div>
  );
}

export function KuitansiPreview({
  itemPrice = 100000,
  gatewayFee = 1000,
  koordinatorPct = 40,
  kegiatanPct = 30,
  operasionalPct = 25,
  jaminanPct = 5,
  donaturPct = 0,
}: {
  itemPrice?: number;
  gatewayFee?: number;
  koordinatorPct?: number;
  kegiatanPct?: number;
  operasionalPct?: number;
  jaminanPct?: number;
  donaturPct?: number;
}) {
  const net = Math.max(0, itemPrice - gatewayFee);
  const koor = Math.floor((net * koordinatorPct) / 100);
  const ops = Math.floor((net * operasionalPct) / 100);
  const jam = Math.floor((net * jaminanPct) / 100);
  const don = Math.floor((net * donaturPct) / 100);
  // Sisa pembulatan masuk Dana Kegiatan (PRD 8.5)
  const keg = net - koor - ops - jam - don;

  const rows = [
    { label: `Koordinator wilayah (${koordinatorPct}%)`, value: koor },
    { label: `Dana kegiatan (${kegiatanPct}%)`, value: keg },
    { label: `Operasional (${operasionalPct}%)`, value: ops },
    { label: `Dana jaminan pembeli (${jaminanPct}%)`, value: jam },
    ...(donaturPct > 0
      ? [{ label: `Program donatur (${donaturPct}%)`, value: don }]
      : []),
  ];

  return (
    <div className="brk-receipt p-4 text-sm">
      <p className="brk-display text-base font-bold" style={{ color: "var(--indigo)" }}>
        Pratinjau Kuitansi Kebaikan
      </p>
      <p className="mt-0.5 text-xs" style={{ color: "var(--muted-brk)" }}>
        Simulasi pembagian otomatis per transaksi (sisa pembulatan ke Dana Kegiatan)
      </p>
      <div
        className="my-3 border-t border-dashed"
        style={{ borderColor: "var(--garis-kuat)" }}
      />
      <dl className="space-y-1.5">
        <div className="flex justify-between gap-2">
          <dt style={{ color: "var(--muted-brk)" }}>Harga barang</dt>
          <dd className="brk-num font-semibold">{formatRupiah(itemPrice)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt style={{ color: "var(--muted-brk)" }}>Biaya transaksi</dt>
          <dd className="brk-num">{formatRupiah(-gatewayFee)}</dd>
        </div>
        <div className="flex justify-between gap-2 font-bold">
          <dt>Keuntungan bersih</dt>
          <dd className="brk-num">{formatRupiah(net)}</dd>
        </div>
      </dl>
      <div
        className="my-3 border-t border-dashed"
        style={{ borderColor: "var(--garis-kuat)" }}
      />
      <dl className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-2">
            <dt style={{ color: "var(--muted-brk)" }}>{r.label}</dt>
            <dd className="brk-num font-semibold">{formatRupiah(r.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
