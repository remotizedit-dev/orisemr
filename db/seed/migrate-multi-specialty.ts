import { config } from "dotenv";
config({ path: ".env.local" });

import { sql } from "drizzle-orm";
import { db, pool } from "@/db";

async function migrateMultiSpecialty() {
  console.log("Applying multi-specialty schema migration...");

  const statements = [
    "ALTER TABLE tenants ADD COLUMN IF NOT EXISTS specialty text NOT NULL DEFAULT 'dental';",
    "ALTER TABLE tenants ADD COLUMN IF NOT EXISTS enable_tooth_chart boolean NOT NULL DEFAULT true;",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'cream';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'lotion';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'shampoo';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'inhaler';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'spray';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'suppository';",
    "ALTER TYPE medicine_form ADD VALUE IF NOT EXISTS 'sachet';",
    "ALTER TYPE form_group ADD VALUE IF NOT EXISTS 'inhaler';",
    "ALTER TYPE form_group ADD VALUE IF NOT EXISTS 'drops';",
  ];

  for (const stmt of statements) {
    console.log(`Executing: ${stmt}`);
    await db.execute(sql.raw(stmt));
  }

  console.log("Multi-specialty schema migration applied successfully!");
  await pool.end();
}

migrateMultiSpecialty().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
