"use server";

import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireClinicStaff } from "@/lib/session";
import {
  generateAutoCardNumber,
  generateRecordCode,
  getDoctorPrefixLetter,
  formatDoctorSerialCode,
} from "@/lib/barcode/codes";
import { normalizeBdPhone, formatDoctorName } from "@/lib/utils";

import { sendEmailInBackground, renderPatientWelcomeHtml } from "@/lib/email/mailer";
import { can } from "@/lib/permissions";
import { canDoctorAccessPatient } from "@/lib/patient-privacy";

const ATTACHMENT_KINDS = ["patient_photo", "xray", "intraoral_photo", "report", "document", "other"] as const;
type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

/**
 * Ensures the patient exists in this tenant and, in ISOLATED mode, that a pure doctor
 * is allowed to see them. Throws a generic error otherwise (no enumeration).
 */
async function assertPatientAccess(
  tenant: { id: string; doctorPatientVisibilityMode?: string | null },
  user: { id: string; role: string; isDoctor?: boolean | null },
  patientId: string
) {
  if (!patientId || typeof patientId !== "string") throw new Error("Patient not found");
  const [p] = await db
    .select({ id: schema.patients.id, assignedDoctorId: schema.patients.assignedDoctorId })
    .from(schema.patients)
    .where(and(eq(schema.patients.tenantId, tenant.id), eq(schema.patients.id, patientId)))
    .limit(1);
  if (!p) throw new Error("Patient not found");
  const ok = await canDoctorAccessPatient(tenant, user, patientId, p.assignedDoctorId);
  if (!ok) {
    throw new Error("Access Denied: This patient is not assigned to you under your chamber's privacy settings.");
  }
}

export async function checkDuplicatePhoneAction(phone: string) {
  const { tenant } = await requireClinicStaff();
  const normalized = normalizeBdPhone(phone);
  if (!normalized) return null;

  const [existing] = await db
    .select({
      id: schema.patients.id,
      name: schema.patients.name,
      cardNumber: schema.patients.cardNumber,
    })
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.phone, normalized)
      )
    )
    .limit(1);

  return existing || null;
}

export interface RegisterPatientInput {
  cardNumber?: string;
  name: string;
  phone: string;
  email?: string;
  approxAge?: number | null;
  dateOfBirth?: string | null;
  gender: "male" | "female" | "other";
  bloodGroup?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  medicalConditions: string[];
  allergyFlags: string[];
  allergyNotes?: string;
  medicalNotes?: string;
  assignedDoctorId?: string | null;
}

