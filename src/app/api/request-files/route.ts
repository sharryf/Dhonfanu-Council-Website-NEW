import { headers } from "next/headers";
import { rateLimit } from "@/lib/auth";
import { MAX_REQUEST_FILE_BYTES, RequestFileError, stageUpload } from "@/lib/request-files";

/** Receives one applicant document while the form is being filled in; the form sends the returned token with the request. */
export async function POST(req: Request) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  if (!rateLimit(`request-file:${ip}`, 20, 10 * 60 * 1000)) return Response.json({ error: "rate" }, { status: 429 });

  // Reject obviously oversized bodies before reading them.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_REQUEST_FILE_BYTES + 64 * 1024) {
    return Response.json({ error: "size" }, { status: 413 });
  }
  try {
    const form = await req.formData();
    const token = await stageUpload(form.get("file"));
    return Response.json({ token });
  } catch (err) {
    if (err instanceof RequestFileError) return Response.json({ error: err.code }, { status: 400 });
    console.error("request file upload failed", err);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
