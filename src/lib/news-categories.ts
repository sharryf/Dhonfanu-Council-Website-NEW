import { cache } from "react";
import type { NewsCategory } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pick, type Locale } from "@/lib/i18n";

/** The original fixed categories. Added automatically the first time the table is empty. */
const DEFAULTS = [
  { key: "COUNCIL", nameEn: "Council", nameDv: "ކައުންސިލް" },
  { key: "COMMUNITY", nameEn: "Community", nameDv: "މުޖުތަމަޢު" },
  { key: "ENVIRONMENT", nameEn: "Environment", nameDv: "ތިމާވެށި" },
  { key: "DEVELOPMENT", nameEn: "Development", nameDv: "ތަރައްޤީ" },
  { key: "EVENTS", nameEn: "Events", nameDv: "ޙަރަކާތްތައް" },
];

/** All categories in display order (once per request). */
export const getNewsCategories = cache(async (): Promise<NewsCategory[]> => {
  if ((await prisma.newsCategory.count()) === 0) {
    for (const [i, d] of DEFAULTS.entries()) {
      await prisma.newsCategory.upsert({ where: { key: d.key }, update: {}, create: { ...d, order: i + 1 } });
    }
  }
  return prisma.newsCategory.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] });
});

/** The category's name in the visitor's language; falls back to the other language, then the key. */
export function categoryName(categories: NewsCategory[], key: string, locale: Locale): string {
  const c = categories.find((x) => x.key === key);
  return c ? pick(locale, c.nameEn, c.nameDv) || c.key : "";
}

/** A stable key for a new category, made from its English name, e.g. "Youth & Sports" → YOUTH-SPORTS. */
export function categoryKey(nameEn: string, taken: string[]): string {
  const base =
    nameEn
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 30) || "CATEGORY";
  let key = base;
  for (let n = 2; taken.includes(key); n++) key = `${base}-${n}`;
  return key;
}