export async function registerPatientAction(input: RegisterPatientInput) {
  const { tenant, user } = await requireClinicStaff();

  const normalizedPhone = normalizeBdPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error("Invalid Bangladeshi phone number (must be 01XXXXXXXXX)");
  }

  let finalCardNumber = input.cardNumber?.trim();

  // Validate manual card number length if provided
  if (finalCardNumber) {
    const cleanDigits = finalCardNumber.replace(/\D/g, "");
    const minLen = tenant.patientIdMinLen || 10;
    if (cleanDigits.length < minLen) {
      throw new Error(`Patient Card ID must be at least ${minLen} digits.`);
    }
  }

  // If in AUTO_GENERATE mode or card number not provided, generate from CARD counter
  if (tenant.patientIdMode === "AUTO_GENERATE" || !finalCardNumber) {
    const [counter] = await db
      .insert(schema.tenantCounters)
      .values({
        tenantId: tenant.id,
        key: "CARD",
        nextValue: 2,
      })
      .onConflictDoUpdate({
        target: [schema.tenantCounters.tenantId, schema.tenantCounters.key],
        set: {
          nextValue: sql`${schema.tenantCounters.nextValue} + 1`,
        },
      })
      .returning();

    const seq = counter.nextValue - 1;
    finalCardNumber = generateAutoCardNumber(seq, tenant.patientIdMinLen);
  }

  // Check unique card number within clinic
  const [existingCard] = await db
    .select({
      id: schema.patients.id,
      name: schema.patients.name,
    })
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.cardNumber, finalCardNumber)
      )
    )
    .limit(1);

  if (existingCard) {
    throw new Error(`Card number ${finalCardNumber} is already assigned to ${existingCard.name}`);
  }

  const [patient] = await db
    .insert(schema.patients)
    .values({
      tenantId: tenant.id,
      cardNumber: finalCardNumber,
      name: input.name.trim(),
      phone: normalizedPhone,
      email: input.email?.trim() || null,
      approxAge: input.approxAge || null,
      dateOfBirth: input.dateOfBirth || null,
      gender: input.gender,
      bloodGroup: input.bloodGroup || null,
      address: input.address?.trim() || null,
      emergencyContactName: input.emergencyContactName?.trim() || null,
      emergencyContactPhone: input.emergencyContactPhone?.trim() || null,
      medicalConditions: input.medicalConditions || [],
      allergyFlags: input.allergyFlags || [],
      allergyNotes: input.allergyNotes?.trim() || null,
      medicalNotes: input.medicalNotes?.trim() || null,
      assignedDoctorId: input.assignedDoctorId || (user.isDoctor ? user.id : null),
      createdBy: user.id,
    })
    .returning();

  // If patient provided an email address, trigger welcome email asynchronously in the background
  if (patient.email) {
    sendEmailInBackground({
      to: patient.email,
      subject: `Welcome to ${tenant.name} - Registration Card #${patient.cardNumber}`,
      html: renderPatientWelcomeHtml({
        patientName: patient.name,
        cardNumber: patient.cardNumber,
        clinicName: tenant.name,
        clinicPhone: tenant.phone || undefined,
        clinicAddress: tenant.address || undefined,
      }),
    });
  }

  return {
    success: true,
    patientId: patient.id,
    emailDispatched: Boolean(patient.email),
    patient: {
      id: patient.id,
      name: patient.name,
      phone: patient.phone,
      cardNumber: patient.cardNumber,
      email: patient.email,
    },
  };
}

export async function uploadPatientReportAction(formData: FormData) {
  const { tenant, user } = await requireClinicStaff();

  const patientId = formData.get("patientId") as string;
  const rawKind = (formData.get("kind") as string) || "report";
  const kind: AttachmentKind = (ATTACHMENT_KINDS as readonly string[]).includes(rawKind)
    ? (rawKind as AttachmentKind)
    : "report";
  const title = ((formData.get("title") as string)?.trim() || "Clinical Document").slice(0, 200);
  const prescriptionId = (formData.get("prescriptionId") as string) || undefined;
  const file = formData.get("file") as File;

  if (!patientId) {
    throw new Error("Patient ID is required");
  }
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new Error("Please select or capture a valid file to upload");
  }

  // Patient must belong to this clinic (and be visible to this doctor in ISOLATED mode)
  await assertPatientAccess(tenant, user, patientId);

  if (prescriptionId) {
    const [rx] = await db
      .select({ id: schema.prescriptions.id })
      .from(schema.prescriptions)
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          eq(schema.prescriptions.id, prescriptionId),
          eq(schema.prescriptions.patientId, patientId)
        )
      )
      .limit(1);
    if (!rx) throw new Error("Prescription not found");
  }

  // 1. Convert File to Buffer
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // 2. Upload to S3 ORIS-EMR/{tenant_name}/{filename}
  const { uploadMedicalFile, getFileUrl } = await import("@/lib/s3");
  const uploadResult = await uploadMedicalFile(
    tenant.slug,
    file.name || `capture_${Date.now()}.jpg`,
    buffer,
    file.type || "image/jpeg"
  );

  // 3. Generate RPT record code
  const [counter] = await db
    .insert(schema.tenantCounters)
    .values({
      tenantId: tenant.id,
      key: "RPT",
      nextValue: 2,
    })
    .onConflictDoUpdate({
      target: [schema.tenantCounters.tenantId, schema.tenantCounters.key],
      set: {
        nextValue: sql`${schema.tenantCounters.nextValue} + 1`,
      },
    })
    .returning();

  const seq = counter.nextValue - 1;
  const reportCode = generateRecordCode("RPT", tenant.shortCode, seq);

  // 4. Insert into attachments table
  const [attachment] = await db
    .insert(schema.attachments)
    .values({
      tenantId: tenant.id,
      patientId,
      kind,
      title,
      reportCode,
      prescriptionId: prescriptionId || null,
      s3Key: uploadResult.s3Key,
      contentType: uploadResult.contentType,
      sizeBytes: uploadResult.sizeBytes,
      uploadedBy: user.id,
    })
    .returning();

  return {
    success: true,
    attachment: {
      ...attachment,
      url: getFileUrl(attachment.s3Key),
    },
  };
}

