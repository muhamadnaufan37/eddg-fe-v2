import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import {
  AlertTriangle,
  BarChart,
  BicepsFlexed,
  CheckCheckIcon,
  ChevronDown,
  ChevronRight,
  Container,
  Database,
  Droplet,
  File,
  FileText,
  HandCoins,
  Home,
  KeyRound,
  LogOut,
  MailWarning,
  Menu,
  MonitorCog,
  Moon,
  MoreHorizontal,
  Repeat2,
  Route,
  ScanQrCode,
  Search,
  Server,
  Settings,
  ShieldHalf,
  Store,
  Sun,
  Target,
  UserCog,
  Users,
} from "lucide-react";
import { menuItems } from "@/utils/menuItems";
import LogoutModal from "./Sidebar/LogoutModal";
import { useTheme } from "@/components/theme-provider";
import { THEME_COLORS } from "@/config/theme";
import { VersionDisplay } from "@/components/features/VersionDisplay";
import useAuth from "@/hooks/useAuth";
import { getRoleName } from "@/constants/roles";
import {
  AnchoredPopover,
  CommandPalette,
  MotionPageTransition,
  PopupBottomSheet,
  SPRING_SNAPPY,
  SideDrawer,
  type CommandPaletteItem,
} from "@/components/motion";

type TLayoutProps = {
  children: React.ReactNode;
  fullScreen?: boolean;
};

type MenuItem = {
  id?: string;
  title: string;
  icon: React.ReactNode | string;
  role: string[];
  link?: string;
  submenu?: MenuItem[];
};

const ICON_MAP: Record<string, React.ReactNode> = {
  Home: <Home size={18} aria-hidden="true" />,
  Target: <Target size={18} aria-hidden="true" />,
  Users: <Users size={18} aria-hidden="true" />,
  Settings: <Settings size={18} aria-hidden="true" />,
  FileText: <FileText size={18} aria-hidden="true" />,
  BarChart: <BarChart size={18} aria-hidden="true" />,
  KeyRound: <KeyRound size={18} aria-hidden="true" />,
  UserCog: <UserCog size={18} aria-hidden="true" />,
  ShieldHalf: <ShieldHalf size={18} aria-hidden="true" />,
  MonitorCog: <MonitorCog size={18} aria-hidden="true" />,
  Route: <Route size={18} aria-hidden="true" />,
  Server: <Server size={18} aria-hidden="true" />,
  Database: <Database size={18} aria-hidden="true" />,
  Container: <Container size={18} aria-hidden="true" />,
  Repeat2: <Repeat2 size={18} aria-hidden="true" />,
  ScanQrCode: <ScanQrCode size={18} aria-hidden="true" />,
  MailWarning: <MailWarning size={18} aria-hidden="true" />,
  BicepsFlexed: <BicepsFlexed size={18} aria-hidden="true" />,
  CheckCheckIcon: <CheckCheckIcon size={18} aria-hidden="true" />,
  AlertTriangle: <AlertTriangle size={18} aria-hidden="true" />,
  File: <File size={18} aria-hidden="true" />,
  Droplet: <Droplet size={18} aria-hidden="true" />,
  HandCoins: <HandCoins size={18} aria-hidden="true" />,
  Store: <Store size={18} aria-hidden="true" />,
};

function renderIcon(icon: string | React.ReactNode, title: string) {
  if (typeof icon !== "string") return icon;
  if (icon.endsWith(".svg") || icon.endsWith(".png")) {
    return (
      <img
        className="size-4.5 shrink-0"
        src={`/assets/icons/${icon}`}
        alt={title}
        width={18}
        height={18}
      />
    );
  }
  if (icon.startsWith("pi ")) {
    return <i className={`${icon} shrink-0 text-base`} aria-hidden="true" />;
  }
  return ICON_MAP[icon] ?? <Home size={18} aria-hidden="true" />;
}

