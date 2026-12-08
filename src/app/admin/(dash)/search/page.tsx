import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { allows } from "@/lib/roles";
import { AdminHeader, EmptyRow } from "@/components/admin/ui";

export const metadata = { title: "Search" };

type Hit = { key: string; title: string; sub: string; href: string };
type Group = { label: string; hits: Hit[] };

/** One search across everything the signed-in user is allowed to open. */
export default async function AdminSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await requireAdmin();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const groups: Group[] = [];

  /** Every word must appear in at least one of the fields. */
  const match = (fields: string[]) => ({ AND: words.map((w) => ({ OR: fields.map((f) => ({ [f]: { contains: w } })) })) });
  const take = 8;

  if (words.length) {
    const jobs: Promise<void>[] = [];
    const add = (label: string, run: () => Promise<Hit[]>) =>
      jobs.push(run().then((hits) => void (hits.length && groups.push({ label, hits }))));

    if (allows(admin.rights, "inbox")) {
      add("Service requests", async () =>
        (await prisma.serviceRequest.findMany({ where: match(["reference", "name", "phone", "nationalId", "email", "serviceTitleEn"]), orderBy: { createdAt: "desc" }, take })).map((r) => ({
          key: `r${r.id}`,
          title: `${r.reference} · ${r.name}`,
          sub: r.serviceTitleEn || "Service request",
          href: `/admin/requests?q=${encodeURIComponent(r.reference)}`,
        })),
      );
      add("Citizen inbox", async () =>
        (await prisma.submission.findMany({ where: match(["reference", "name", "phone", "email", "subject", "message"]), orderBy: { createdAt: "desc" }, take })).map((m) => ({
          key: `m${m.id}`,
          title: `${m.reference} · ${m.name}`,
          sub: m.subject || m.message.slice(0, 80),
          href: `/admin/submissions?q=${encodeURIComponent(m.reference)}`,
        })),
      );
    }
    if (allows(admin.rights, "content")) {
      add("Announcements & tenders", async () =>
        (await prisma.announcement.findMany({ where: match(["titleEn", "titleDv", "refNumber"]), orderBy: { publishDate: "desc" }, take })).map((a) => ({
          key: `a${a.id}`,
          title: a.titleEn || a.titleDv,
          sub: a.refNumber || "Announcement",
          href: `/admin/announcements/${a.id}`,
        })),
      );
      add("News & updates", async () =>
        (await prisma.news.findMany({ where: match(["titleEn", "titleDv"]), orderBy: { publishedAt: "desc" }, take })).map((n) => ({
          key: `n${n.id}`,
          title: n.titleEn || n.titleDv,
          sub: n.published ? "Published" : "Draft",
          href: `/admin/news/${n.id}`,
        })),
      );
      add("Downloads", async () =>
        (await prisma.document.findMany({ where: match(["titleEn", "titleDv", "keywords", "fileName"]), orderBy: { publishedAt: "desc" }, take })).map((d) => ({
          key: `d${d.id}`,
          title: d.titleEn || d.titleDv,
          sub: d.fileName,
          href: `/admin/documents/${d.id}`,
        })),
      );
    }
    if (allows(admin.rights, "people")) {
      add("Council, WDC & staff", async () =>
        (await prisma.member.findMany({ where: match(["nameEn", "nameDv", "email", "phone"]), take })).map((m) => ({
          key: `p${m.id}`,
          title: m.nameEn || m.nameDv,
          sub: m.roleEn,
          href: `/admin/members/${m.id}`,
        })),
      );
    }
    if (allows(admin.rights, "setup")) {
      add("E-Services", async () =>
        (await prisma.service.findMany({ where: match(["titleEn", "titleDv"]), take })).map((s) => ({
          key: `s${s.id}`,
          title: s.titleEn || s.titleDv,
          sub: "Service",
          href: `/admin/services/${s.id}`,
        })),
      );
    }
    await Promise.all(jobs);
  }

  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  return (
    <>
      <AdminHeader title="Search" description="Find a request by reference number or name, a message, a news story, an announcement, a download or a person." />
      <form action="/admin/search" role="search" className="mb-6 flex gap-2">
        <label htmlFor="admin-q" className="sr-only">
          Search the admin
        </label>
        <input id="admin-q" name="q" type="search" defaultValue={q} placeholder="Reference, name, title…" className="input flex-1" autoFocus />
        <button type="submit" className="btn-primary">
          <Search className="size-4" aria-hidden="true" />
          Search
        </button>
      </form>

      {!words.length ? null : total === 0 ? (
        <EmptyRow text={`Nothing found for "${q}".`} />
      ) : (
        <div className="grid gap-5">
          {groups.map((g) => (
            <section key={g.label}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-navy/55">{g.label}</h2>
              <ul className="card divide-y divide-navy/10">
                {g.hits.map((h) => (
                  <li key={h.key}>
                    <Link href={h.href} className="block px-5 py-3 hover:bg-canvas">
                      <span className="block font-semibold text-navy">{h.title}</span>
                      {h.sub && <span className="block truncate text-sm text-navy/60">{h.sub}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
