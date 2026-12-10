"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/context";
import { useAdminAuth } from "@/lib/admin/context";
import { ADMIN_NAV_GROUPS, adminHref } from "@/lib/admin/nav.config.mjs";
import { filterNavGroupsForRole } from "@/lib/admin/navPermissions.mjs";
import AdminApiStatusBanner from "./AdminApiStatusBanner";

type NavItem = { slug: string; label: string };
type NavGroup = { id: string; label: string; items: NavItem[] };

const GROUP_KEYS: Record<string, string> = {
  overview: "admin.groupOverview",
  catalog: "admin.groupCatalog",
  commerce: "admin.groupCommerce",
  marketing: "admin.groupMarketing",
  crm: "admin.groupCrm",
  logistics: "admin.groupLogistics",
  suppliers: "admin.groupSuppliers",
  platform: "admin.groupPlatform",
};

const ITEM_KEYS: Record<string, string> = {
  "": "admin.itemDashboard",
  products: "admin.itemProducts",
  catalog: "admin.itemCatalog",
  orders: "admin.itemOrders",
  "contact-submissions": "admin.itemContact",
  logistics: "admin.itemLogistics",
  suppliers: "admin.itemSuppliers",
};

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/admin/") {
    return pathname === "/admin/" || pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(href);
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLocale();
  const { user, logout } = useAdminAuth();
  const visibleNavGroups = filterNavGroupsForRole(ADMIN_NAV_GROUPS, user?.role || "");

  async function handleLogout() {
    await logout();
    router.push("/admin/login/");
  }

  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <strong>BUZZARD</strong>
          <span>Admin</span>
        </div>
        <nav className="admin-nav">
          {visibleNavGroups.map((group: NavGroup) => (
            <div key={group.id} className="admin-nav-group">
              <p className="admin-nav-group-label">{GROUP_KEYS[group.id] ? t(GROUP_KEYS[group.id]) : group.label}</p>
              {group.items.map((item: NavItem) => {
                const href = adminHref(item.slug);
                const itemKey = ITEM_KEYS[item.slug];
                return (
                  <Link
                    key={item.slug || "dashboard"}
                    href={href}
                    className={isNavActive(pathname, href) ? "active" : ""}
                  >
                    {itemKey ? t(itemKey) : item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="admin-user">
          <p>{user?.name}</p>
          <small>{user?.role}</small>
          <button type="button" className="shop-btn-secondary" onClick={handleLogout}>
            {t("admin.logout")}
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <AdminApiStatusBanner />
        {children}
      </main>
    </div>
  );
}
