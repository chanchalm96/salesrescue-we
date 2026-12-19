import { timingSafeEqual } from "node:crypto";
import { DatabaseConfigError } from "@/lib/db";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

export function corsJson(data: unknown, status = 200): Response {
  return json(data, status, CORS_HEADERS);
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "অনুরোধের ডেটা পড়া যায়নি।");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "অনুরোধের ডেটা পড়া যায়নি।");
  }
  return parsed as Record<string, unknown>;
}

export function textField(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function optionalText(value: unknown, max: number): string | null {
  const text = textField(value, max);
  return text ? text : null;
}

export function boolField(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

export function intField(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function moneyField(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.min(10_000_000, Math.round(value)));
  }
  if (typeof value !== "string") return 0;
  const bangla = "০১২৩৪৫৬৭৮৯";
  let cleaned = "";
  for (const char of value) {
    const index = bangla.indexOf(char);
    if (index >= 0) cleaned += String(index);
    else if ((char >= "0" && char <= "9") || char === ".") cleaned += char;
  }
  // "460.00" or "1,780.50": one or two digits after the last dot are paisa. Any other dot
  // ("1.500") is a thousands separator.
  const decimal = /\.(\d{1,2})$/.exec(cleaned);
  const whole = (decimal ? cleaned.slice(0, decimal.index) : cleaned).replace(/\./g, "");
  if (!whole && !decimal) return 0;
  const parsed = Number(`${whole || "0"}${decimal ? `.${decimal[1]}` : ""}`);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(10_000_000, Math.round(parsed)));
}

export function appOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

function safeLog(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/postgres:\/\/|password|DATABASE_URL/i.test(message)) {
    console.error("Request failed (sensitive details hidden)");
    return;
  }
  console.error(message);
}

export function toErrorResponse(error: unknown, cors = false, audience: "merchant" | "customer" = "merchant"): Response {
  const respond = cors ? corsJson : json;
  if (error instanceof HttpError) return respond({ ok: false, error: error.message }, error.status);
  if (error instanceof DatabaseConfigError) {
    const message =
      audience === "customer"
        ? "অর্ডার পেজ এখন কাজ করছে না। একটু পরে আবার চেষ্টা করুন।"
        : "ডাটাবেস এখনো সংযুক্ত নয়। DATABASE_URL সেট করুন।";
    return respond({ ok: false, error: message }, 503);
  }
  if (error instanceof Error && error.name === "AppConfigError") {
    return respond({ ok: false, error: "সেশন কনফিগার করা হয়নি। SESSION_SECRET সেট করুন।" }, 500);
  }
  safeLog(error);
  return respond({ ok: false, error: "সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।" }, 500);
}

export function timingSafeStringEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return timingSafeStringEqual(header, `Bearer ${secret}`);
}
