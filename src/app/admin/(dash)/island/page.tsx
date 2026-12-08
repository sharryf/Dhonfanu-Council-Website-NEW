import { ArrowDown, ArrowUp, ImagePlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { MAX_PAGE_PHOTOS, PAGE_KEYS } from "@/lib/constants";
import { ActionForm, ConfirmForm } from "@/components/admin/ActionForm";
import { Bilingual, FileInput, Grid, IconSelect, Select, TextInput } from "@/components/admin/fields";
import { AdminHeader } from "@/components/admin/ui";
import {
  addPagePhotos,
  deleteFacility,
  deletePagePhoto,
  deleteStat,
  movePagePhoto,
  saveFacility,
  savePageContent,
  savePagePhoto,
  saveStat,
} from "../../actions";

export const metadata = { title: "Island profile" };

const FALLBACK_IMAGE: Record<string, string> = {
  "about.intro": "/images/aerial.svg",
  "about.history": "/images/harbor.svg",
  "about.hanifaru": "/images/manta.svg",
};

export default async function IslandAdmin() {
  const [contents, photos, stats, facilities] = await Promise.all([
    prisma.pageContent.findMany(),
    prisma.pagePhoto.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.islandStat.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.facility.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const byKey = new Map(contents.map((c) => [c.key, c]));

  return (
    <>
      <AdminHeader
        title="Island profile"
        description="Text for About Dhonfanu and The Council pages, island statistics and the facilities directory."
      />

      <nav className="mb-6 flex flex-wrap gap-2 text-sm" aria-label="Sections">
        <a href="#texts" className="btn-outline px-3 py-1.5">Page texts</a>
        <a href="#stats" className="btn-outline px-3 py-1.5">Island statistics</a>
        <a href="#facilities" className="btn-outline px-3 py-1.5">Facilities</a>
      </nav>

      <section id="texts" className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold text-navy">Page texts</h2>
        <div className="grid gap-4">
          {PAGE_KEYS.map((def) => {
            const c = byKey.get(def.key);
            return (
              <details key={def.key} className="card group" open={def.key === "about.intro"}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                  {def.label}
                  <span className="text-xs font-normal text-teal group-open:hidden">Edit</span>
                </summary>
                <div className="border-t border-navy/5 p-5">
                  <ActionForm action={savePageContent} inline className="grid gap-5" submitLabel="Save text">
                    <input type="hidden" name="key" value={def.key} />
                    {def.key === "about.hanifaru" && (
                      <Bilingual
                        label="Label above the heading (the small pill)"
                        name="badge"
                        en={byKey.get("about.hanifaru.badge")?.titleEn}
                        dv={byKey.get("about.hanifaru.badge")?.titleDv}
                        hint="Leave empty to show the standard “UNESCO Biosphere Reserve”."
                      />
                    )}
                    <Bilingual label="Heading" name="title" en={c?.titleEn} dv={c?.titleDv} />
                    <Bilingual label="Text" name="body" en={c?.bodyEn} dv={c?.bodyDv} multiline rows={7} />
                    {def.hasImage && <FileInput label="Image" name="image" kind="image" currentUrl={c?.imageUrl} fallbackUrl={FALLBACK_IMAGE[def.key]} />}
                  </ActionForm>
                  {def.hasPhotos && <PhotoList pageKey={def.key} photos={photos.filter((p) => p.pageKey === def.key)} />}
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section id="stats" className="mt-10 scroll-mt-20">
        <h2 className="text-lg font-bold text-navy">Island statistics</h2>
        <p className="mb-3 text-sm text-navy/60">Shown on the home page (first four) and on About Dhonfanu. Numbers go in the navy band; distances become stops on the route from Dhonfanu, so give a distance the place name as its label (e.g. Hanifaru Bay). Start a value with ~ to mark it as approximate.</p>
        <div className="grid gap-3">
          {stats.map((s) => (
            <div key={s.id} className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
              <ActionForm action={saveStat} inline className="grid flex-1 gap-3" submitLabel="Save">
                <input type="hidden" name="id" value={s.id} />
                <StatFields s={s} />
              </ActionForm>
              <ConfirmForm action={deleteStat} id={s.id} confirmText="Delete this statistic?" iconOnly />
            </div>
          ))}
          <details className="card">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-teal [&::-webkit-details-marker]:hidden">+ Add a statistic</summary>
            <div className="border-t border-navy/5 p-4">
              <ActionForm key={`new-stat-${stats.length}`} action={saveStat} inline className="grid gap-3" submitLabel="Add statistic">
                <StatFields />
              </ActionForm>
            </div>
          </details>
        </div>
      </section>

      <section id="facilities" className="mt-10 scroll-mt-20">
        <h2 className="text-lg font-bold text-navy">Facilities directory</h2>
        <p className="mb-3 text-sm text-navy/60">Public services and places on the island, listed on About Dhonfanu with a photo and a call button.</p>
        <div className="grid gap-3">
          {facilities.map((f) => (
            <div key={f.id} className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
              <ActionForm action={saveFacility} inline className="grid flex-1 gap-3" submitLabel="Save">
                <input type="hidden" name="id" value={f.id} />
                <FacilityFields f={f} />
              </ActionForm>
              <ConfirmForm action={deleteFacility} id={f.id} confirmText="Delete this facility?" iconOnly />
            </div>
          ))}
          <details className="card">
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-teal [&::-webkit-details-marker]:hidden">+ Add a facility</summary>
            <div className="border-t border-navy/5 p-4">
              <ActionForm key={`new-facility-${facilities.length}`} action={saveFacility} inline className="grid gap-3" submitLabel="Add facility">
                <FacilityFields />
              </ActionForm>
            </div>
          </details>
        </div>
      </section>
    </>
  );
}

type Photo = { id: number; url: string; captionEn: string; captionDv: string };

/** The slideshow photos of one text block: captions, order and delete, plus an upload box for more. */
function PhotoList({ pageKey, photos }: { pageKey: string; photos: Photo[] }) {
  const room = MAX_PAGE_PHOTOS - photos.length;
  return (
    <div className="mt-6 border-t border-navy/5 pt-5">
      <h3 className="font-semibold text-navy">Photos</h3>
      <p className="mb-3 text-sm text-navy/60">
        Shown as a slideshow beside the text, changing every few seconds. The first photo shows first, and on the home page. Wide landscape
        photos work best. Without photos, the illustration is shown.
      </p>
      {photos.length > 0 && (
        <ol className="mb-4 grid gap-3">
          {photos.map((p, i) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-xl bg-canvas p-3 lg:flex-row lg:items-end">
              <div className="relative shrink-0">
                <img src={p.url} alt="" className="h-20 w-32 rounded-lg bg-white object-cover ring-1 ring-navy/10" />
                <span className="absolute start-1.5 top-1.5 rounded-full bg-navy/85 px-2 py-0.5 text-xs font-semibold text-white">
                  {i === 0 ? "First" : `#${i + 1}`}
                </span>
              </div>
              <ActionForm action={savePagePhoto} inline className="grid flex-1 gap-3" submitLabel="Save caption">
                <input type="hidden" name="id" value={p.id} />
                <Grid cols={2}>
                  <TextInput label="Caption (English, optional)" name="captionEn" defaultValue={p.captionEn} />
                  <TextInput label="Caption (ދިވެހި)" name="captionDv" defaultValue={p.captionDv} dv />
                </Grid>
              </ActionForm>
              <div className="flex gap-2">
                <MoveButton id={p.id} direction="up" disabled={i === 0} />
                <MoveButton id={p.id} direction="down" disabled={i === photos.length - 1} />
                <ConfirmForm action={deletePagePhoto} id={p.id} confirmText="Delete this photo?" iconOnly />
              </div>
            </li>
          ))}
        </ol>
      )}
      {room > 0 ? (
        <ActionForm action={addPagePhotos} inline resetOnSave className="grid gap-3" submitLabel="Upload photos">
          <input type="hidden" name="key" value={pageKey} />
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-navy/20 bg-canvas p-5 text-center text-sm text-navy/70 hover:border-teal">
            <ImagePlus className="size-6 text-teal" aria-hidden="true" />
            <span>
              <span className="font-semibold text-teal">Choose photos</span> — you can pick several at once (up to {room} more)
            </span>
            <span className="text-xs text-navy/50">JPG, PNG, WebP or GIF, up to 5 MB each.</span>
            <input type="file" name="photos" multiple accept="image/png,image/jpeg,image/webp,image/gif" className="text-xs file:me-3 file:rounded-lg file:border-0 file:bg-teal file:px-3 file:py-1.5 file:text-white" />
          </label>
        </ActionForm>
      ) : (
        <p className="text-sm text-navy/60">This slideshow is full ({MAX_PAGE_PHOTOS} photos). Delete one to add another.</p>
      )}
    </div>
  );
}

function MoveButton({ id, direction, disabled }: { id: number; direction: "up" | "down"; disabled: boolean }) {
  const label = direction === "up" ? "Move earlier" : "Move later";
  const Arrow = direction === "up" ? ArrowUp : ArrowDown;
  return (
    <form action={movePagePhoto}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="direction" value={direction} />
      <button type="submit" disabled={disabled} className="btn-outline px-2.5 py-2 disabled:opacity-30" aria-label={label} title={label}>
        <Arrow className="size-4" aria-hidden="true" />
      </button>
    </form>
  );
}

type Stat = { kind: string; labelEn: string; labelDv: string; value: string; unitEn: string; unitDv: string; icon: string; order: number };
type FacilityRow = { photoUrl: string; nameEn: string; nameDv: string; descriptionEn: string; descriptionDv: string; phone: string; icon: string; order: number };

function StatFields({ s }: { s?: Stat }) {
  return (
    <>
      <Bilingual label="Label" name="label" en={s?.labelEn} dv={s?.labelDv} />
      <Grid cols={4}>
        <TextInput label="Value" name="value" defaultValue={s?.value} required placeholder="512" />
        <TextInput label="Unit (English)" name="unitEn" defaultValue={s?.unitEn} placeholder="km" />
        <TextInput label="Unit (ދިވެހި)" name="unitDv" defaultValue={s?.unitDv} dv />
        <TextInput label="Order" name="order" type="number" defaultValue={s?.order ?? 10} />
      </Grid>
      <Grid cols={2}>
        <Select
          label="Shows as"
          name="kind"
          defaultValue={s?.kind ?? "NUMBER"}
          options={[
            { value: "NUMBER", label: "Number (navy band)" },
            { value: "DISTANCE", label: "Distance (route line)" },
          ]}
        />
        <IconSelect defaultValue={s?.icon ?? "Users"} />
      </Grid>
    </>
  );
}

function FacilityFields({ f }: { f?: FacilityRow }) {
  return (
    <>
      <Bilingual label="Name" name="name" en={f?.nameEn} dv={f?.nameDv} />
      <Bilingual label="Description" name="description" en={f?.descriptionEn} dv={f?.descriptionDv} />
      <Grid cols={3}>
        <TextInput label="Phone" name="phone" defaultValue={f?.phone} />
        <IconSelect defaultValue={f?.icon ?? "Building2"} />
        <TextInput label="Order" name="order" type="number" defaultValue={f?.order ?? 10} />
      </Grid>
      <FileInput
        label="Photo (optional)"
        name="photo"
        kind="image"
        currentUrl={f?.photoUrl}
        hint="A landscape photo of the building from the front, in daylight. Without a photo the card shows its icon."
      />
    </>
  );
}
