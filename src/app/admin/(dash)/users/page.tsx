import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import {
  AREA_LABELS,
  LEVELS,
  LEVEL_LABELS,
  ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  SHAREABLE_AREAS,
  isRole,
  resolveRights,
} from "@/lib/roles";
import { ActionForm } from "@/components/admin/ActionForm";
import { Checkbox, Select, TextInput } from "@/components/admin/fields";
import { AdminHeader, Pill } from "@/components/admin/ui";
import { createUser, resetRolePermissions, resetUserPassword, saveRolePermissions, updateUser } from "./actions";

export const metadata = { title: "Users & roles" };

const roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export default async function UsersAdmin() {
  const me = await requireAdmin("setup", "view");
  const [users, savedRights] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: [{ active: "desc" }, { username: "asc" }] }),
    prisma.rolePermission.findMany(),
  ]);
  const editableRoles = ROLES.filter((r) => r !== "ADMIN");
  const rightsOf = (role: string) =>
    resolveRights(
      role,
      savedRights.filter((r) => r.role === role),
    );

  return (
    <>
      <AdminHeader
        title="Users & roles"
        description="Everyone who can sign in to this admin. Give each person their own account so activity can be traced."
      />

      <div className="grid gap-6">
        <section className="card p-5">
          <h2 className="font-bold text-navy">What each role can do</h2>
          <p className="mb-4 mt-0.5 text-sm text-navy/60">
            Choose what each role may do in each part of the admin. Changes apply to everyone in that role straight away. Administrators always
            have full access, and only administrators can manage users, settings and E-Services.
          </p>
          <ActionForm action={saveRolePermissions} submitLabel="Save permissions" inline className="grid gap-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] border-separate border-spacing-y-2 text-left text-sm">
                <thead>
                  <tr className="align-bottom text-navy">
                    <th scope="col" className="pb-1 pe-3 font-semibold">
                      Part of the admin
                    </th>
                    <th scope="col" className="pb-1 pe-3 font-semibold">
                      {ROLE_LABELS.ADMIN}
                    </th>
                    {editableRoles.map((r) => (
                      <th key={r} scope="col" className="pb-1 pe-3 font-semibold">
                        {ROLE_LABELS[r]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SHAREABLE_AREAS.map((area) => (
                    <tr key={area}>
                      <th scope="row" className="rounded-s-xl bg-canvas py-3 pe-3 ps-4 font-normal">
                        <span className="block font-semibold text-navy">{AREA_LABELS[area].title}</span>
                        <span className="block text-xs text-navy/55">{AREA_LABELS[area].detail}</span>
                      </th>
                      <td className="bg-canvas pe-3 text-navy/55">{LEVEL_LABELS.write}</td>
                      {editableRoles.map((r, i) => (
                        <td key={r} className={`bg-canvas py-2 pe-3 ${i === editableRoles.length - 1 ? "rounded-e-xl" : ""}`}>
                          <select
                            name={`${r}.${area}`}
                            defaultValue={rightsOf(r)[area]}
                            aria-label={`${ROLE_LABELS[r]}: ${AREA_LABELS[area].title}`}
                            className="input min-w-[8.5rem] py-2"
                          >
                            {LEVELS.map((l) => (
                              <option key={l} value={l}>
                                {LEVEL_LABELS[l]}
                              </option>
                            ))}
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ActionForm>
          <div className="mt-3 border-t border-navy/10 pt-3">
            <ActionForm action={resetRolePermissions} submitLabel="Restore defaults" inline className="grid gap-2">
              <p className="text-xs text-navy/55">Defaults: Editors edit content only. Service officers handle the inbox and read the rest. Viewers read everything.</p>
            </ActionForm>
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            {ROLES.map((r) => (
              <div key={r} className="rounded-xl bg-canvas px-4 py-3">
                <dt className="font-bold text-navy">{ROLE_LABELS[r]}</dt>
                <dd className="text-navy/65">{ROLE_DESCRIPTIONS[r]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 font-bold text-navy">Add a user</h2>
          <ActionForm action={createUser} submitLabel="Add user" inline resetOnSave className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <TextInput label="Name" name="name" required />
              <TextInput label="Username" name="username" required hint="Used to sign in. Lower-case, no spaces." />
              <Select label="Role" name="role" defaultValue="EDITOR" options={roleOptions} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextInput label="Email" name="email" type="email" required />
              <TextInput label="Job title" name="jobTitle" placeholder="Council Secretary" />
              <TextInput label="Phone" name="phone" type="tel" placeholder="+960 …" />
            </div>
          </ActionForm>
          <p className="mt-3 text-xs text-navy/55">A temporary password is generated and shown once after you add the user.</p>
        </section>

        <section>
          <h2 className="mb-3 font-bold text-navy">
            Users <span className="font-normal text-navy/45">({users.length})</span>
          </h2>
          <ul className="grid gap-3">
            {users.map((u) => (
              <li key={u.id} className="card p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="font-bold text-navy">{u.name || u.username}</span>
                  <span className="text-sm text-navy/55">@{u.username}</span>
                  {u.jobTitle && <span className="text-sm text-navy/70">· {u.jobTitle}</span>}
                  <Pill tone={u.role === "ADMIN" ? "navy" : "teal"}>{isRole(u.role) ? ROLE_LABELS[u.role] : u.role}</Pill>
                  {!u.active && <Pill tone="muted">Disabled</Pill>}
                  {u.id === me.uid && <Pill tone="aqua">You</Pill>}
                  <span className="ms-auto text-xs text-navy/50">
                    {u.lastLoginAt ? `Last sign-in ${formatDateTime(u.lastLoginAt, "en")}` : "Never signed in"}
                  </span>
                </div>
                <ActionForm action={updateUser} submitLabel="Save" inline className="grid gap-3">
                  <input type="hidden" name="id" value={u.id} />
                  <div className="grid items-start gap-3 sm:grid-cols-[1fr_12rem]">
                    <TextInput label="Name" name="name" defaultValue={u.name} required />
                    <Select label="Role" name="role" defaultValue={isRole(u.role) ? u.role : "VIEWER"} options={roleOptions} />
                  </div>
                  <div className="grid items-start gap-3 sm:grid-cols-3">
                    <TextInput label="Email" name="email" type="email" defaultValue={u.email} />
                    <TextInput label="Job title" name="jobTitle" defaultValue={u.jobTitle} />
                    <TextInput label="Phone" name="phone" type="tel" defaultValue={u.phone} />
                  </div>
                  <Checkbox label="Account is active" name="active" defaultChecked={u.active} hint="Untick to stop this person signing in. Their history is kept." />
                </ActionForm>
                <div className="mt-4 border-t border-navy/10 pt-4">
                  <ActionForm action={resetUserPassword} submitLabel="Reset password" inline className="grid gap-2">
                    <input type="hidden" name="id" value={u.id} />
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
