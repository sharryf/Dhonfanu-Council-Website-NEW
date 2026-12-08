"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ClipboardList,
  ExternalLink,
  FileText,
  Gavel,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  BellRing,
  Menu,
  Newspaper,
  Search,
  Settings,
  ShieldCheck,
  TreePalm,
  Users,
  X,
  Zap,
} from "lucide-react";
import { ROLE_LABELS, allows, isRole, type Area, type Rights } from "@/lib/roles";

/** editOnly: the page is a form with nothing to read, so it is hidden from people who can only view. */
type NavLink = { href: string; label: string; icon: typeof Inbox; editOnly?: boolean };
type Group = { label: string; area: Area; links: NavLink[] };

/** The menu is grouped by kind of work; a group only shows when the signed-in role can open it. */
const GROUPS: Group[] = [
  {
    label: "Inbox",
    area: "inbox",
    links: [
      { href: "/admin/requests", label: "Service requests", icon: ClipboardList },
      { href: "/admin/submissions", label: "Citizen inbox", icon: Inbox },
    ],
  },
  {
    label: "Content",
    area: "content",
    links: [
      { href: "/admin/announcements", label: "Announcements & tenders", icon: Megaphone },
      { href: "/admin/news", label: "News & updates", icon: Newspaper },
      { href: "/admin/decisions", label: "Meetings & decisions", icon: Gavel },
      { href: "/admin/documents", label: "Downloads", icon: FileText },
      { href: "/admin/ticker", label: "Urgent notice ticker", icon: BellRing, editOnly: true },
    ],
  },
  {
    label: "People & place",
    area: "people",
    links: [
      { href: "/admin/members", label: "Council, WDC & staff", icon: Users },
      { href: "/admin/island", label: "Island profile", icon: TreePalm, editOnly: true },
    ],
  },
  {
    label: "Setup",
    area: "setup",
    links: [
      { href: "/admin/services", label: "E-Services", icon: Zap },
      { href: "/admin/settings", label: "Site settings", icon: Settings },
      { href: "/admin/users", label: "Users & roles", icon: ShieldCheck },
    ],
  },
];

export function Sidebar({
  councilName,
  logoUrl,
  username,
  displayName,
  role,
  rights,
  inboxCount,
  requestCount,
  logoutAction,
}: {
  councilName: string;
  logoUrl: string;
  username: string;
  displayName: string;
  role: string;
  rights: Rights;
  inboxCount: number;
  requestCount: number;
  logoutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const groups = GROUPS.filter((g) => allows(rights, g.area, "view")).map((g) => ({
    ...g,
    links: g.links.filter((l) => !l.editOnly || allows(rights, g.area, "write")),
  }));
  const initial = (displayName || username).trim().charAt(0).toUpperCase();

  const linkClass = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
      active ? "bg-teal text-white" : "hover:bg-white/10 hover:text-white"
    }`;
  const badge = (n: number) =>
    n > 0 && <span className="rounded-full bg-aqua px-2 text-xs font-bold text-navy">{n}</span>;

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between bg-navy px-4 text-white lg:hidden">
        <span className="flex items-center gap-2 text-sm font-bold">
          <img src={logoUrl} alt="" className="size-8 rounded-full bg-white p-0.5" />
          Admin
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex size-10 items-center justify-center rounded-xl bg-white/10"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      <aside
        className={`navy-pattern fixed inset-y-0 left-0 z-30 w-64 flex-col text-white/80 lg:flex ${open ? "flex pt-14 lg:pt-0" : "hidden"}`}
      >
        <div className="hidden items-center gap-3 border-b border-white/10 px-5 py-4 lg:flex">
          <img src={logoUrl} alt="" className="size-10 rounded-full bg-white object-contain p-0.5" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{councilName}</p>
            <p className="text-xs text-aqua">Content management</p>
          </div>
        </div>

        <form action="/admin/search" role="search" className="px-3 pt-3" onSubmit={() => setOpen(false)}>
          <label htmlFor="admin-nav-q" className="sr-only">
            Search the admin
          </label>
          <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 ring-1 ring-white/15 focus-within:ring-aqua">
            <Search className="size-4 shrink-0 text-white/60" aria-hidden="true" />
            <input
              id="admin-nav-q"
              name="q"
              type="search"
              required
              minLength={2}
              maxLength={80}
              placeholder="Search…"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-white/50 focus:outline-none"
            />
          </div>
        </form>

        <nav aria-label="Admin" className="flex-1 overflow-y-auto p-3">
          <Link href="/admin" onClick={() => setOpen(false)} aria-current={isActive("/admin") ? "page" : undefined} className={linkClass(isActive("/admin"))}>
            <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">Dashboard</span>
          </Link>

          {groups.map((group) => (
            <div key={group.label} className="mt-4">
              <p className="px-3 pb-1 text-[0.7rem] font-bold uppercase tracking-wider text-white/40">{group.label}</p>
              <ul className="grid gap-0.5">
                {group.links.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <li key={link.href}>
                      <Link href={link.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={linkClass(active)}>
                        <link.icon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1">{link.label}</span>
                        {link.href === "/admin/submissions" && badge(inboxCount)}
                        {link.href === "/admin/requests" && badge(requestCount)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="grid gap-1 border-t border-white/10 p-3">
          <Link
            href="/admin/account"
            onClick={() => setOpen(false)}
            aria-current={isActive("/admin/account") ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 ${isActive("/admin/account") ? "bg-teal text-white" : "hover:bg-white/10"}`}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-aqua text-sm font-extrabold text-navy" aria-hidden="true">
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-white">{displayName}</span>
              <span className="block truncate text-xs text-white/55">{isRole(role) ? ROLE_LABELS[role] : role} · My account</span>
            </span>
          </Link>
          <div className="grid grid-cols-2 gap-1">
            <a href="/" target="_blank" rel="noopener" className="flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-white/10 hover:text-white">
              <ExternalLink className="size-4" aria-hidden="true" />
              Public site
            </a>
            <form action={logoutAction}>
              <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-white/10 hover:text-white">
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