function flattenMenuLinks(
  items: MenuItem[],
  role: string,
  parentGroup = "Navigasi",
): Array<{ id: string; title: string; link: string; group: string; icon: string | React.ReactNode }> {
  const result: Array<{
    id: string;
    title: string;
    link: string;
    group: string;
    icon: string | React.ReactNode;
  }> = [];

  for (const item of items) {
    if (!item.role.includes(role)) continue;
    if (item.link) {
      result.push({
        id: item.id || item.link,
        title: item.title,
        link: item.link,
        group: parentGroup,
        icon: item.icon,
      });
    }
    if (item.submenu && item.submenu.length > 0) {
      result.push(...flattenMenuLinks(item.submenu, role, item.title));
    }
  }
  return result;
}

const Layout: React.FC<TLayoutProps> = ({ children, fullScreen = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bottomSheetOpen, setBottomSheetOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>(
    {},
  );

  const navPillRef = useRef<HTMLElement>(null);
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const role = getRoleName(user?.role_id);

  const itemsMenu = useMemo(
    () => (menuItems as MenuItem[]).filter((item) => item.role.includes(role)),
    [role],
  );

  const flatLinks = useMemo(
    () => flattenMenuLinks(itemsMenu, role),
    [itemsMenu, role],
  );

  // Quick pill links for desktop floating navbar (direct links, max 5)
  const quickNavLinks = useMemo(() => flatLinks.slice(0, 5), [flatLinks]);

  // Mobile bottom tab bar: 4 primary + "Lainnya" bottom sheet
  const primaryMobileLinks = useMemo(() => flatLinks.slice(0, 4), [flatLinks]);
  const isBarokahiinRoute = location.pathname.startsWith("/barokahiin");

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Subtle GSAP entrance for floating pill navbar + scroll elevation
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 14);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = navPillRef.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: -14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: "power3.out" },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  const commandItems = useMemo<CommandPaletteItem[]>(() => {
    const navCommands: CommandPaletteItem[] = flatLinks.map((entry) => ({
      id: `nav-${entry.id}`,
      title: entry.title,
      group: entry.group,
      keywords: `${entry.title} ${entry.link} ${entry.group}`,
      icon: renderIcon(entry.icon, entry.title),
      onSelect: () => navigate(entry.link),
    }));

    const actionCommands: CommandPaletteItem[] = [
      {
        id: "act-theme",
        title:
          theme === "dark"
            ? "Ganti ke Mode Terang (Light)"
            : "Ganti ke Mode Gelap (Dark)",
        group: "Aksi Cepat",
        keywords: "tema theme dark light mode gelap terang",
        icon:
          theme === "dark" ? (
            <Sun size={18} aria-hidden="true" />
          ) : (
            <Moon size={18} aria-hidden="true" />
          ),
        onSelect: () => setTheme(theme === "dark" ? "light" : "dark"),
      },
      {
        id: "act-profile",
        title: "Buka Profil Saya",
        group: "Akun",
        keywords: "profil profile akun account password",
        icon: <Users size={18} aria-hidden="true" />,
        onSelect: () => navigate("/auth/profile"),
      },
      {
        id: "act-security-2fa",
        title: "Keamanan 2FA (TOTP)",
        group: "Akun",
        keywords: "2fa keamanan security totp authenticator otp recovery",
        icon: <KeyRound size={18} aria-hidden="true" />,
        onSelect: () => navigate("/auth/security-2fa"),
      },
      {
        id: "act-drawer",
        title: "Buka Menu Navigasi Lengkap",
        group: "Aksi Cepat",
        keywords: "sidebar drawer menu navigasi",
        icon: <Menu size={18} aria-hidden="true" />,
        onSelect: () => setDrawerOpen(true),
      },
      {
        id: "act-logout",
        title: "Keluar dari Akun (Logout)",
        group: "Akun",
        keywords: "logout keluar sign out",
        icon: <LogOut size={18} aria-hidden="true" />,
        onSelect: () => setIsLogoutOpen(true),
      },
    ];

    return [...navCommands, ...actionCommands];
  }, [flatLinks, navigate, theme, setTheme]);

  const toggleMenu = (menuId: string) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  const renderDrawerMenuItem = (item: MenuItem, depth = 0) => {
    if (!item.role.includes(role)) return null;

    const isActive = item.link ? location.pathname === item.link : false;
    const isExpanded = Boolean(expandedMenus[item.id || ""]);
    const filteredSubmenu =
      item.submenu?.filter((sub) => sub.role.includes(role)) || [];
    const hasSubmenu = filteredSubmenu.length > 0;

    return (
      <div key={item.id || item.title} className="w-full">
        {hasSubmenu ? (
          <button
            type="button"
            onClick={() => toggleMenu(item.id || item.title)}
            className={`group flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
              depth > 0 ? "pl-7" : ""
            } ${
              isExpanded
                ? `${THEME_COLORS.active.background} ${THEME_COLORS.active.text} font-semibold shadow-sm`
                : `${THEME_COLORS.text.secondary} ${THEME_COLORS.hover.item}`
            }`}
          >
            <span className="shrink-0 transition-transform duration-200 group-hover:scale-105">
              {renderIcon(item.icon, item.title)}
            </span>
            <span className="truncate font-medium">{item.title}</span>
            <span className="ml-auto shrink-0">
              {isExpanded ? (
                <ChevronDown className="size-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="size-4" aria-hidden="true" />
              )}
            </span>
          </button>
        ) : (
          <Link
            to={item.link || "/"}
            onClick={() => setDrawerOpen(false)}
            className={`group flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
              depth > 0 ? "pl-7" : ""
            } ${
              isActive
                ? `${THEME_COLORS.active.background} ${THEME_COLORS.active.text} font-semibold shadow-sm`
                : `${THEME_COLORS.text.secondary} ${THEME_COLORS.hover.item}`
            }`}
          >
            <span className="shrink-0 transition-transform duration-200 group-hover:scale-105">
              {renderIcon(item.icon, item.title)}
            </span>
            <span className="truncate font-medium">{item.title}</span>
            {isActive && (
              <ChevronRight className="ml-auto size-4" aria-hidden="true" />
            )}
          </Link>
        )}

        <AnimatePresence initial={false}>
          {hasSubmenu && isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-1 ml-3 space-y-1 overflow-hidden border-l border-gray-200 pl-2 dark:border-gray-700"
            >
              {filteredSubmenu.map((sub) =>
                renderDrawerMenuItem(sub, depth + 1),
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <>
      {/* FLOATING PILL NAVBAR (Desktop & Mobile) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-2.5 sm:px-5">
        <nav
          ref={navPillRef}
          aria-label="Navigasi utama"
          className={`pointer-events-auto mx-auto flex h-13 max-w-7xl items-center justify-between gap-2 rounded-full border px-2.5 transition-all duration-300 sm:h-14 sm:px-3.5 ${
            isScrolled
              ? "border-gray-200/90 bg-white/90 shadow-lg backdrop-blur-md dark:border-gray-700/90 dark:bg-[#242424]/90"
              : "border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-[#2a2a2a]"
          }`}
        >
          {/* Left: Side Drawer Trigger + Brand + Version */}
          <div className="flex min-w-0 items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${THEME_COLORS.hover.item}`}
            >
              <Menu
                className={`size-5 ${THEME_COLORS.text.secondary}`}
                aria-hidden="true"
              />
            </motion.button>

            <Link
              to="/"
              className="flex items-center gap-2 rounded-full px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <img
                width={26}
                height={26}
                src="/logo.svg"
                alt="Logo Digital Data Generus"
                className="size-6.5 shrink-0 select-none"
              />
              <span
                className={`hidden text-sm font-bold tracking-tight sm:inline ${THEME_COLORS.text.primary}`}
              >
                EDDG
              </span>
            </Link>

            <div className="hidden md:block">
              <VersionDisplay />
            </div>
          </div>

          {/* Center: Floating Pill Nav Links (Desktop lg+) */}
          <div className="hidden items-center gap-1 lg:flex">
            {quickNavLinks.map((item) => {
              const active =
                item.link === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(item.link);
              return (
                <Link
                  key={item.id}
                  to={item.link}
                  className={`relative flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "text-white"
                      : `${THEME_COLORS.text.secondary} hover:text-gray-900 dark:hover:text-white`
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-nav-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-full bg-[#457b9d] shadow-xs"
                    />
                  )}
                  <span>{item.title}</span>
                </Link>
              );
            })}
          </div>

          {/* Right: Command Palette + Theme Toggle + Anchored Profile Popover */}
          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setPaletteOpen(true)}
              aria-label="Buka Command Palette (Ctrl+K)"
              className="flex h-10 items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-600 transition-colors hover:border-gray-300 hover:bg-gray-100 dark:border-gray-700 dark:bg-[#1f1f1f] dark:text-gray-300 dark:hover:border-gray-600 dark:hover:bg-[#333333]"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Cari menu...</span>
              <kbd className="hidden rounded border border-gray-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-500 md:inline-block dark:border-gray-600 dark:bg-[#2a2a2a] dark:text-gray-400">
                Ctrl K
              </kbd>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Ganti tema terang atau gelap"
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${THEME_COLORS.hover.item}`}
            >
              <motion.span
                key={theme}
                initial={{ rotate: -35, scale: 0.7, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                transition={SPRING_SNAPPY}
                className="flex items-center justify-center"
              >
                {theme === "dark" ? (
                  <Sun
                    className="size-4.5 text-yellow-500"
                    aria-hidden="true"
                  />
                ) : (
                  <Moon
                    className={`size-4.5 ${THEME_COLORS.text.secondary}`}
                    aria-hidden="true"
                  />
                )}
              </motion.span>
            </motion.button>

            <AnchoredPopover
              align="right"
              ariaLabel="Menu akun pengguna"
              trigger={() => (
                <span className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 transition-colors hover:bg-gray-100 dark:hover:bg-[#353535]">
                  <img
                    src="/user.png"
                    width={30}
                    height={30}
                    className="size-7.5 rounded-full object-cover ring-2 ring-gray-200 dark:ring-gray-600"
                    alt="Foto profil"
                  />
                  <span className="hidden max-w-28 flex-col text-left leading-tight md:flex">
                    <span
                      className={`truncate text-xs font-semibold ${THEME_COLORS.text.primary}`}
                    >
                      {user?.name || "Pengguna"}
                    </span>
                    <span
                      className={`truncate text-[11px] ${THEME_COLORS.text.muted}`}
                    >
                      {user?.role || role}
                    </span>
                  </span>
                </span>
              )}
            >
              {(close) => (
                <div className="space-y-1">
                  <div className="border-b border-gray-200 px-3 py-2 dark:border-gray-700">
                    <p className="truncate text-sm font-bold text-gray-900 dark:text-white">
                      {user?.name || "Pengguna"}
                    </p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                      {user?.role || role}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      navigate("/auth/profile");
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-[#353535]"
                  >
                    <Users className="size-4 shrink-0" aria-hidden="true" />
                    <span>Profil saya</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      navigate("/auth/security-2fa");
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-[#353535]"
                  >
                    <KeyRound className="size-4 shrink-0" aria-hidden="true" />
                    <span>Keamanan 2FA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      setPaletteOpen(true);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-[#353535]"
                  >
                    <Search className="size-4 shrink-0" aria-hidden="true" />
                    <span>Command Palette</span>
                    <kbd className="ml-auto rounded border border-gray-300 px-1.5 py-0.5 text-[10px] dark:border-gray-600">
                      Ctrl K
                    </kbd>
                  </button>
                  <div className="my-1 border-t border-gray-200 dark:border-gray-700" />
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      setIsLogoutOpen(true);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                  >
                    <LogOut className="size-4 shrink-0" aria-hidden="true" />
                    <span>Keluar (Logout)</span>
                  </button>
                </div>
              )}
            </AnchoredPopover>
          </div>
        </nav>
      </header>

      {/* SPRING SIDE DRAWER (Full Hierarchical Menu) */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="left"
        headerSlot={
          <Link
            to="/"
            onClick={() => setDrawerOpen(false)}
            className="flex items-center gap-2.5"
          >
            <img
              width={30}
              height={30}
              src="/logo.svg"
              alt="Logo Digital Data Generus"
              className="size-7.5 shrink-0 select-none"
            />
            <div className="min-w-0">
              <p
                className={`truncate text-sm font-bold ${THEME_COLORS.text.primary}`}
              >
                Digital Data Generus
              </p>
              <VersionDisplay />
            </div>
          </Link>
        }
        footerSlot={
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                navigate("/auth/profile");
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${THEME_COLORS.text.muted} ${THEME_COLORS.hover.item}`}
            >
              <Users className="size-4 shrink-0" aria-hidden="true" />
              <span>Profil saya</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setTimeout(() => setIsLogoutOpen(true), 180);
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-red-500 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-1.5">
          {itemsMenu.map((item) => renderDrawerMenuItem(item))}
        </div>
      </SideDrawer>

      {/* MAIN CONTENT WITH SMOOTH MOTION TRANSITION */}
      <main
        className={`min-h-dvh w-full ${THEME_COLORS.background.primary} transition-colors duration-300 ${
          fullScreen
            ? "pt-0"
            : isBarokahiinRoute
              ? "px-2 pt-20 pb-4 sm:px-5 sm:pb-6"
              : "px-4 pt-20 pb-24 sm:px-6 md:pb-8"
        }`}
      >
        <MotionPageTransition transitionKey={location.pathname}>
          {children}
        </MotionPageTransition>
      </main>

      {/* MOBILE BOTTOM TAB BAR (< md, auto-hidden on /barokahiin which has its own tab bar) */}
      {!isBarokahiinRoute && primaryMobileLinks.length > 0 && (
        <nav
          aria-label="Navigasi bawah mobile"
          className="fixed inset-x-3 bottom-3 z-40 md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-gray-200/90 bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-gray-700/90 dark:bg-[#242424]/95">
            {primaryMobileLinks.map((item) => {
              const active =
                item.link === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(item.link);
              return (
                <Link
                  key={item.id}
                  to={item.link}
                  className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-colors ${
                    active
                      ? "text-white"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-full bg-[#457b9d]"
                    />
                  )}
                  {renderIcon(item.icon, item.title)}
                  <span className="max-w-full truncate">{item.title}</span>
                </Link>
              );
            })}

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setBottomSheetOpen(true)}
              aria-label="Buka menu lainnya"
              className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              <MoreHorizontal className="size-4.5" aria-hidden="true" />
              <span>Lainnya</span>
            </motion.button>
          </div>
        </nav>
      )}

      {/* DRAGGABLE POPUP BOTTOM SHEET FOR MOBILE "LAINNYA" */}
      <PopupBottomSheet
        open={bottomSheetOpen}
        onClose={() => setBottomSheetOpen(false)}
        title="Menu & Aksi Cepat"
        description="Geser ke bawah atau tekan Escape untuk menutup."
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setBottomSheetOpen(false);
              setPaletteOpen(true);
            }}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-[#1f1f1f] dark:text-gray-200"
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span>Cari cepat di Command Palette...</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            {flatLinks.map((item) => {
              const active = location.pathname === item.link;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setBottomSheetOpen(false);
                    navigate(item.link);
                  }}
                  className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#457b9d] bg-[#457b9d] text-white"
                      : "border-gray-200 bg-white text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-[#222222] dark:text-gray-100"
                  }`}
                >
                  <span className="shrink-0">
                    {renderIcon(item.icon, item.title)}
                  </span>
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
            <button
              type="button"
              onClick={() => {
                setBottomSheetOpen(false);
                navigate("/auth/profile");
              }}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-800 dark:border-gray-700 dark:bg-[#1f1f1f] dark:text-gray-100"
            >
              <Users className="size-4" aria-hidden="true" />
              <span>Profil</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBottomSheetOpen(false);
                setTimeout(() => setIsLogoutOpen(true), 180);
              }}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </PopupBottomSheet>

      {/* GLOBAL COMMAND PALETTE (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

      <LogoutModal
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
      />
    </>
  );
};

export default Layout;
