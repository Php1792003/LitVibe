// Switch Prisma datasource provider between sqlite and postgresql.
// Usage: node scripts/switch-db.mjs postgresql|sqlite
import { readFileSync, writeFileSync } from "node:fs";

const target = process.argv[2];
if (!["sqlite", "postgresql"].includes(target)) {
  console.error("Usage: node scripts/switch-db.mjs postgresql|sqlite");
  process.exit(1);
}
const file = new URL("../prisma/schema.prisma", import.meta.url);
const src = readFileSync(file, "utf8");
const next = src.replace(/(datasource db \{\s*provider\s*=\s*)"(sqlite|postgresql)"/, `$1"${target}"`);
writeFileSync(file, next);
console.log(`Prisma provider set to "${target}". Update DATABASE_URL in .env, then run: npm run setup`);
