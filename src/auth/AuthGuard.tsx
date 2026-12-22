import React, { type ReactNode } from "react";
import { Navigate } from "react-router-dom";

import useAuth from "@/hooks/useAuth";
import { getRoleName } from "@/constants/roles";
import RolesGuard from "./RolesGuard";
import Loader from "@/components/loader";

const STOREFRONT_ORIGIN = String(
  import.meta.env.VITE_STOREFRONT_URL || "http://localhost:5173",
).replace(/\/+$/, "");

const AuthGuard = ({
  children,
  role,
}: {
  children: ReactNode;
  role?: string | string[];
}) => {
  const { isLoggedIn, isInitialised, user, logout } = useAuth();

  if (!isInitialised) {
    return <Loader />;
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  const roleName = getRoleName(user?.role_id);

  if (roleName === "customer-barokahiin") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-6 dark:bg-[#212121]">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-[#2a2a2a]">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">
            Akun pembeli digunakan di Storefront Barokahiin
          </h1>
          <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">
            Konsol ini khusus untuk Koordinator Wilayah dan Admin. Gunakan halaman Storefront untuk berbelanja, melacak pesanan, atau berdonasi.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={`${STOREFRONT_ORIGIN}/masuk`}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1f2c7a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#182261]"
            >
              Buka Storefront Barokahiin
            </a>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Keluar dari konsol
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (role && !RolesGuard({ role })) {
    if (roleName === "koordinator-barokahiin") {
      return <Navigate to="/barokahiin-admin" replace />;
    }
    return <Navigate to="/404" replace />;
  }

  return <React.Fragment>{children}</React.Fragment>;
};

export default AuthGuard;
