import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDhakaDate } from "@/lib/utils";
import { invalidateTenantSessions } from "@/lib/session";
import { normalizeBdSmsPhone, sendViaBulkSmsBd } from "./bulksmsbd";
import { createOrGetShortPreviewUrl } from "./short-links";
import {
  buildAppointmentSmsText,
  buildInvoiceSmsText,
  buildPrescriptionSmsText,
} from "./templates";

export type SmsCategory = "appointment" | "prescription" | "invoice" | "manual";

export interface TenantSmsSendResult {
  sent: boolean;
  outOfBalance?: boolean;
  disabled?: boolean;
  usedCount?: number;
  quotaLimit?: number;
  remaining?: number;
  providerCode?: number;
  shortUrl?: string;
  error?: string;
}

/**
 * Atomically enforces the tenant's SMS counter (`sms_sent_count < sms_quota_limit`),
 * dispatches the SMS through BulkSMSBD, refunds the credit automatically if the gateway
 * rejects/fails the request, and records an immutable row in `sms_logs`.
 */
export async function sendTenantSms(params: {
  tenantId: string;
  patientId?: string | null;
  category: SmsCategory;
  entityId?: string | null;
  toPhone?: string | null;
  message: string;
  shortUrl?: string | null;
}): Promise<TenantSmsSendResult> {
  const normalizedPhone = normalizeBdSmsPhone(params.toPhone);
  if (!normalizedPhone) {
    return {
      sent: false,
      error: "Patient does not have a valid Bangladesh mobile number for SMS.",
    };
  }

  // 1. Atomic credit reservation against tenant's configured SMS limit
  const [reserved] = await db
    .update(schema.tenants)
    .set({
      smsSentCount: sql`${schema.tenants.smsSentCount} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.tenants.id, params.tenantId),
        eq(schema.tenants.smsEnabled, true),
        sql`${schema.tenants.smsSentCount} < ${schema.tenants.smsQuotaLimit}`
      )
    )
    .returning({
      smsQuotaLimit: schema.tenants.smsQuotaLimit,
      smsSentCount: schema.tenants.smsSentCount,
    });

  if (!reserved) {
    const [tenantState] = await db
      .select({
        smsEnabled: schema.tenants.smsEnabled,
        smsQuotaLimit: schema.tenants.smsQuotaLimit,
        smsSentCount: schema.tenants.smsSentCount,
      })
      .from(schema.tenants)
      .where(eq(schema.tenants.id, params.tenantId))
      .limit(1);

    if (!tenantState) {
      return { sent: false, error: "Tenant chamber not found." };
    }

    if (!tenantState.smsEnabled) {
      return {
        sent: false,
        disabled: true,
        usedCount: tenantState.smsSentCount,
        quotaLimit: tenantState.smsQuotaLimit,
        remaining: Math.max(0, tenantState.smsQuotaLimit - tenantState.smsSentCount),
        error: "SMS notifications are currently disabled for this chamber.",
      };
    }

    const outMsg = `Out of SMS balance (${tenantState.smsSentCount}/${tenantState.smsQuotaLimit} SMS used). Please contact admin to recharge.`;

    await db
      .insert(schema.smsLogs)
      .values({
        tenantId: params.tenantId,
        patientId: params.patientId || null,
        category: params.category,
        entityId: params.entityId || null,
        recipientPhone: normalizedPhone,
        message: params.message,
        shortUrl: params.shortUrl || null,
        status: "out_of_balance",
        providerCode: null,
        providerMessage: outMsg,
      })
      .catch(() => {});

    return {
      sent: false,
      outOfBalance: true,
      usedCount: tenantState.smsSentCount,
      quotaLimit: tenantState.smsQuotaLimit,
      remaining: 0,
      shortUrl: params.shortUrl || undefined,
      error: outMsg,
    };
  }

  // 2. Dispatch via BulkSMSBD
  const gatewayRes = await sendViaBulkSmsBd({
    toPhone: normalizedPhone,
    message: params.message,
  });

  if (!gatewayRes.ok) {
    // Refund reserved credit so failed gateway calls never consume the tenant's quota
    const [refunded] = await db
      .update(schema.tenants)
      .set({
        smsSentCount: sql`GREATEST(0, ${schema.tenants.smsSentCount} - 1)`,
        updatedAt: new Date(),
      })
      .where(eq(schema.tenants.id, params.tenantId))
      .returning({
        smsQuotaLimit: schema.tenants.smsQuotaLimit,
        smsSentCount: schema.tenants.smsSentCount,
      });

    await db
      .insert(schema.smsLogs)
      .values({
        tenantId: params.tenantId,
        patientId: params.patientId || null,
        category: params.category,
        entityId: params.entityId || null,
        recipientPhone: normalizedPhone,
        message: params.message,
        shortUrl: params.shortUrl || null,
        status: "failed",
        providerCode: gatewayRes.code || null,
        providerMessage: gatewayRes.description,
      })
      .catch(() => {});

    return {
      sent: false,
      usedCount: refunded?.smsSentCount ?? Math.max(0, reserved.smsSentCount - 1),
      quotaLimit: refunded?.smsQuotaLimit ?? reserved.smsQuotaLimit,
      remaining: Math.max(
        0,
        (refunded?.smsQuotaLimit ?? reserved.smsQuotaLimit) -
          (refunded?.smsSentCount ?? Math.max(0, reserved.smsSentCount - 1))
      ),
      providerCode: gatewayRes.code,
      shortUrl: params.shortUrl || undefined,
      error: gatewayRes.description,
    };
  }

  // 3. Log successful delivery & refresh cached tenant session counters
  await db
    .insert(schema.smsLogs)
    .values({
      tenantId: params.tenantId,
      patientId: params.patientId || null,
      category: params.category,
      entityId: params.entityId || null,
      recipientPhone: normalizedPhone,
      message: params.message,
      shortUrl: params.shortUrl || null,
      status: "sent",
      providerCode: gatewayRes.code,
      providerMessage: gatewayRes.description,
    })
    .catch(() => {});

  invalidateTenantSessions(params.tenantId);

  return {
    sent: true,
    usedCount: reserved.smsSentCount,
    quotaLimit: reserved.smsQuotaLimit,
    remaining: Math.max(0, reserved.smsQuotaLimit - reserved.smsSentCount),
    providerCode: gatewayRes.code,
    shortUrl: params.shortUrl || undefined,
  };
}

/**
 * Sends a short Appointment Confirmation SMS with a `/s/[code]` slip link.
 */
export async function sendAppointmentConfirmationSms(params: {
  tenantId: string;
  appointmentId: string;
}): Promise<TenantSmsSendResult> {
  const [apt] = await db
    .select({
      id: schema.appointments.id,
      status: schema.appointments.status,
      startTime: schema.appointments.startTime,
      patientId: schema.appointments.patientId,
      pendingPhone: schema.appointments.pendingPatientPhone,
      patientPhone: schema.patients.phone,
      clinicName: schema.tenants.name,
      doctorName: schema.users.name,
      doctorTitle: schema.users.doctorTitle,
      serialNo: schema.queueEntries.serialNo,
    })
    .from(schema.appointments)
    .innerJoin(schema.tenants, eq(schema.appointments.tenantId, schema.tenants.id))
    .innerJoin(schema.users, eq(schema.appointments.doctorId, schema.users.id))
    .leftJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
    .leftJoin(
      schema.queueEntries,
      eq(schema.appointments.id, schema.queueEntries.appointmentId)
    )
    .where(
      and(
        eq(schema.appointments.tenantId, params.tenantId),
        eq(schema.appointments.id, params.appointmentId)
      )
    )
    .limit(1);

  if (!apt) {
    return { sent: false, error: "Appointment not found." };
  }

  const targetPhone = apt.patientPhone || apt.pendingPhone;
  if (!targetPhone) {
    return { sent: false, error: "No mobile number found for this patient." };
  }

  const shortUrl = await createOrGetShortPreviewUrl({
    tenantId: params.tenantId,
    targetType: "appointment",
    targetId: apt.id,
    expiresInDays: 30,
  });

  const fullDocName = apt.doctorTitle
    ? `${apt.doctorTitle} ${apt.doctorName}`
    : apt.doctorName;

  const message = buildAppointmentSmsText({
    clinicName: apt.clinicName,
    doctorName: fullDocName,
    dateTimeShort: formatDhakaDate(apt.startTime, "dd MMM hh:mm a"),
    serialNo: apt.serialNo,
    isConfirmed: apt.status === "confirmed",
    shortUrl,
  });

  return sendTenantSms({
    tenantId: params.tenantId,
    patientId: apt.patientId,
    category: "appointment",
    entityId: apt.id,
    toPhone: targetPhone,
    message,
    shortUrl,
  });
}

/**
 * Sends a short Digital Prescription SMS with a `/s/[code]` preview link.
 */
export async function sendPrescriptionSms(params: {
  tenantId: string;
  prescriptionId: string;
}): Promise<TenantSmsSendResult> {
  const [rx] = await db
    .select({
      id: schema.prescriptions.id,
      patientId: schema.prescriptions.patientId,
      nextVisitDate: schema.prescriptions.nextVisitDate,
      patientPhone: schema.patients.phone,
      clinicName: schema.tenants.name,
      doctorName: schema.users.name,
      doctorTitle: schema.users.doctorTitle,
    })
    .from(schema.prescriptions)
    .innerJoin(schema.tenants, eq(schema.prescriptions.tenantId, schema.tenants.id))
    .innerJoin(schema.patients, eq(schema.prescriptions.patientId, schema.patients.id))
    .innerJoin(schema.users, eq(schema.prescriptions.doctorId, schema.users.id))
    .where(
      and(
        eq(schema.prescriptions.tenantId, params.tenantId),
        eq(schema.prescriptions.id, params.prescriptionId)
      )
    )
    .limit(1);

  if (!rx) {
    return { sent: false, error: "Prescription not found." };
  }

  if (!rx.patientPhone) {
    return { sent: false, error: "Patient does not have a phone number." };
  }

  const shortUrl = await createOrGetShortPreviewUrl({
    tenantId: params.tenantId,
    targetType: "prescription",
    targetId: rx.id,
    expiresInDays: 60,
  });

  const fullDocName = rx.doctorTitle
    ? `${rx.doctorTitle} ${rx.doctorName}`
    : rx.doctorName;

  let nextVisitShort: string | null = null;
  if (rx.nextVisitDate) {
    try {
      nextVisitShort = formatDhakaDate(
        new Date(`${rx.nextVisitDate}T12:00:00+06:00`),
        "dd MMM"
      );
    } catch {
      nextVisitShort = rx.nextVisitDate;
    }
  }

  const message = buildPrescriptionSmsText({
    clinicName: rx.clinicName,
    doctorName: fullDocName,
    nextVisitShort,
    shortUrl,
  });

  return sendTenantSms({
    tenantId: params.tenantId,
    patientId: rx.patientId,
    category: "prescription",
    entityId: rx.id,
    toPhone: rx.patientPhone,
    message,
    shortUrl,
  });
}

/**
 * Sends a short Invoice / Payment Receipt SMS with a `/s/[code]` receipt link.
 */
export async function sendInvoiceSms(params: {
  tenantId: string;
  invoiceId: string;
}): Promise<TenantSmsSendResult> {
  const [inv] = await db
    .select({
      id: schema.invoices.id,
      patientId: schema.invoices.patientId,
      totalBdt: schema.invoices.totalBdt,
      paidBdt: schema.invoices.paidBdt,
      patientPhone: schema.patients.phone,
      clinicName: schema.tenants.name,
    })
    .from(schema.invoices)
    .innerJoin(schema.tenants, eq(schema.invoices.tenantId, schema.tenants.id))
    .innerJoin(schema.patients, eq(schema.invoices.patientId, schema.patients.id))
    .where(
      and(
        eq(schema.invoices.tenantId, params.tenantId),
        eq(schema.invoices.id, params.invoiceId)
      )
    )
    .limit(1);

  if (!inv) {
    return { sent: false, error: "Invoice not found." };
  }

  if (!inv.patientPhone) {
    return { sent: false, error: "Patient does not have a phone number." };
  }

  const shortUrl = await createOrGetShortPreviewUrl({
    tenantId: params.tenantId,
    targetType: "invoice",
    targetId: inv.id,
    expiresInDays: 60,
  });

  const message = buildInvoiceSmsText({
    clinicName: inv.clinicName,
    totalBdt: inv.totalBdt,
    paidBdt: inv.paidBdt,
    shortUrl,
  });

  return sendTenantSms({
    tenantId: params.tenantId,
    patientId: inv.patientId,
    category: "invoice",
    entityId: inv.id,
    toPhone: inv.patientPhone,
    message,
    shortUrl,
  });
}
