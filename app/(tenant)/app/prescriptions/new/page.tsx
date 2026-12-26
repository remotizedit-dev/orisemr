import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireClinicStaff } from "@/lib/session";
import { PrescriptionBuilder } from "@/components/prescription/PrescriptionBuilder";
import { SelectPatientForPrescription } from "@/components/prescription/SelectPatientForPrescription";
import { getPatientAttachmentsAction } from "@/app/(tenant)/app/patients/actions";
import { getOrSetCache } from "@/lib/cache";
import { ShieldAlert } from "lucide-react";
import { canDoctorAccessPatient } from "@/lib/patient-privacy";
import { getFileUrl } from "@/lib/s3";
import { getSpecialtyDefinition } from "@/lib/specialties";
import { extractStrengthFromSnapshot } from "@/lib/prescription-format";

/**
 * Cache chamber clinical catalogs (medicines, dosage patterns, timings, durations, advice, quick texts)
 * for 5 minutes across requests so the Prescription Builder opens in 0ms without hitting Neon DB.
 */
const getCachedPrescriptionCatalog = async (tenantId: string) => {
  return getOrSetCache(
    `catalog:prescription:${tenantId}`,
    async () => {
      const [
        catalogMedicines,
        dosagePatterns,
        mealTimings,
        durationOptions,
        adviceTemplates,
        quickTexts,
      ] = await Promise.all([
    db
      .select({
        id: schema.medicines.id,
        brandName: schema.medicines.brandName,
        genericName: schema.medicines.genericName,
        strength: schema.medicines.strength,
        form: schema.medicines.form,
        drugClass: schema.medicines.drugClass,
      })
      .from(schema.medicines)
      .where(
        and(
          eq(schema.medicines.tenantId, tenantId),
          eq(schema.medicines.isActive, true)
        )
      ),

    db
      .select({
        id: schema.dosagePatterns.id,
        labelBn: schema.dosagePatterns.labelBn,
        code: schema.dosagePatterns.code,
        formGroup: schema.dosagePatterns.formGroup,
      })
      .from(schema.dosagePatterns)
      .where(
        and(
          eq(schema.dosagePatterns.tenantId, tenantId),
          eq(schema.dosagePatterns.isActive, true)
        )
      ),

    db
      .select({
        id: schema.mealTimings.id,
        labelBn: schema.mealTimings.labelBn,
        code: schema.mealTimings.code,
      })
      .from(schema.mealTimings)
      .where(
        and(
          eq(schema.mealTimings.tenantId, tenantId),
          eq(schema.mealTimings.isActive, true)
        )
      ),

    db
      .select({
        id: schema.durationOptions.id,
        labelBn: schema.durationOptions.labelBn,
        daysCount: schema.durationOptions.daysCount,
      })
      .from(schema.durationOptions)
      .where(
        and(
          eq(schema.durationOptions.tenantId, tenantId),
          eq(schema.durationOptions.isActive, true)
        )
      ),

    db
      .select({
        id: schema.adviceTemplates.id,
        groupName: schema.adviceTemplates.groupName,
        textBn: schema.adviceTemplates.textBn,
      })
      .from(schema.adviceTemplates)
      .where(
        and(
          eq(schema.adviceTemplates.tenantId, tenantId),
          eq(schema.adviceTemplates.isActive, true)
        )
      ),

    db
      .select({
        id: schema.quickTexts.id,
        kind: schema.quickTexts.kind,
        text: schema.quickTexts.text,
      })
      .from(schema.quickTexts)
      .where(
        and(
          eq(schema.quickTexts.tenantId, tenantId),
          eq(schema.quickTexts.isActive, true)
        )
      ),
  ]);

      return {
        catalogMedicines,
        dosagePatterns,
        mealTimings,
        durationOptions,
        adviceTemplates,
        quickTexts,
      };
    },
    300 // 5 minutes TTL
  );
};