export async function getPatientAttachmentsAction(patientId: string) {
  const { tenant, user } = await requireClinicStaff();
  await assertPatientAccess(tenant, user, patientId);
  const { getFileUrl } = await import("@/lib/s3");

  const rows = await db
    .select({
      id: schema.attachments.id,
      title: schema.attachments.title,
      kind: schema.attachments.kind,
      reportCode: schema.attachments.reportCode,
      s3Key: schema.attachments.s3Key,
      contentType: schema.attachments.contentType,
      sizeBytes: schema.attachments.sizeBytes,
      uploadedAt: schema.attachments.uploadedAt,
      uploadedByName: schema.users.name,
    })
    .from(schema.attachments)
    .leftJoin(schema.users, eq(schema.attachments.uploadedBy, schema.users.id))
    .where(
      and(
        eq(schema.attachments.tenantId, tenant.id),
        eq(schema.attachments.patientId, patientId),
        sql`${schema.attachments.deletedAt} IS NULL`
      )
    )
    .orderBy(desc(schema.attachments.uploadedAt));

  return rows.map((r) => ({
    ...r,
    url: getFileUrl(r.s3Key),
  }));
}

export async function deletePatientAttachmentAction(attachmentId: string) {
  const { tenant, user } = await requireClinicStaff();

  const [existing] = await db
    .select({ id: schema.attachments.id, patientId: schema.attachments.patientId })
    .from(schema.attachments)
    .where(
      and(
        eq(schema.attachments.id, attachmentId),
        eq(schema.attachments.tenantId, tenant.id),
        sql`${schema.attachments.deletedAt} IS NULL`
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Attachment not found or already deleted");
  }
  await assertPatientAccess(tenant, user, existing.patientId);

  await db
    .update(schema.attachments)
    .set({
      deletedAt: new Date(),
      deletedBy: user.id,
    })
    .where(
      and(
        eq(schema.attachments.id, attachmentId),
        eq(schema.attachments.tenantId, tenant.id)
      )
    );

  revalidatePath("/app/patients");
  if (existing.patientId) {
    revalidatePath(`/app/patients/${existing.patientId}`);
  }
  revalidatePath("/app/prescriptions");

  return { success: true };
}

export async function getPatientProfileHistoryAction(patientId: string) {
  const { tenant, user } = await requireClinicStaff();
  if (!can({ role: user.role as any, isDoctor: user.isDoctor }, "view_clinical_notes")) {
    throw new Error("You do not have permission to view clinical history.");
  }
  await assertPatientAccess(tenant, user, patientId);
  const { getFileUrl } = await import("@/lib/s3");

  const [patient, prescriptions, appointments, invoices, attachments] = await Promise.all([
    // Patient Profile
    db
      .select()
      .from(schema.patients)
      .where(and(eq(schema.patients.tenantId, tenant.id), eq(schema.patients.id, patientId)))
      .limit(1)
      .then((rows) => rows[0] || null),

    // Past Prescriptions with Items
    db
      .select({
        id: schema.prescriptions.id,
        rxCode: schema.prescriptions.rxCode,
        chiefComplaint: schema.prescriptions.chiefComplaint,
        examination: schema.prescriptions.examination,
        diagnosis: schema.prescriptions.diagnosis,
        investigations: schema.prescriptions.investigations,
        toothCodes: schema.prescriptions.toothCodes,
        nextVisitDate: schema.prescriptions.nextVisitDate,
        createdAt: schema.prescriptions.createdAt,
        doctorName: schema.users.name,
      })
      .from(schema.prescriptions)
      .innerJoin(schema.users, eq(schema.prescriptions.doctorId, schema.users.id))
      .where(and(eq(schema.prescriptions.tenantId, tenant.id), eq(schema.prescriptions.patientId, patientId)))
      .orderBy(desc(schema.prescriptions.createdAt)),

    // Past Appointments
    db
      .select({
        id: schema.appointments.id,
        appointmentCode: schema.appointments.appointmentCode,
        startTime: schema.appointments.startTime,
        status: schema.appointments.status,
        doctorName: schema.users.name,
      })
      .from(schema.appointments)
      .innerJoin(schema.users, eq(schema.appointments.doctorId, schema.users.id))
      .where(and(eq(schema.appointments.tenantId, tenant.id), eq(schema.appointments.patientId, patientId)))
      .orderBy(desc(schema.appointments.startTime)),

    // Invoices
    db
      .select()
      .from(schema.invoices)
      .where(and(eq(schema.invoices.tenantId, tenant.id), eq(schema.invoices.patientId, patientId)))
      .orderBy(desc(schema.invoices.createdAt)),

    // Attachments / Reports
    db
      .select({
        id: schema.attachments.id,
        title: schema.attachments.title,
        kind: schema.attachments.kind,
        reportCode: schema.attachments.reportCode,
        s3Key: schema.attachments.s3Key,
        contentType: schema.attachments.contentType,
        sizeBytes: schema.attachments.sizeBytes,
        uploadedAt: schema.attachments.uploadedAt,
      })
      .from(schema.attachments)
      .where(
        and(
          eq(schema.attachments.tenantId, tenant.id),
          eq(schema.attachments.patientId, patientId),
          sql`${schema.attachments.deletedAt} IS NULL`
        )
      )
      .orderBy(desc(schema.attachments.uploadedAt)),
  ]);

  // Fetch prescription items for all patient's prescriptions
  const prescriptionIds = prescriptions.map((p) => p.id);
  const itemsMap: Record<string, string[]> = {};
  if (prescriptionIds.length > 0) {
    const rxItems = await db
      .select({
        prescriptionId: schema.prescriptionItems.prescriptionId,
        medicineLineSnapshot: schema.prescriptionItems.medicineLineSnapshot,
        dosageTextBn: schema.prescriptionItems.dosageTextBn,
        mealTimingTextBn: schema.prescriptionItems.mealTimingTextBn,
        durationTextBn: schema.prescriptionItems.durationTextBn,
      })
      .from(schema.prescriptionItems)
      .where(
        and(
          eq(schema.prescriptionItems.tenantId, tenant.id),
          sql`${schema.prescriptionItems.prescriptionId} IN ${prescriptionIds}`
        )
      );

    for (const item of rxItems) {
      if (!itemsMap[item.prescriptionId]) {
        itemsMap[item.prescriptionId] = [];
      }
      const label = [
        item.medicineLineSnapshot,
        item.dosageTextBn,
        item.mealTimingTextBn,
        item.durationTextBn,
      ]
        .filter(Boolean)
        .join(" — ");
      itemsMap[item.prescriptionId].push(label);
    }
  }

  const enrichedPrescriptions = prescriptions.map((p) => ({
    ...p,
    items: itemsMap[p.id] || [],
  }));

  const enrichedAttachments = attachments.map((a) => ({
    ...a,
    url: getFileUrl(a.s3Key),
  }));

  return {
    patient,
    prescriptions: enrichedPrescriptions,
    appointments,
    invoices,
    attachments: enrichedAttachments,
  };
}

export interface UpdatePatientInput {
  patientId: string;
  name: string;
  phone: string;
  cardNumber?: string;
  email?: string | null;
  approxAge?: number | null;
  dateOfBirth?: string | null;
  gender: "male" | "female" | "other";
  bloodGroup?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  medicalConditions: string[];
  allergyFlags: string[];
  allergyNotes?: string | null;
  medicalNotes?: string | null;
  assignedDoctorId?: string | null;
}

export async function getPatientForEditAction(patientId: string) {
  const { tenant, user } = await requireClinicStaff();
  await assertPatientAccess(tenant, user, patientId);

  const [patient] = await db
    .select()
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, patientId),
        isNull(schema.patients.deletedAt)
      )
    )
    .limit(1);

  if (!patient) {
    throw new Error("Patient not found or already deleted");
  }

  return patient;
}

