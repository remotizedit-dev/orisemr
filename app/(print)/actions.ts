"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireClinicStaff } from "@/lib/session";
import { generateSignedPrintUrl } from "@/lib/signed-urls";
import { canDoctorAccessPatient } from "@/lib/patient-privacy";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LINK_DAYS = 30;

/**
 * Creates a shareable, expiring print link. Only for records that belong to the
 * caller's clinic, only for the three known print routes, and capped at 30 days.
 */
export async function getSignedPrintUrlAction(path: string, expiresInDays: number = 7) {
  const { tenant, user } = await requireClinicStaff();

  const match = /^\/print\/(prescription|invoice|card)\/([^/?#]+)$/.exec(String(path || ""));
  if (!match || !UUID_RE.test(match[2])) {
    throw new Error("Invalid print link");
  }
  const [, kind, id] = match;

  let patientId: string | null = null;
  if (kind === "prescription") {
    const [row] = await db
      .select({ patientId: schema.prescriptions.patientId })
      .from(schema.prescriptions)
      .where(and(eq(schema.prescriptions.tenantId, tenant.id), eq(schema.prescriptions.id, id)))
      .limit(1);
    patientId = row?.patientId ?? null;
  } else if (kind === "invoice") {
    const [row] = await db
      .select({ patientId: schema.invoices.patientId })
      .from(schema.invoices)
      .where(and(eq(schema.invoices.tenantId, tenant.id), eq(schema.invoices.id, id)))
      .limit(1);
    patientId = row?.patientId ?? null;
  } else {
    const [row] = await db
      .select({ id: schema.patients.id })
      .from(schema.patients)
      .where(and(eq(schema.patients.tenantId, tenant.id), eq(schema.patients.id, id)))
      .limit(1);
    patientId = row?.id ?? null;
  }

  if (!patientId || !(await canDoctorAccessPatient(tenant, user, patientId))) {
    throw new Error("Record not found");
  }

  const days = Math.min(Math.max(Number(expiresInDays) || 7, 1), MAX_LINK_DAYS);
  const signedUrl = generateSignedPrintUrl(`/print/${kind}/${id}`, days * 24 * 3600);
  return { signedUrl };
}
