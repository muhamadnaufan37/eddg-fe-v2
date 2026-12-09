import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { THEME_COLORS } from "@/config/theme";
import "@/pages/barokahiin/components/ui/barokahiin.css";
import Security2FAPanel from "@/pages/barokahiin/components/Security2FAPanel";

export default function Security2FAPage() {
  const navigate = useNavigate();

  return (
    <div
      className={`min-h-[calc(100dvh-80px)] p-3 sm:p-6 ${THEME_COLORS.background.primary}`}
    >
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              className={`text-xl font-bold sm:text-2xl ${THEME_COLORS.text.primary}`}
            >
              Keamanan Akun (2FA)
            </h1>
            <p className={`mt-0.5 text-sm ${THEME_COLORS.text.muted}`}>
              Kelola autentikasi dua faktor (TOTP) dan kode pemulihan untuk akun Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/auth/profile")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${THEME_COLORS.border.default} ${THEME_COLORS.text.primary} ${THEME_COLORS.hover.item}`}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali ke Profil</span>
          </button>
        </div>

        <div className="barokahiin-console rounded-2xl">
          <Security2FAPanel />
        </div>
      </div>
    </div>
  );
}