export async function updatePatientAction(input: UpdatePatientInput) {
  const { tenant, user } = await requireClinicStaff();

  const normalizedPhone = normalizeBdPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error("Invalid Bangladeshi phone number (must be 01XXXXXXXXX)");
  }

  // Verify patient exists and belongs to tenant
  const [existingPatient] = await db
    .select()
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, input.patientId),
        isNull(schema.patients.deletedAt)
      )
    )
    .limit(1);

  if (!existingPatient) {
    throw new Error("Patient not found or already deleted");
  }

  // If card number is being changed, ensure uniqueness within this clinic
  if (input.cardNumber && input.cardNumber.trim()) {
    const cleanDigits = input.cardNumber.trim().replace(/\D/g, "");
    const minLen = tenant.patientIdMinLen || 10;
    if (cleanDigits.length < minLen) {
      throw new Error(`Patient Card ID must be at least ${minLen} digits.`);
    }

    if (input.cardNumber.trim() !== existingPatient.cardNumber) {
      const [cardConflict] = await db
        .select({ id: schema.patients.id, name: schema.patients.name })
        .from(schema.patients)
        .where(
          and(
            eq(schema.patients.tenantId, tenant.id),
            eq(schema.patients.cardNumber, input.cardNumber.trim()),
            ne(schema.patients.id, input.patientId),
            isNull(schema.patients.deletedAt)
          )
        )
        .limit(1);

      if (cardConflict) {
        throw new Error(`Card number ${input.cardNumber} is already assigned to ${cardConflict.name}`);
      }
    }
  }

  const [updated] = await db
    .update(schema.patients)
    .set({
      name: input.name.trim(),
      phone: normalizedPhone,
      cardNumber: input.cardNumber?.trim() || existingPatient.cardNumber,
      email: input.email?.trim() || null,
      approxAge: input.approxAge !== undefined ? input.approxAge : existingPatient.approxAge,
      dateOfBirth: input.dateOfBirth || null,
      gender: input.gender,
      bloodGroup: input.bloodGroup || null,
      address: input.address?.trim() || null,
      emergencyContactName: input.emergencyContactName?.trim() || null,
      emergencyContactPhone: input.emergencyContactPhone?.trim() || null,
      medicalConditions: input.medicalConditions,
      allergyFlags: input.allergyFlags,
      allergyNotes: input.allergyNotes?.trim() || null,
      medicalNotes: input.medicalNotes?.trim() || null,
      assignedDoctorId: input.assignedDoctorId !== undefined ? input.assignedDoctorId : existingPatient.assignedDoctorId,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, input.patientId)
      )
    )
    .returning();

  revalidatePath("/app/patients");
  revalidatePath(`/app/patients/${input.patientId}`);
  revalidatePath("/app/appointments");
  revalidatePath("/app/queue");
  revalidatePath("/app/prescriptions/new");

  return { success: true, patient: updated };
}

