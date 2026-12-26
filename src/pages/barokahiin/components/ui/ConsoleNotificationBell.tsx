import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import {
  getBarokahiinNotifications,
  markAllBarokahiinNotificationsRead,
  markBarokahiinNotificationRead,
} from "@/services/barokahiin";
import { formatDateId } from "./utils";

export function ConsoleNotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const notifQuery = useQuery({
    queryKey: ["barokahiin", "notifications"],
    queryFn: () => getBarokahiinNotifications(),
    refetchInterval: 30000,
  });

  const readOneMut = useMutation({
    mutationFn: (uuid: string) => markBarokahiinNotificationRead(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "notifications"],
      });
    },
  });

  const readAllMut = useMutation({
    mutationFn: () => markAllBarokahiinNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["barokahiin", "notifications"],
      });
    },
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const unreadCount = notifQuery.data?.unread_count ?? 0;
  const items = notifQuery.data?.items ?? [];

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        className="brk-btn brk-btn-secondary relative px-3"
      >
        <Bell className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Notifikasi</span>
        {unreadCount > 0 && (
          <span
            className="brk-num inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: "var(--bahaya)" }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pusat Notifikasi"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 max-w-[92vw] overflow-hidden rounded-2xl border shadow-xl sm:w-96"
          style={{
            backgroundColor: "var(--putih)",
            borderColor: "var(--garis)",
            color: "var(--tinta)",
          }}
        >
          <div
            className="flex items-center justify-between gap-2 border-b px-4 py-3"
            style={{ borderColor: "var(--garis)" }}
          >
            <p className="text-sm font-bold">Pusat Notifikasi</p>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={readAllMut.isPending}
                onClick={() => readAllMut.mutate()}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline"
                style={{ color: "var(--indigo)" }}
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>Tandai semua dibaca</span>
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y overflow-y-auto">
            {items.length === 0 ? (
              <p
                className="px-4 py-8 text-center text-xs"
                style={{ color: "var(--muted-brk)" }}
              >
                Belum ada notifikasi baru.
              </p>
            ) : (
              items.map((n) => {
                const unread = !n.read_at;
                return (
                  <button
                    key={n.uuid}
                    type="button"
                    onClick={() => {
                      if (unread) readOneMut.mutate(n.uuid);
                    }}
                    className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: unread
                        ? "var(--indigo-muda)"
                        : "var(--putih)",
                      borderColor: "var(--garis)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold">{n.judul}</p>
                      {unread && (
                        <span
                          className="mt-1 size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: "var(--indigo)" }}
                        />
                      )}
                    </div>
                    <p
                      className="mt-0.5 text-xs leading-relaxed"
                      style={{ color: "var(--muted-brk)" }}
                    >
                      {n.pesan}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px]">
                      <span style={{ color: "var(--muted-brk)" }}>
                        {formatDateId(n.created_at)}
                      </span>
                      {n.wa_sent && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: "var(--daun-muda)",
                            color: "var(--daun)",
                          }}
                        >
                          WA terkirim
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
