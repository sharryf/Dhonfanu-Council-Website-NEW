/** Custom request-form fields that staff define per E-Service, and the answers citizens send. */

export const FIELD_TYPES = ["TEXT", "LONG", "NUMBER", "DATE", "SELECT", "YESNO", "FILE"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  TEXT: "Short text",
  LONG: "Long text",
  NUMBER: "Number",
  DATE: "Date",
  SELECT: "Dropdown",
  YESNO: "Yes / No",
  FILE: "File upload",
};

export const MAX_FIELDS = 30;
export const MAX_FILES_PER_FIELD = 5;

export type FieldDef = {
  id: string;
  labelEn: string;
  labelDv: string;
  type: FieldType;
  required: boolean;
  helpEn: string;
  helpDv: string;
  /** Dropdown choices, one per line: "English | ދިވެހި" (either side alone is fine). */
  options: string;
  /** File upload fields: how many files the applicant may attach (1–5). */
  maxFiles: number;
};

/** Saved with each request, so editing the form later never changes old requests. */
export type Answer = { labelEn: string; labelDv: string; type: FieldType; en: string; dv: string };

function parseArray(json: string): unknown[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Parses and cleans field definitions; only known properties and types get through. */
export function parseFields(json: string): FieldDef[] {
  return parseArray(json)
    .slice(0, MAX_FIELDS)
    .map((raw, i) => {
      const f = (raw ?? {}) as Partial<FieldDef>;
      return {
        id: clip(f.id, 40).replace(/[^a-zA-Z0-9_-]/g, "") || `f${i}`,
        labelEn: clip(f.labelEn, 160),
        labelDv: clip(f.labelDv, 160),
        type: FIELD_TYPES.find((t) => t === f.type) ?? "TEXT",
        required: f.required === true,
        helpEn: clip(f.helpEn, 300),
        helpDv: clip(f.helpDv, 300),
        options: clip(f.options, 2000),
        maxFiles: Math.min(Math.max(Math.round(Number(f.maxFiles)) || 1, 1), MAX_FILES_PER_FIELD),
      };
    });
}

export const parseAnswers = (json: string) => parseArray(json) as Answer[];

export function parseOptions(options: string): { en: string; dv: string }[] {
  return options
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [first, second] = line.split("|").map((s) => s.trim());
      return { en: first || second || "", dv: second || first || "" };
    });
}

/** Turns the submitted values into answers, or null when something is missing or invalid. */
export function readAnswers(fields: FieldDef[], value: (name: string) => string): Answer[] | null {
  const answers: Answer[] = [];
  for (const f of fields) {
    if (f.type === "FILE") continue; // attachments are handled with the uploaded files, not as text answers
    const raw = value(`f_${f.id}`).trim();
    if (!raw) {
      if (f.required) return null;
      continue;
    }
    let en = raw;
    let dv = raw;
    if (f.type === "SELECT") {
      const option = /^\d+$/.test(raw) ? parseOptions(f.options)[Number(raw)] : undefined;
      if (!option) return null;
      ({ en, dv } = option);
    } else if (f.type === "YESNO") {
      if (raw !== "yes" && raw !== "no") return null;
      en = raw === "yes" ? "Yes" : "No";
      dv = raw === "yes" ? "އާނ" : "ނޫން";
    } else if (f.type === "NUMBER") {
      if (raw.length > 30 || !Number.isFinite(Number(raw))) return null;
    } else if (f.type === "DATE") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    } else if (raw.length > (f.type === "LONG" ? 2000 : 200)) {
      return null;
    }
    answers.push({ labelEn: f.labelEn, labelDv: f.labelDv, type: f.type, en, dv });
  }
  return answers;
}
