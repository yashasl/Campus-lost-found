import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PackageSearch,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Logo from "../components/Logo";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { notificationsApi } from "../api/notifications";

const USER_SECTIONS = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Browse",
    items: [
      { label: "Lost items", href: "/app/items/lost", icon: PackageSearch },
      { label: "Found items", href: "/app/items/found", icon: PackageCheck },
    ],
  },
  {
    label: "Report",
    items: [
      { label: "Report lost item", href: "/app/report/lost", icon: FilePlus2 },
      { label: "Report found item", href: "/app/report/found", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Activity",
    items: [
      { label: "My reports", href: "/app/my-reports", icon: ClipboardList },
      { label: "My claims", href: "/app/my-claims", icon: BadgeCheck },
      { label: "Notifications", href: "/app/notifications", icon: Bell, badge: true },
    ],
  },
];

const ADMIN_SECTIONS = [
  {
    label: "Overview",
    items: [{ label: "Admin dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Management",
    items: [
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Items & reports", href: "/admin/items", icon: PackageSearch },
      { label: "Ownership claims", href: "/admin/claims", icon: ShieldCheck },
      { label: "Notifications", href: "/admin/notifications", icon: Bell, badge: true },
    ],
  },
];

function isActivePath(pathname, href, adminRoot = false) {
  if (adminRoot && href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function DashboardShell({ admin = false }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const sections = admin ? ADMIN_SECTIONS : USER_SECTIONS;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      notificationsApi
        .unreadCount()
        .then(({ data }) => {
          if (!cancelled) setUnread(data.unread_count || 0);
        })
        .catch(() => {});
    };
    load();
    const handleChange = () => load();
    window.addEventListener("notifications:changed", handleChange);
    const interval = window.setInterval(load, 60000);
    return () => {
      cancelled = true;
      window.removeEventListener("notifications:changed", handleChange);
      window.clearInterval(interval);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-ink-950 text-white">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Logo light to={admin ? "/admin" : "/app/dashboard"} />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {admin ? "Admin console" : "Campus portal"}
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </div>
      </div>

      <nav className="mt-5 flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
              {section.label}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(location.pathname, item.href, admin);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={`nav-link ${active ? "nav-link-active" : ""}`}
                  >
                    <Icon className={`h-[18px] w-[18px] ${active ? "text-primary-300" : "text-slate-400"}`} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && unread > 0 ? (
                      <span className="rounded-full bg-primary-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        <div className="border-t border-white/10 pt-4">
          {admin ? (
            <Link to="/app/dashboard" className="nav-link">
              <ArrowLeftRight className="h-[18px] w-[18px] text-slate-400" />
              Campus site
            </Link>
          ) : user?.role === "admin" ? (
            <Link to="/admin" className="nav-link">
              <ShieldCheck className="h-[18px] w-[18px] text-amber-300" />
              Admin dashboard
            </Link>
          ) : null}
        </div>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar name={user?.full_name} size="md" dark />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
            <p className="truncate text-xs capitalize text-slate-400">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 lg:block">{SidebarContent}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-fade-in shadow-2xl">
            {SidebarContent}
          </div>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-950">
                {admin ? "Administration" : `Welcome back, ${user?.full_name?.split(" ")[0] || "there"}`}
              </p>
              <p className="truncate text-xs text-slate-500">
                {admin ? "Moderate reports and keep the campus connected" : "Campus Lost & Found"}
              </p>
            </div>

            <Link
              to={admin ? "/admin/notifications" : "/app/notifications"}
              className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-slate-300 hover:text-primary-600"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            >
              <Bell className="h-[18px] w-[18px]" />
              {unread > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </Link>

            <div className="hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 shadow-sm sm:flex">
              <Avatar name={user?.full_name} size="sm" />
              <div className="leading-tight">
                <p className="max-w-36 truncate text-xs font-semibold text-ink-950">{user?.full_name}</p>
                <p className="text-[10px] capitalize text-slate-500">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