export default async function NewPrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; appointmentId?: string }>;
}) {
  const { tenant, user, enabledModules } = await requireClinicStaff();

  const canPrescribe =
    (user.isDoctor ||
    user.role === "DOCTOR" ||
    user.role === "TENANT_ADMIN" ||
    user.role === "SUPER_ADMIN") &&
    user.role !== "RECEPTIONIST";

  if (!canPrescribe) {
    redirect("/app/prescriptions");
  }

  const { patientId: rawPatientId, appointmentId: rawAppointmentId } = await searchParams;

  const patientId = rawPatientId ? decodeURIComponent(rawPatientId).trim() : "";
  const appointmentId =
    rawAppointmentId &&
    rawAppointmentId !== "undefined" &&
    rawAppointmentId !== "null" &&
    /^[0-9a-fA-F-]{36}$/.test(rawAppointmentId)
      ? rawAppointmentId
      : undefined;

  if (!patientId || patientId === "undefined" || patientId === "null") {
    const recentPatients = await db
      .select({
        id: schema.patients.id,
        name: schema.patients.name,
        phone: schema.patients.phone,
        cardNumber: schema.patients.cardNumber,
        gender: schema.patients.gender,
        approxAge: schema.patients.approxAge,
      })
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, tenant.id),
          isNull(schema.patients.deletedAt)
        )
      )
      .orderBy(desc(schema.patients.createdAt))
      .limit(6);

    return <SelectPatientForPrescription recentPatients={recentPatients} />;
  }

  const isUuid = /^[0-9a-fA-F-]{36}$/.test(patientId);

  // Fetch patient profile by UUID or card number, and cached clinical catalogs in parallel
  const [patient, catalog] = await Promise.all([
    db
      .select()
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, tenant.id),
          isUuid
            ? eq(schema.patients.id, patientId)
            : eq(schema.patients.cardNumber, patientId)
        )
      )
      .limit(1)
      .then((rows) => rows[0] || null),

    getCachedPrescriptionCatalog(tenant.id),
  ]);

  if (!patient) {
    const recentPatients = await db
      .select({
        id: schema.patients.id,
        name: schema.patients.name,
        phone: schema.patients.phone,
        cardNumber: schema.patients.cardNumber,
        gender: schema.patients.gender,
        approxAge: schema.patients.approxAge,
      })
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, tenant.id),
          isNull(schema.patients.deletedAt)
        )
      )
      .orderBy(desc(schema.patients.createdAt))
      .limit(6);

    return <SelectPatientForPrescription recentPatients={recentPatients} />;
  }

  // Enforce strict privacy check: Doctor cannot write prescription for unassigned patient in ISOLATED mode
  const hasAccess = await canDoctorAccessPatient(tenant, user, patient.id, patient.assignedDoctorId);
  if (!hasAccess) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-[#1C1C1E]">
          Patient Not Assigned to You
        </h2>
        <p className="text-sm text-[#64748B] max-w-md mx-auto">
          Under your chamber&apos;s strict privacy settings, you can only write prescriptions for patients assigned to your care or who have an active consultation with you today.
        </p>
        <div className="pt-2">
          <Link
            href="/app/prescriptions"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A5CAA] text-white font-bold text-xs hover:bg-[#1E4282] transition"
          >
            Return to Prescriptions
          </Link>
        </div>
      </div>
    );
  }

  // Fetch patient clinical attachments (when reports enabled) and latest Rx in parallel
  const [attachmentsData, [latestRx]] = await Promise.all([
    enabledModules.reports
      ? getPatientAttachmentsAction(patient.id)
      : Promise.resolve([]),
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
        notes: schema.prescriptions.notes,
        sessionNotes: schema.prescriptions.sessionNotes,
        sessionFeeBdt: schema.prescriptions.sessionFeeBdt,
        createdAt: schema.prescriptions.createdAt,
        doctorName: schema.users.name,
      })
      .from(schema.prescriptions)
      .leftJoin(schema.users, eq(schema.prescriptions.doctorId, schema.users.id))
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          eq(schema.prescriptions.patientId, patient.id)
        )
      )
      .orderBy(desc(schema.prescriptions.createdAt))
      .limit(1),
  ]);

  const patientReports = attachmentsData.map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    reportCode: r.reportCode,
    s3Key: r.s3Key,
    contentType: r.contentType,
    sizeBytes: r.sizeBytes,
    uploadedAt:
      r.uploadedAt instanceof Date ? r.uploadedAt.toISOString() : String(r.uploadedAt),
    uploadedByName: r.uploadedByName,
    url: r.url,
  }));

  // Fetch items and advice for previous prescription if found
  let previousPrescription: any = null;
  if (latestRx) {
    const [previousItems, previousAdvice] = await Promise.all([
      db
        .select({
          medicineId: schema.prescriptionItems.medicineId,
          medicineLineSnapshot: schema.prescriptionItems.medicineLineSnapshot,
          dosagePatternId: schema.prescriptionItems.dosagePatternId,
          dosageTextBn: schema.prescriptionItems.dosageTextBn,
          mealTimingId: schema.prescriptionItems.mealTimingId,
          mealTimingTextBn: schema.prescriptionItems.mealTimingTextBn,
          durationOptionId: schema.prescriptionItems.durationOptionId,
          durationTextBn: schema.prescriptionItems.durationTextBn,
          customInstruction: schema.prescriptionItems.customInstruction,
          brandName: schema.medicines.brandName,
          genericName: schema.medicines.genericName,
          strength: schema.medicines.strength,
          form: schema.medicines.form,
          drugClass: schema.medicines.drugClass,
        })
        .from(schema.prescriptionItems)
        .innerJoin(schema.medicines, eq(schema.prescriptionItems.medicineId, schema.medicines.id))
        .where(
          and(
            eq(schema.prescriptionItems.tenantId, tenant.id),
            eq(schema.prescriptionItems.prescriptionId, latestRx.id)
          )
        )
        .orderBy(schema.prescriptionItems.sortOrder),

      db
        .select({
          textBn: schema.prescriptionAdvice.textBn,
        })
        .from(schema.prescriptionAdvice)
        .where(
          and(
            eq(schema.prescriptionAdvice.tenantId, tenant.id),
            eq(schema.prescriptionAdvice.prescriptionId, latestRx.id)
          )
        )
        .orderBy(schema.prescriptionAdvice.sortOrder),
    ]);

    previousPrescription = {
      id: latestRx.id,
      rxCode: latestRx.rxCode,
      chiefComplaint: latestRx.chiefComplaint,
      examination: latestRx.examination,
      diagnosis: latestRx.diagnosis,
      investigations: latestRx.investigations,
      toothCodes: latestRx.toothCodes || [],
      nextVisitDate: latestRx.nextVisitDate,
      notes: latestRx.notes,
      sessionNotes: latestRx.sessionNotes,
      sessionFeeBdt: latestRx.sessionFeeBdt,
      createdAt: latestRx.createdAt.toISOString(),
      doctorName: latestRx.doctorName,
      items: previousItems.map((pi, idx) => ({
        id: `prev-${pi.medicineId}-${idx}`,
        medicineId: pi.medicineId,
        brandName: pi.brandName,
        genericName: pi.genericName,
        strength: extractStrengthFromSnapshot(pi.medicineLineSnapshot, {
          form: pi.form,
          brandName: pi.brandName,
          genericName: pi.genericName,
          fallbackStrength: pi.strength,
        }),
        form: pi.form,
        drugClass: pi.drugClass,
        dosagePatternId: pi.dosagePatternId || undefined,
        dosageTextBn: pi.dosageTextBn || undefined,
        mealTimingId: pi.mealTimingId || undefined,
        mealTimingTextBn: pi.mealTimingTextBn || undefined,
        durationOptionId: pi.durationOptionId || undefined,
        durationTextBn: pi.durationTextBn || undefined,
        customInstruction: pi.customInstruction || undefined,
      })),
      advice: previousAdvice.map((a) => a.textBn),
    };
  }

  return (
    <div className="space-y-6">
      <PrescriptionBuilder
        patient={{
          id: patient.id,
          name: patient.name,
          cardNumber: patient.cardNumber,
          gender: patient.gender,
          approxAge: patient.approxAge,
          allergyFlags: patient.allergyFlags || [],
          medicalConditions: patient.medicalConditions || [],
          bloodGroup: patient.bloodGroup || null,
          phone: patient.phone || null,
        }}
        appointmentId={appointmentId}
        previousPrescription={previousPrescription}
        initialReports={patientReports}
        catalogMedicines={catalog.catalogMedicines}
        dosagePatterns={catalog.dosagePatterns}
        mealTimings={catalog.mealTimings}
        durationOptions={catalog.durationOptions}
        adviceTemplates={catalog.adviceTemplates}
        quickTexts={catalog.quickTexts}
        clinic={{
          name: tenant.name,
          address: tenant.address,
          phone: tenant.phone,
          logoKey: tenant.logoKey,
          logoUrl: tenant.logoKey ? getFileUrl(tenant.logoKey) : null,
          rxPrintLetterhead: tenant.rxPrintLetterhead,
          specialty: tenant.specialty,
          enableToothChart: tenant.enableToothChart,
          enableChairManagement: tenant.enableChairManagement,
        }}
        doctor={{
          name: user.name,
          doctorTitle: user.doctorTitle || "Dr.",
          doctorDegrees:
            user.doctorDegrees || getSpecialtyDefinition(tenant.specialty).defaultDegrees,
          doctorSpecialty:
            user.doctorSpecialty || getSpecialtyDefinition(tenant.specialty).practitionerTitle,
          doctorRegNo: user.doctorRegNo || "BMDC-Reg",
        }}
        enabledModules={enabledModules}
      />
    </div>
  );
}
