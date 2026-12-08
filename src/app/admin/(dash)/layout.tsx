import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { accessForPath, allows, areaForPath } from "@/lib/roles";
import { getSite } from "@/lib/site";
import { Sidebar } from "@/components/admin/Sidebar";
import { logout } from "../actions";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  // Opening a page that belongs to an area the role cannot reach (for example by typing the address) goes back to the dashboard.
  const path = (await headers()).get("x-admin-path") ?? "";
  const area = areaForPath(path);
  if (area && !allows(admin.rights, area, accessForPath(path))) redirect("/admin?denied=1");

  const seesInbox = allows(admin.rights, "inbox");
  const [site, inboxCount, requestCount] = await Promise.all([
    getSite(),
    seesInbox ? prisma.submission.count({ where: { status: "NEW" } }) : 0,
    seesInbox ? prisma.serviceRequest.count({ where: { status: "NEW" } }) : 0,
  ]);

  return (
    <div className="min-h-dvh">
      <Sidebar
        councilName={site.councilNameEn || "Dhonfanu Council"}
        logoUrl={site.logoUrl || "/images/logo.svg"}
        username={admin.username}
        displayName={admin.name || admin.username}
        role={admin.role}
        rights={admin.rights}
        inboxCount={inboxCount}
        requestCount={requestCount}
        logoutAction={logout}
      />
      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
