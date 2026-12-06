import type { Service } from "@prisma/client";
import { ActionForm } from "@/components/admin/ActionForm";
import { Bilingual, Checkbox, Grid, IconSelect, Section, Select, TextInput } from "@/components/admin/fields";
import { FieldBuilder } from "@/components/admin/FieldBuilder";
import { parseFields } from "@/lib/form-fields";
import { parseIds } from "@/lib/requests";
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_LABELS, oneOf } from "@/lib/constants";
import { saveService } from "../../actions";

type DocOption = { id: number; titleEn: string; titleDv: string; category: string };

export function ServiceForm({
  item,
  documents,
  categories,
}: {
  item?: Service;
  documents: DocOption[];
  categories: { id: number; nameEn: string }[];
}) {
  const linked = new Set(parseIds(item?.documentIds ?? ""));
  return (
    <ActionForm action={saveService} submitLabel={item ? "Save changes" : "Add service"}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Section title="Service card">
        <Bilingual label="Title" name="title" en={item?.titleEn} dv={item?.titleDv} />
        <Bilingual label="Description" name="description" en={item?.descriptionEn} dv={item?.descriptionDv} multiline rows={3} />
        <Grid>
          <IconSelect defaultValue={item?.icon ?? "FileText"} />
          <TextInput
            label="Display order"
            name="order"
            type="number"
            defaultValue={item?.order ?? 10}
            hint="Lowest number is shown first."
          />
        </Grid>
        <Select
          label="Filter tab on the Services page"
          name="categoryId"
          defaultValue={String(item?.categoryId ?? "")}
          options={[{ value: "", label: "Other services (no tab)" }, ...categories.map((c) => ({ value: String(c.id), label: c.nameEn }))]}
          hint="Choose the group this service is listed under. Add or rename groups under Categories."
        />
        <Checkbox
          label="Most used"
          name="popular"
          defaultChecked={item?.popular ?? false}
          hint="Also shown in the quick row at the top of the Services page."
        />
        <Grid>
          <Checkbox
            label="Active"
            name="active"
            defaultChecked={item?.active ?? true}
            hint="Listed on the Services page and has its own page."
          />
          <Checkbox
            label="Quick-action pill on the home page"
            name="featured"
            defaultChecked={item?.featured ?? true}
            hint="Up to six are shown in the hero."
          />
        </Grid>
      </Section>

      <Section title="Service page" description="Shown beside the request form so people know what to expect before they apply.">
        <Bilingual label="Fee" name="fee" en={item?.feeEn} dv={item?.feeDv} hint='For example "MVR 100" or "Free". Leave empty to hide.' />
        <Bilingual
          label="Takes about"
          name="duration"
          en={item?.durationEn}
          dv={item?.durationDv}
          hint='For example "5 working days". Leave empty to hide.'
        />
        <Bilingual
          label="What you need (one item per line)"
          name="requirements"
          en={item?.requirementsEn}
          dv={item?.requirementsDv}
          multiline
          rows={4}
        />
        {documents.length > 0 && (
          <fieldset>
            <legend className="label">Related forms from Downloads</legend>
            <p className="mb-2 text-xs text-navy/55">Ticked documents are listed on the service page for one-click download.</p>
            <div className="grid max-h-64 gap-1.5 overflow-y-auto rounded-xl bg-canvas p-3 sm:grid-cols-2">
              {documents.map((d) => (
                <label key={d.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-white">
                  <input
                    type="checkbox"
                    name="documentIds"
                    value={d.id}
                    defaultChecked={linked.has(d.id)}
                    className="mt-0.5 size-4 shrink-0 accent-teal"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-navy" dir="auto">
                      {d.titleEn || d.titleDv}
                    </span>
                    <span className="text-xs text-navy/50">
                      {DOCUMENT_CATEGORY_LABELS[oneOf(DOCUMENT_CATEGORIES, d.category, "OTHER")]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </Section>

      <Section title="Requests" description="How people request this service.">
        <Grid>
          <Checkbox
            label="Accepting requests"
            name="accepting"
            defaultChecked={item?.accepting ?? true}
            hint="When off, the page stays up but the form is replaced by a note to contact the council office."
          />
          <Checkbox
            label="Ask for National ID card number"
            name="askNationalId"
            defaultChecked={item?.askNationalId ?? true}
            hint="Required on the form when ticked."
          />
        </Grid>
        <TextInput
          label="Outside link (optional)"
          name="linkUrl"
          defaultValue={item?.linkUrl}
          placeholder="https://"
          hint="Only for services handled on another website. The service page then shows a button to it instead of the request form."
        />
        <div>
          <p className="label">Questions on the request form</p>
          <p className="mb-3 text-sm text-navy/60">
            Asked after the applicant&apos;s name, ID card number, phone, email and address, which every request form already has.
          </p>
          <FieldBuilder initial={parseFields(item?.fields ?? "[]")} />
        </div>
      </Section>
    </ActionForm>
  );
}