export async function reassignPatientDoctorAction(
  patientId: string,
  newDoctorId: string | null,
  reason?: string,
  allowOverbook?: boolean
) {
  const { tenant, user } = await requireClinicStaff();

  const [patient] = await db
    .select({ id: schema.patients.id, name: schema.patients.name })
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, patientId),
        isNull(schema.patients.deletedAt)
      )
    )
    .limit(1);

  if (!patient) {
    throw new Error("Patient not found or already deleted");
  }

  let doctorName = "Unassigned";
  let targetDocTitle: string | null = null;
  if (newDoctorId) {
    const [doc] = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        doctorTitle: schema.users.doctorTitle,
      })
      .from(schema.users)
      .where(
        and(
          eq(schema.users.tenantId, tenant.id),
          eq(schema.users.id, newDoctorId),
          eq(schema.users.isDoctor, true),
          eq(schema.users.status, "active")
        )
      )
      .limit(1);

    if (!doc) {
      throw new Error("Target doctor not found or is inactive");
    }
    doctorName = doc.name;
    targetDocTitle = doc.doctorTitle;

    // Check if target doctor has an overlap with patient's upcoming appointment today
    if (!allowOverbook) {
      const [patientApt] = await db
        .select({
          id: schema.appointments.id,
          startTime: schema.appointments.startTime,
          endTime: schema.appointments.endTime,
        })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.tenantId, tenant.id),
            eq(schema.appointments.patientId, patientId),
            sql`${schema.appointments.status} NOT IN ('completed', 'cancelled', 'no_show')`
          )
        )
        .limit(1);

      if (patientApt) {
        const overlapping = await db
          .select({ id: schema.appointments.id })
          .from(schema.appointments)
          .where(
            and(
              eq(schema.appointments.tenantId, tenant.id),
              eq(schema.appointments.doctorId, newDoctorId),
              sql`${schema.appointments.id} != ${patientApt.id}`,
              sql`${schema.appointments.status} NOT IN ('cancelled', 'no_show')`,
              sql`${schema.appointments.startTime} < ${patientApt.endTime.toISOString()}`,
              sql`${schema.appointments.endTime} > ${patientApt.startTime.toISOString()}`
            )
          )
          .limit(1);

        if (overlapping.length > 0) {
          return {
            success: false,
            conflict: true,
            message: `${formatDoctorName(doc.name, doc.doctorTitle)} already has an appointment scheduled during this patient's visit time. Overbook to proceed anyway?`,
          };
        }
      }
    }
  }

  const todayDhakaStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  await db.transaction(async (tx) => {
    // 1. Update primary assigned doctor on patient record
    await tx
      .update(schema.patients)
      .set({
        assignedDoctorId: newDoctorId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.patients.tenantId, tenant.id),
          eq(schema.patients.id, patientId)
        )
      );

    if (newDoctorId) {
      // 2. Cascade update to today's active queue entry if any, re-generating serial & prefix
      const [qEntry] = await tx
        .select({
          id: schema.queueEntries.id,
          serialNo: schema.queueEntries.serialNo,
          date: schema.queueEntries.date,
        })
        .from(schema.queueEntries)
        .where(
          and(
            eq(schema.queueEntries.tenantId, tenant.id),
            eq(schema.queueEntries.patientId, patientId),
            eq(schema.queueEntries.date, todayDhakaStr),
            sql`${schema.queueEntries.status} NOT IN ('done', 'cancelled', 'no_show')`
          )
        )
        .limit(1);

      if (qEntry) {
        let queuePatch: Record<string, unknown> = {
          doctorId: newDoctorId,
          updatedBy: user.id,
          updatedAt: new Date(),
        };

        if (qEntry.serialNo) {
          const clinicDoctors = await tx
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(
              and(
                eq(schema.users.tenantId, tenant.id),
                eq(schema.users.isDoctor, true)
              )
            )
            .orderBy(schema.users.createdAt);

          const docIndex = clinicDoctors.findIndex((d) => d.id === newDoctorId);
          const prefixLetter = getDoctorPrefixLetter(docIndex >= 0 ? docIndex : 0);

          const [maxSerialRow] = await tx
            .select({
              maxSerial: sql<number>`COALESCE(MAX(${schema.queueEntries.serialNo}), 0)`,
            })
            .from(schema.queueEntries)
            .where(
              and(
                eq(schema.queueEntries.tenantId, tenant.id),
                eq(schema.queueEntries.date, todayDhakaStr),
                eq(schema.queueEntries.doctorId, newDoctorId)
              )
            );

          const newSerial = Number(maxSerialRow?.maxSerial || 0) + 1;
          const newSerialCode = formatDoctorSerialCode(prefixLetter, newSerial);

          const counterKey = `SERIAL:${todayDhakaStr}:${newDoctorId}`;
          await tx
            .insert(schema.tenantCounters)
            .values({
              tenantId: tenant.id,
              key: counterKey,
              nextValue: newSerial + 1,
            })
            .onConflictDoUpdate({
              target: [schema.tenantCounters.tenantId, schema.tenantCounters.key],
              set: {
                nextValue: sql`GREATEST(${schema.tenantCounters.nextValue}, ${newSerial + 1})`,
              },
            });

          queuePatch.serialNo = newSerial;
          queuePatch.serialCode = newSerialCode;
          queuePatch.queuePosition = newSerial;
        }

        await tx
          .update(schema.queueEntries)
          .set(queuePatch)
          .where(eq(schema.queueEntries.id, qEntry.id));
      }

      // 3. Cascade update to active / upcoming appointments if any
      const appointmentPatch: Record<string, unknown> = {
        doctorId: newDoctorId,
        updatedAt: new Date(),
      };
      if (allowOverbook) {
        appointmentPatch.isOverbooked = true;
      }

      await tx
        .update(schema.appointments)
        .set(appointmentPatch)
        .where(
          and(
            eq(schema.appointments.tenantId, tenant.id),
            eq(schema.appointments.patientId, patientId),
            sql`${schema.appointments.status} NOT IN ('completed', 'cancelled', 'no_show')`
          )
        );
    }
  });

  const { deleteCache } = await import("@/lib/cache");
  await deleteCache(`queue:today:${tenant.id}`);

  revalidatePath("/app/patients");
  revalidatePath(`/app/patients/${patientId}`);
  revalidatePath("/app/queue");
  revalidatePath("/app/appointments");

  return {
    success: true,
    patientId,
    patientName: patient.name,
    doctorId: newDoctorId,
    doctorName,
  };
}

