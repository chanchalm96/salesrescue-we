import { randomBytes } from "node:crypto";

/** Public ingest key. `sr_` plus 32 base64url characters from 24 random bytes. */
export function generateApiKey(): string {
  return `sr_${randomBytes(24).toString("base64url")}`;
}
