"use server";

import { randomUUID } from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/auth";
import { getLocale } from "@/lib/site";
import { pick } from "@/lib/i18n";
import { REQUEST_STATUSES, oneOf } from "@/lib/constants";
import { parseFields, readAnswers } from "@/lib/form-fields";
import { formatDate } from "@/lib/format";
import { phoneKey, requestReference } from "@/lib/requests";
import { MAX_FILES_PER_REQUEST, cleanFileName, commitStaged, findStaged, isToken, removeStored } from "@/lib/request-files";

export type RequestState = {
  ok: boolean;
  error?: "required" | "fields" | "files" | "email" | "long" | "rate" | "closed" | "generic";
  reference?: string;
} | null;

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
}

/** A request from a service page → ServiceRequest, with a reference number like SR-2026-0042. */
export async function submitServiceRequest(_prev: RequestState, fd: FormData): Promise<RequestState> {
  try {
    // Honeypot: real visitors never see or fill this field.
    if (text(fd, "website")) return { ok: true, reference: "SR-0000-0000" };
    if (!rateLimit(`request:${await clientIp()}`, 5, 10 * 60 * 1000)) return { ok: false, error: "rate" };

    const serviceId = Number.parseInt(text(fd, "serviceId"), 10);
    const service = Number.isInteger(serviceId) ? await prisma.service.findFirst({ where: { id: serviceId, active: true } }) : null;
    if (!service || service.linkUrl || !service.accepting) return { ok: false, error: "closed" };

    const name = text(fd, "name");
    const nationalId = service.askNationalId ? text(fd, "nationalId").toUpperCase() : "";
    const phone = text(fd, "phone");
    const email = text(fd, "email");
    const address = text(fd, "address");
    const message = text(fd, "message");

    if (name.length < 2 || phoneKey(phone).length < 7 || (service.askNationalId && nationalId.length < 4) || fd.get("consent") !== "on") {
      return { ok: false, error: "required" };
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "email" };
    if (name.length > 100 || nationalId.length > 20 || phone.length > 30 || email.length > 120 || address.length > 200 || message.length > 4000) {
      return { ok: false, error: "long" };
    }

    const answers = readAnswers(parseFields(service.fields), (key) => text(fd, key));
    if (!answers) return { ok: false, error: "fields" };

    // Documents were uploaded while the form was open; here we only check the receipts that came with it.
    const fields = parseFields(service.fields);
    const files: { fieldId: string; labelEn: string; labelDv: string; name: string; storedName: string; size: number }[] = [];
    const seen = new Set<string>();
    for (const f of fields.filter((x) => x.type === "FILE")) {
      let list: unknown[] = [];
      try {
        const parsed: unknown = JSON.parse(text(fd, `f_${f.id}`) || "[]");
        if (Array.isArray(parsed)) list = parsed;
      } catch {}
      if (list.length > f.maxFiles || (f.required && list.length === 0)) return { ok: false, error: "files" };
      for (const entry of list) {
        const { t, n } = (entry ?? {}) as { t?: unknown; n?: unknown };
        const staged = isToken(t) && !seen.has(t) ? await findStaged(t) : null;
        if (!staged || !isToken(t)) return { ok: false, error: "files" };
        seen.add(t);
        files.push({ fieldId: f.id, labelEn: f.labelEn, labelDv: f.labelDv, name: cleanFileName(n), ...staged });
      }
    }
    if (files.length > MAX_FILES_PER_REQUEST) return { ok: false, error: "files" };

    const created = await prisma.serviceRequest.create({
      data: {
        reference: `pending-${randomUUID()}`,
        serviceId: service.id,
        serviceTitleEn: service.titleEn,
        serviceTitleDv: service.titleDv,
        name,
        nationalId,
        phone,
        email,
        address,
        message,
        answers: JSON.stringify(answers),
        locale: await getLocale(),
        events: { create: { kind: "SUBMITTED", actor: "applicant", toStatus: "NEW" } },
      },
    });

    if (files.length) {
      try {
        for (const file of files) await commitStaged(file.storedName);
        await prisma.requestFile.createMany({ data: files.map((file) => ({ ...file, requestId: created.id })) });
      } catch (err) {
        await removeStored(files.map((file) => file.storedName));
        await prisma.serviceRequest.delete({ where: { id: created.id } }).catch(() => {});
        throw err;
      }
    }

    // Numbered per year. If two requests arrive at the same moment, the second simply takes the next number.
    const year = created.createdAt.getFullYear();
    let n = (await prisma.serviceRequest.count({ where: { reference: { startsWith: `SR-${year}-` } } })) + 1;
    for (;;) {
      try {
        const reference = requestReference(year, n);
        await prisma.serviceRequest.update({ where: { id: created.id }, data: { reference } });
        revalidatePath("/admin", "layout");
        return { ok: true, reference };
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") || n > 99999) throw err;
        n += 1;
      }
    }
  } catch (err) {
    console.error("submitServiceRequest failed", err);
    return { ok: false, error: "generic" };
  }
}

export type TrackState =
  | { ok: true; reference: string; service: string; status: string; note: string; sent: string; started: string; closed: string }
  | { ok: false; error: "notFound" | "rate" }
  | null;

/** Looks a request up by reference number and phone number; both must match so strangers can't read other people's requests. */
export async function trackRequest(_prev: TrackState, fd: FormData): Promise<TrackState> {
  if (!rateLimit(`track:${await clientIp()}`, 20, 10 * 60 * 1000)) return { ok: false, error: "rate" };
  const reference = text(fd, "reference").toUpperCase().replace(/\s+/g, "");
  const phone = phoneKey(text(fd, "phone"));
  if (!reference || phone.length < 7) return { ok: false, error: "notFound" };

  const item = await prisma.serviceRequest.findUnique({ where: { reference } });
  if (!item || phoneKey(item.phone) !== phone) return { ok: false, error: "notFound" };

  const locale = await getLocale();
  const date = (d: Date | null) => (d ? formatDate(d, locale) : "");
  return {
    ok: true,
    reference: item.reference,
    service: pick(locale, item.serviceTitleEn, item.serviceTitleDv),
    status: oneOf(REQUEST_STATUSES, item.status, "NEW"),
    note: item.publicNote,
    sent: date(item.createdAt),
    started: date(item.startedAt),
    closed: date(item.closedAt),
  };
}
