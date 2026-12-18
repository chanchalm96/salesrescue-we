/**
 * Creates the main admin account, or resets its password.
 *
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-secret' npm run admin:create
 *
 * Without ADMIN_PASSWORD a strong random password is generated and printed once.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

function loadEnv(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}

/** Same format as hashPassword in src/lib/auth.ts. */
function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function main() {
  const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
  loadEnv(resolve(root, ".env"));
  loadEnv(resolve(root, ".env.local"));
  const databaseUrl = process.env.DATABASE_URL;
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (!databaseUrl) throw new Error("DATABASE_URL is not set.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Set ADMIN_EMAIL to the admin's email.");
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(12).toString("base64url");
  if (password.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters.");
  const sql = neon(databaseUrl);
  await sql.query(
    `INSERT INTO admin_users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [email, hashPassword(password)],
  );
  console.log(`Admin ready: ${email}`);
  if (generated) console.log(`Temporary password (shown once): ${password}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/postgres(ql)?:\/\/\S+/g, "postgres://***"));
  process.exit(1);
});
