import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Search, X } from "lucide-react";
import { SPRING_SNAPPY } from "./springs";

export interface CommandPaletteItem {
  id: string;
  title: string;
  group: string;
  keywords?: string;
  icon?: ReactNode;
  shortcut?: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandPaletteItem[];
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q)),
    );
  }, [items, query]);

  const safeActiveIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev + 1) % filtered.length : 0,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0
            ? (prev - 1 + filtered.length) % filtered.length
            : 0,
        );
      } else if (e.key === "Enter" && filtered[safeActiveIndex]) {
        e.preventDefault();
        filtered[safeActiveIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, safeActiveIndex, onClose]);

  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ item: CommandPaletteItem; flatIdx: number }>>();
    filtered.forEach((item, flatIdx) => {
      const list = map.get(item.group) ?? [];
      list.push({ item, flatIdx });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          data-lenis-prevent
          className="fixed inset-0 z-[90] flex items-start justify-center px-3 pt-[12vh] sm:px-4"
        >
          <motion.button
            type="button"
            aria-label="Tutup Command Palette"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            className="relative z-10 flex max-h-[70dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-[#242424]"
          >
            {/* Search header */}
            <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
              <Search
                className="size-5 shrink-0 text-gray-400"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Cari halaman, menu, atau aksi cepat..."
                className="w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none dark:text-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                  }}
                  aria-label="Hapus pencarian"
                  className="flex size-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-700 dark:hover:text-white"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
              <kbd className="hidden rounded-md border border-gray-300 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 sm:inline-block dark:border-gray-600 dark:text-gray-400">
                ESC
              </kbd>
            </div>

            {/* Results list */}
            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto p-2"
            >
              {grouped.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                  Tidak ditemukan menu atau aksi untuk &quot;{query}&quot;.
                </p>
              ) : (
                <div className="space-y-3">
                  {grouped.map(([group, entries]) => (
                    <div key={group}>
                      <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                        {group}
                      </p>
                      <div className="space-y-0.5">
                        {entries.map(({ item, flatIdx }) => {
                          const active = flatIdx === safeActiveIndex;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              onClick={() => {
                                item.onSelect();
                                onClose();
                              }}
                              className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                                active
                                  ? "bg-[#457b9d] text-white"
                                  : "text-gray-800 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-[#323232]"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                {item.icon && (
                                  <span className="shrink-0">{item.icon}</span>
                                )}
                                <span className="truncate font-medium">
                                  {item.title}
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5 text-xs opacity-75">
                                {item.shortcut && (
                                  <kbd className="rounded border border-current/30 px-1.5 py-0.5 text-[10px] font-semibold">
                                    {item.shortcut}
                                  </kbd>
                                )}
                                {active && (
                                  <CornerDownLeft
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer hints */}
            <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2 text-[11px] text-gray-500 dark:border-gray-700 dark:text-gray-400">
              <span>Gunakan panah atas/bawah untuk navigasi</span>
              <span>Tekan Enter untuk membuka</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
