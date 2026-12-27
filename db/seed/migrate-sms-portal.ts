import { sql } from "drizzle-orm";
import { db } from "@/db";

async function main() {
  console.log("🚀 Running SMS Portal & Short URL schema migration...");

  await db.execute(sql`
    ALTER TABLE tenants
      ADD COLUMN IF NOT EXISTS sms_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS sms_quota_limit INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS sms_sent_count INTEGER NOT NULL DEFAULT 0;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS short_links (
      code TEXT PRIMARY KEY,
      tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id UUID NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS short_links_target_idx ON short_links (target_type, target_id);
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS short_links_tenant_idx ON short_links (tenant_id);
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sms_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      patient_id UUID,
      category TEXT NOT NULL,
      entity_id UUID,
      recipient_phone TEXT NOT NULL,
      message TEXT NOT NULL,
      short_url TEXT,
      status TEXT NOT NULL,
      provider_code INTEGER,
      provider_message TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS sms_logs_tenant_created_idx ON sms_logs (tenant_id, created_at);
  `);

  console.log("✅ SMS Portal & Short URL schema migration complete!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
