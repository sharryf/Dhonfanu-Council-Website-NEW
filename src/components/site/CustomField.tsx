import { RequiredMark } from "@/components/site/RequiredMark";
import type { FieldType } from "@/lib/form-fields";
import { FileField, type FileLabels } from "@/components/site/FileField";

/** A staff-defined question, already translated for the visitor's language. */
export type FormField = {
  id: string;
  type: FieldType;
  required: boolean;
  label: string;
  help: string;
  options: string[];
  maxFiles: number;
};

/** One custom question on a service request form. Posted as `f_<id>`. */
export function CustomField({ field: f, labels }: { field: FormField; labels: { choose: string; yes: string; no: string } & FileLabels }) {
  const id = `cf-x-${f.id}`;
  if (f.type === "FILE") return <FileField field={f} labels={labels} />;
  const common = { id, name: `f_${f.id}`, required: f.required, className: "input", "aria-describedby": f.help ? `${id}-help` : undefined };
  return (
    <div>
      <label htmlFor={id} className="label">
        {f.label} {f.required && <RequiredMark word={labels.requiredWord} />}
      </label>
      {f.type === "LONG" ? (
        <textarea {...common} rows={4} maxLength={2000} dir="auto" />
      ) : f.type === "SELECT" || f.type === "YESNO" ? (
        <select {...common} defaultValue="">
          <option value="">{labels.choose}</option>
          {f.type === "YESNO" ? (
            <>
              <option value="yes">{labels.yes}</option>
              <option value="no">{labels.no}</option>
            </>
          ) : (
            f.options.map((o, i) => (
              <option key={i} value={i}>
                {o}
              </option>
            ))
          )}
        </select>
      ) : (
        <input
          {...common}
          type={f.type === "NUMBER" ? "number" : f.type === "DATE" ? "date" : "text"}
          step={f.type === "NUMBER" ? "any" : undefined}
          maxLength={f.type === "TEXT" ? 200 : undefined}
          dir={f.type === "TEXT" ? "auto" : undefined}
        />
      )}
      {f.help && (
        <p id={`${id}-help`} className="mt-1 text-xs text-navy/55">
          {f.help}
        </p>
      )}
    </div>
  );
}
