import sanitizeHtml from "sanitize-html";

/** Cleans HTML from the admin rich-text editor before it is stored. */
export function cleanRichText(html: string): string {
  const cleaned = sanitizeHtml(html ?? "", {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a", "div"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      div: "p",
      b: "strong",
      i: "em",
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }),
    },
  }).trim();
  // An editor that was emptied still leaves markup behind; treat that as blank.
  const text = cleaned.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  return text ? cleaned : "";
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Rich text for display or editing. Text saved before the editor existed is plain:
 * blank lines become paragraphs and single line breaks stay as line breaks.
 */
export function toRichHtml(value: string): string {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (/^<(p|h[2-4]|ul|ol|blockquote)[\s>]/i.test(v)) return v;
  return v
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHtml(para.trim()).replace(/\r?\n/g, "<br>")}</p>`)
    .join("");
}

/** Plain-text preview of rich text (for excerpts and search results). */
export function stripHtml(html: string): string {
  return sanitizeHtml(html ?? "", { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}
