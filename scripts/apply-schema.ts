import { readFileSync, existsSync } from "node:fs";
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
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function statements(sqlText: string): string[] {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((part) => part.trim())
    .filter((part) =>
      part
        .split("\n")
        .some((line) => {
          const trimmed = line.trim();
          return trimmed.length > 0 && !trimmed.startsWith("--");
        }),
    );
}

async function main() {
  const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
  loadEnv(resolve(root, ".env"));
  loadEnv(resolve(root, ".env.local"));
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set. Add it to .env.local, then run npm run db:schema.");
    process.exit(1);
  }
  const schema = readFileSync(resolve(root, "db/schema.sql"), "utf8");
  const sql = neon(databaseUrl);
  for (const statement of statements(schema)) {
    await sql.query(statement);
  }
  console.log(`Applied ${statements(schema).length} schema statements.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/postgres:\/\/\S+/g, "postgres://***"));
  process.exit(1);
});
