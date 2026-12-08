import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { X } from "lucide-react";
import { SPRING_SMOOTH, SPRING_SNAPPY } from "./springs";

/**
 * Interactive draggable Popup Bottom Sheet with swipe-to-dismiss.
 */
export function PopupBottomSheet({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 450) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || "Panel bawah"}
          data-lenis-prevent
          className="fixed inset-0 z-[80] flex items-end justify-center"
        >
          <motion.button
            type="button"
            aria-label="Tutup panel"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={SPRING_SMOOTH}
            className="relative z-10 flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-b-0 border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-[#2a2a2a]"
          >
            {/* Drag Handle */}
            <div className="flex shrink-0 cursor-grab justify-center pt-3 pb-1 active:cursor-grabbing">
              <span className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            {(title || description) && (
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-5 pt-2 pb-3 dark:border-gray-700">
                <div className="min-w-0">
                  {title && (
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup panel"
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
            )}

            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Spring-animated Side Drawer (left or right).
 */
export function SideDrawer({
  open,
  onClose,
  side = "left",
  title,
  headerSlot,
  footerSlot,
  children,
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  title?: string;
  headerSlot?: ReactNode;
  footerSlot?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const initialX = side === "left" ? "-100%" : "100%";

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || "Navigasi samping"}
          data-lenis-prevent
          className={`fixed inset-0 z-[80] flex ${
            side === "right" ? "justify-end" : "justify-start"
          }`}
        >
          <motion.button
            type="button"
            aria-label="Tutup drawer"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: initialX }}
            animate={{ x: 0 }}
            exit={{ x: initialX }}
            transition={SPRING_SMOOTH}
            className={`relative z-10 flex h-dvh w-[min(21rem,88vw)] flex-col border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-[#1a1a1a] ${
              side === "left"
                ? "rounded-r-3xl border-r"
                : "rounded-l-3xl border-l"
            }`}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-4 py-4 dark:border-gray-800">
              {headerSlot ? (
                <div className="min-w-0 flex-1">{headerSlot}</div>
              ) : (
                <h2 className="truncate text-base font-bold text-gray-900 dark:text-white">
                  {title}
                </h2>
              )}
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                onClick={onClose}
                aria-label="Tutup drawer"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                <X className="size-5" aria-hidden="true" />
              </motion.button>
            </div>

            <div
              data-lenis-prevent
              className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
            >
              {children}
            </div>

            {footerSlot && (
              <div className="shrink-0 border-t border-gray-200 px-3 py-3 dark:border-gray-800">
                {footerSlot}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Anchored Popover with spring micro-interaction, click-outside & Escape close.
 */
export function AnchoredPopover({
  trigger,
  children,
  align = "right",
  side = "bottom",
  ariaLabel = "Menu popover",
  className = "",
}: {
  trigger: (isOpen: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right" | "center";
  side?: "bottom" | "top";
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const alignClasses =
    align === "left"
      ? "left-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "right-0";
  const sideClasses = side === "top" ? "bottom-full mb-2" : "top-full mt-2";

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center rounded-full bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {trigger(open)}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={ariaLabel}
            initial={{ opacity: 0, scale: 0.94, y: side === "top" ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: side === "top" ? 4 : -4 }}
            transition={SPRING_SNAPPY}
            className={`absolute ${alignClasses} ${sideClasses} z-[75] min-w-60 origin-top-right overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-700 dark:bg-[#2a2a2a]`}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
