import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import type { Member } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MEMBER_GROUP_LABELS, type MemberGroup } from "@/lib/constants";
import { termStartYear } from "@/lib/terms";
import { ActionForm, ConfirmForm } from "@/components/admin/ActionForm";
import { TextInput } from "@/components/admin/fields";
import { AdminHeader, EditLink, Flash } from "@/components/admin/ui";
import { addPastTerm, deleteMember, deletePastTerm, endCurrentTerm, renamePastTerm } from "../../actions";

export const metadata = { title: "Council, WDC & staff" };

const CURRENT_GROUPS: MemberGroup[] = ["COUNCIL", "WDC", "ADMIN"];
const PAST_GROUPS = [
  { group: "PAST", title: "Councillors", addLabel: "Add councillor" },
  { group: "PAST_WDC", title: "Women's Development Committee", addLabel: "Add WDC member" },
] as const;

function MemberList({ list, showTerm = true }: { list: Member[]; showTerm?: boolean }) {
  return (
    <ul className="grid gap-2">
      {list.map((m) => (
        <li key={m.id} className="card flex items-center gap-4 p-3">
          <img src={m.photoUrl || "/images/avatar.svg"} alt="" className="size-12 shrink-0 rounded-full bg-aqua-soft object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-navy">
              {m.nameEn}
              {m.nameEn && m.nameDv && " · "}
              <span lang="dv">{m.nameDv}</span>
            </p>
            <p className="truncate text-xs text-navy/55">
              {m.roleEn || m.roleDv}
              {showTerm && m.term && ` · ${m.term}`} · order {m.order}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <EditLink href={`/admin/members/${m.id}`} />
            <ConfirmForm action={deleteMember} id={m.id} iconOnly />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AddLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="btn-ghost px-3 py-1.5">
      <Plus className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

export default async function MembersAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const past = sp.tab === "past";
  const [members, savedTerms] = await Promise.all([
    prisma.member.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.pastTerm.findMany(),
  ]);

  const pastMembers = members.filter((m) => m.group === "PAST" || m.group === "PAST_WDC");
  // Terms added here, plus any that so far only exist on a member record.
  const labels = [...new Set([...savedTerms.map((t) => t.label), ...pastMembers.map((m) => m.term)])].sort(
    (a, b) => termStartYear(b) - termStartYear(a),
  );
  const currentTerm = members.find((m) => m.group === "COUNCIL" && m.term)?.term ?? "";
  const [currentStart, currentEnd] = currentTerm.match(/\d{4}/g) ?? [];

  const tabClass = (active: boolean) => (active ? "btn-primary px-4 py-2" : "btn-outline px-4 py-2");

  return (
    <>
      <AdminHeader
        title="Council, WDC & staff"
        description="People shown on The Council page, in display order within each group."
        newHref={past ? undefined : "/admin/members/new"}
        newLabel="Add person"
      />
      <Flash saved={sp.saved} deleted={sp.deleted} />

      <nav className="mb-6 flex gap-2" aria-label="Member lists">
        <Link href="/admin/members" className={tabClass(!past)} aria-current={past ? undefined : "page"}>
          Current
        </Link>
        <Link href="/admin/members?tab=past" className={tabClass(past)} aria-current={past ? "page" : undefined}>
          Past terms ({labels.length})
        </Link>
      </nav>

      {past ? (
        <div className="grid gap-6">
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-navy">Add past term</h2>
            <ActionForm action={addPastTerm} submitLabel="Add past term" inline className="grid gap-3">
              <div className="grid max-w-md grid-cols-2 gap-3">
                <TextInput label="Start year" name="startYear" type="number" placeholder="2017" />
                <TextInput label="End year" name="endYear" type="number" placeholder="2021" />
              </div>
            </ActionForm>
          </div>

          {labels.length === 0 && <p className="card px-5 py-6 text-sm text-navy/55">No past terms yet.</p>}

          {labels.map((label) => {
            const inTerm = pastMembers.filter((m) => m.term === label);
            const saved = savedTerms.find((t) => t.label === label);
            const [start, end] = label.match(/\d{4}/g) ?? [];
            return (
              <section key={label} className="card p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-navy">
                    Term <bdi dir="ltr">{label || "(not set)"}</bdi>
                  </h2>
                  {saved && inTerm.length === 0 && (
                    <ConfirmForm action={deletePastTerm} id={saved.id} label="Remove term" confirmText="Remove this empty term?" />
                  )}
                </div>
                <details className="mb-4">
                  <summary className="btn-ghost inline-flex cursor-pointer list-none px-3 py-1.5 [&::-webkit-details-marker]:hidden">
                    <Pencil className="size-4" aria-hidden="true" />
                    Edit years
                  </summary>
                  <div className="mt-3 rounded-xl bg-aqua-soft p-4">
                    <ActionForm action={renamePastTerm} submitLabel="Save years" inline className="grid gap-3">
                      <input type="hidden" name="oldLabel" value={label} />
                      <div className="grid max-w-md grid-cols-2 gap-3">
                        <TextInput label="Start year" name="startYear" type="number" defaultValue={start} />
                        <TextInput label="End year" name="endYear" type="number" defaultValue={end} />
                      </div>
                      <p className="text-xs text-navy/60">Everyone listed in this term moves with it.</p>
                    </ActionForm>
                  </div>
                </details>
                <div className="grid gap-5">
                  {PAST_GROUPS.map((g) => {
                    const list = inTerm.filter((m) => m.group === g.group);
                    return (
                      <div key={g.group}>
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <h3 className="text-sm font-bold text-teal">
                            {g.title} <span className="font-normal text-navy/45">({list.length})</span>
                          </h3>
                          <AddLink href={`/admin/members/new?group=${g.group}&term=${encodeURIComponent(label)}`} label={g.addLabel} />
                        </div>
                        {list.length > 0 && <MemberList list={list} showTerm={false} />}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-8">
          {CURRENT_GROUPS.map((group) => {
            const list = members.filter((m) => m.group === group);
            return (
              <section key={group}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="font-bold text-navy">
                    {MEMBER_GROUP_LABELS[group]} <span className="font-normal text-navy/45">({list.length})</span>
                  </h2>
                  <AddLink href={`/admin/members/new?group=${group}`} label="Add" />
                </div>
                {list.length === 0 ? (
                  <p className="card px-5 py-6 text-sm text-navy/55">Nobody listed in this group yet.</p>
                ) : (
                  <MemberList list={list} />
                )}
              </section>
            );
          })}

          <details className="card p-5">
            <summary className="cursor-pointer font-bold text-navy">End current term (after an election)</summary>
            <p className="my-3 max-w-2xl text-sm text-navy/65">
              Copies everyone in the current Council and WDC into Past terms, with their name, role and photo. Secretariat staff are not
              copied. The current lists stay as they are, so edit or replace them afterwards with the new members.
            </p>
            <ActionForm action={endCurrentTerm} submitLabel="Copy to past terms" inline className="grid gap-3">
              <div className="grid max-w-md grid-cols-2 gap-3">
                <TextInput label="Term start year" name="startYear" type="number" defaultValue={currentStart} />
                <TextInput label="Term end year" name="endYear" type="number" defaultValue={currentEnd} />
              </div>
              <label className="flex items-center gap-2 text-sm text-navy">
                <input type="checkbox" name="confirm" data-reset-on-save />
                This term has ended. Copy its members to Past terms.
              </label>
            </ActionForm>
          </details>
        </div>
      )}
    </>
  );
}