export async function getTenantDoctorsAction() {
  const { tenant } = await requireClinicStaff();
  return db
    .select({
      id: schema.users.id,
      name: schema.users.name,
    })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.tenantId, tenant.id),
        eq(schema.users.isDoctor, true),
        eq(schema.users.status, "active")
      )
    )
    .orderBy(schema.users.name);
}

export async function deletePatientAction(patientId: string) {
  const { tenant, user } = await requireClinicStaff();
  if (!can({ role: user.role as any, isDoctor: user.isDoctor }, "delete_patient")) {
    throw new Error("Only clinic administrators can delete patients.");
  }

  // Verify patient exists and belongs to tenant
  const [existing] = await db
    .select({
      id: schema.patients.id,
      name: schema.patients.name,
      cardNumber: schema.patients.cardNumber,
    })
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, patientId),
        isNull(schema.patients.deletedAt)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Patient not found or already deleted");
  }

  // Soft-delete the patient record
  await db
    .update(schema.patients)
    .set({
      deletedAt: new Date(),
      deletedBy: user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.patients.tenantId, tenant.id),
        eq(schema.patients.id, patientId)
      )
    );

  // Cancel any active queue entries for today
  await db
    .update(schema.queueEntries)
    .set({
      status: "cancelled",
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.queueEntries.tenantId, tenant.id),
        eq(schema.queueEntries.patientId, patientId),
        sql`${schema.queueEntries.status} IN ('booked', 'waiting', 'in_chair')`
      )
    );

  revalidatePath("/app/patients");
  revalidatePath(`/app/patients/${patientId}`);
  revalidatePath("/app/queue");
  revalidatePath("/app/appointments");

  return { success: true, name: existing.name, cardNumber: existing.cardNumber };
}
