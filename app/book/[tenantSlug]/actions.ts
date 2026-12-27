"use server";

import { headers } from "next/headers";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import {
  calculateAvailableSlots,
  computeWorkingHoursIntersection,
  type CandidateDoctor,
} from "@/lib/scheduling/slot-engine";
import { generateRecordCode, generateAutoCardNumber } from "@/lib/barcode/codes";
import { normalizeBdPhone, getDhakaTodayStr, addDhakaDays, formatDoctorName } from "@/lib/utils";
import {
  sendEmailInBackground,
  renderAppointmentConfirmationHtml,
} from "@/lib/email/mailer";
import { z } from "zod";
import { rateLimit } from "@/lib/cache";
import { getClientIp } from "@/lib/security";
import { sendAppointmentConfirmationSms } from "@/lib/sms/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// better-auth user ids are random text, not UUIDs.
const USER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

async function clientIp(): Promise<string> {
  return getClientIp(await headers());
}

const submitSchema = z.object({
  tenantId: z.string().regex(UUID_RE),
  tenantShortCode: z.string().max(20).optional().default(""),
  date: z.string().regex(DATE_RE),
  time: z.string().regex(/^\d{1,2}:\d{2}$/),
  doctorId: z.string().regex(USER_ID_RE),
  serviceIds: z.array(z.string().regex(UUID_RE)).min(1).max(10),
  isExistingPatient: z.boolean(),
  cardNumber: z.string().trim().max(40).optional(),
  phone: z.string().trim().min(1).max(20),
  name: z.string().trim().max(100).optional(),
  email: z.union([z.string().trim().email().max(200), z.literal("")]).optional(),
  notes: z.string().max(1000).optional(),
});

export async function getPublicAvailableSlots(
  tenantId: string,
  dateStr: string,
  serviceIds: string[],
  doctorId: string = "any"
) {
  if (!serviceIds || serviceIds.length === 0 || !dateStr) return [];
  if (!UUID_RE.test(String(tenantId)) || !DATE_RE.test(String(dateStr))) return [];
  if (!Array.isArray(serviceIds) || serviceIds.length > 10 || !serviceIds.every((s) => UUID_RE.test(String(s)))) return [];
  if (doctorId !== "any" && !USER_ID_RE.test(String(doctorId))) return [];
  if (!(await rateLimit(`pub-slots:${await clientIp()}`, 120, 60))) {
    throw new Error("Too many requests. Please wait a moment and try again.");
  }

  // 1. Resolve target weekday (0..6)
  const [year, month, day] = dateStr.split("-").map(Number);
  const targetDate = new Date(Date.UTC(year, month - 1, day));
  const weekday = targetDate.getUTCDay();
  const dayStart = new Date(`${dateStr}T00:00:00+06:00`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999+06:00`);

  // 2. Fetch everything in 1 single parallel round-trip
  const [
    selectedServices,
    [tenant],
    clinicHours,
    doctors,
    allDoctorSchedules,
    allAppointmentsOnDate,
  ] = await Promise.all([
    db
      .select({ duration: schema.services.durationMinutes })
      .from(schema.services)
      .where(
        and(
          eq(schema.services.tenantId, tenantId),
          inArray(schema.services.id, serviceIds),
          eq(schema.services.bookableOnline, true),
          eq(schema.services.isActive, true)
        )
      ),
    db
      .select()
      .from(schema.tenants)
      .where(and(eq(schema.tenants.id, tenantId), eq(schema.tenants.status, "active")))
      .limit(1),
    db
      .select()
      .from(schema.tenantWorkingHours)
      .where(
        and(
          eq(schema.tenantWorkingHours.tenantId, tenantId),
          eq(schema.tenantWorkingHours.weekday, weekday)
        )
      ),
    db
      .select()
      .from(schema.users)
      .where(
        and(
          eq(schema.users.tenantId, tenantId),
          eq(schema.users.isDoctor, true),
          eq(schema.users.status, "active")
        )
      ),
    db
      .select()
      .from(schema.doctorSchedules)
      .where(
        and(
          eq(schema.doctorSchedules.tenantId, tenantId),
          eq(schema.doctorSchedules.weekday, weekday)
        )
      ),
    db
      .select({
        doctorId: schema.appointments.doctorId,
        startTime: schema.appointments.startTime,
        endTime: schema.appointments.endTime,
      })
      .from(schema.appointments)
      .where(
        and(
          eq(schema.appointments.tenantId, tenantId),
          sql`${schema.appointments.status} IN ('pending', 'confirmed')`,
          sql`${schema.appointments.startTime} >= ${dayStart.toISOString()}`,
          sql`${schema.appointments.startTime} <= ${dayEnd.toISOString()}`
        )
      ),
  ]);

  if (!tenant) return [];

  // Enforce public booking window (days ahead) in Asia/Dhaka
  const dhakaTodayStr = getDhakaTodayStr();
  const maxDaysAhead = tenant.publicBookingDaysAhead ?? 14;
  const maxAllowedDateStr = addDhakaDays(dhakaTodayStr, maxDaysAhead);

  if (dateStr < dhakaTodayStr || dateStr > maxAllowedDateStr) {
    return [];
  }

  const totalDurationMinutes = selectedServices.reduce(
    (acc, s) => acc + s.duration,
    0
  );
  if (totalDurationMinutes === 0) return [];

  // 3. Map candidates in memory (ultra-fast, 0ms)
  const candidates: CandidateDoctor[] = doctors.map((doc) => {
    const personalSchedules = allDoctorSchedules.filter((s) => s.doctorId === doc.id);
    const windows = computeWorkingHoursIntersection(clinicHours, personalSchedules);

    const docAppointments = allAppointmentsOnDate.filter((a) => a.doctorId === doc.id);

    return {
      doctorId: doc.id,
      doctorName: doc.name,
      sortOrder: doc.sortOrder,
      appointmentCountToday: docAppointments.length,
      windows,
      busyIntervals: docAppointments.map((a) => ({
        startTime: new Date(a.startTime),
        endTime: new Date(a.endTime),
      })),
    };
  });

  return calculateAvailableSlots({
    date: dateStr,
    totalDurationMinutes,
    slotGranularityMinutes: tenant.slotGranularityMinutes,
    bookingBufferMinutes: tenant.bookingBufferMinutes,
    minLeadMinutes: tenant.publicBookingMinLeadMinutes,
    selectedDoctorId: doctorId,
    candidates,
  });
}

export async function lookupPublicPatientByCard(
  tenantId: string,
  cardNumber: string,
  phone?: string
) {
  if (!cardNumber || !cardNumber.trim() || cardNumber.length > 40 || !UUID_RE.test(String(tenantId))) {
    return { found: false, verified: false };
  }

  // Throttle card/phone guessing: per IP, and per card regardless of IP.
  const ip = await clientIp();
  const okIp = await rateLimit(`pub-card-ip:${ip}`, 15, 15 * 60);
  const okCard = await rateLimit(`pub-card:${tenantId}:${cardNumber.trim()}`, 8, 15 * 60);
  if (!okIp || !okCard) {
    throw new Error("Too many lookups. Please wait 15 minutes or call the chamber.");
  }

  const cleanCard = cardNumber.trim();
  const [patient] = await db
    .select({
      id: schema.patients.id,
      phone: schema.patients.phone,
    })
    .from(schema.patients)
    .where(
      and(
        eq(schema.patients.tenantId, tenantId),
        eq(schema.patients.cardNumber, cleanCard),
        isNull(schema.patients.deletedAt)
      )
    )
    .limit(1);

  if (!patient) {
    return { found: false, verified: false };
  }

  // If phone is provided, verify match without returning any patient name
  if (phone) {
    const normEntered = normalizeBdPhone(phone);
    const normPatient = normalizeBdPhone(patient.phone);
    if (normEntered && normEntered === normPatient) {
      return { found: true, verified: true };
    }
    return { found: true, verified: false };
  }

  return { found: true, verified: false };
}

export interface SubmitPublicBookingInput {
  tenantId: string;
  tenantShortCode: string;
  date: string;
  time: string;
  doctorId: string;
  serviceIds: string[];
  isExistingPatient: boolean;
  cardNumber?: string;
  phone: string;
  name?: string;
  email?: string;
  notes?: string;
}

export async function submitPublicBooking(rawInput: SubmitPublicBookingInput) {
  const parsed = submitSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error("Some booking details are invalid. Please check the form and try again.");
  }
  const input = parsed.data;
  const normPhone = normalizeBdPhone(input.phone);

  let patientId: string | null = null;
  let patientName = input.name?.trim() || "Patient";
  let patientPhone = normPhone;
  let patientEmail = input.email?.trim() || null;
  let isAutoConfirmed = false;
  let finalAssignedCardNumber: string | null = null;

  // Enforce rate limiting (shared across serverless instances via Redis)
  const ip = await clientIp();
  const okIp = await rateLimit(`pub-book:${ip}:${input.tenantId}`, 12, 5 * 60);
  // Clinic-wide ceiling so a botnet cannot flood one chamber's calendar
  const okTenant = await rateLimit(`pub-book-tenant:${input.tenantId}`, 200, 60 * 60);
  if (!okIp || !okTenant) {
    throw new Error(
      "Too many booking attempts. Please wait a few minutes before trying again."
    );
  }

  const [tenant] = await db
    .select()
    .from(schema.tenants)
    .where(and(eq(schema.tenants.id, input.tenantId), eq(schema.tenants.status, "active")))
    .limit(1);

  if (!tenant) throw new Error("Chamber not found");

  // Respect the public_booking feature toggle (same rule as the booking page)
  const [feature] = await db
    .select({
      platformEnabled: schema.tenantFeatures.platformEnabled,
      tenantEnabled: schema.tenantFeatures.tenantEnabled,
    })
    .from(schema.tenantFeatures)
    .where(
      and(
        eq(schema.tenantFeatures.tenantId, tenant.id),
        eq(schema.tenantFeatures.featureKey, "public_booking")
      )
    )
    .limit(1);
  if (feature && (!feature.platformEnabled || !feature.tenantEnabled)) {
    throw new Error("Online booking is currently disabled for this chamber.");
  }

  // Re-check the slot on the server: the doctor must belong to this chamber, the
  // services must be bookable online, and the time must still be free.
  const freeSlots = await getPublicAvailableSlots(input.tenantId, input.date, input.serviceIds, input.doctorId);
  const wantedTime = input.time.padStart(5, "0");
  const slotOk = freeSlots.some(
    (s: { time: string; doctorId: string }) => s.time.padStart(5, "0") === wantedTime && s.doctorId === input.doctorId
  );
  if (!slotOk) {
    throw new Error("That time slot is no longer available. Please pick another time.");
  }

  // Enforce public booking window on server
  const dhakaTodayStr = getDhakaTodayStr();
  const maxDaysAhead = tenant.publicBookingDaysAhead ?? 14;
  const maxAllowedDateStr = addDhakaDays(dhakaTodayStr, maxDaysAhead);

  if (input.date < dhakaTodayStr || input.date > maxAllowedDateStr) {
    throw new Error(
      `Appointments can only be booked between ${dhakaTodayStr} and ${maxAllowedDateStr} (within ${maxDaysAhead} days).`
    );
  }

  if (input.isExistingPatient && input.cardNumber) {
    // 1. Existing Patient with Chamber Card ID
    const [patient] = await db
      .select()
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, input.tenantId),
          eq(schema.patients.cardNumber, input.cardNumber.trim()),
          isNull(schema.patients.deletedAt)
        )
      )
      .limit(1);

    if (!patient) {
      throw new Error("We couldn't find a registered patient with that chamber card number.");
    }

    // Strict validation: Card is only accepted when entered phone matches patient's phone on file
    if (!normPhone || normPhone !== normalizeBdPhone(patient.phone)) {
      throw new Error("Chamber card number and mobile phone number do not match our records.");
    }

    patientId = patient.id;
    patientName = patient.name;
    patientPhone = patient.phone;
    patientEmail = patient.email || patientEmail;
    finalAssignedCardNumber = patient.cardNumber;
    isAutoConfirmed = tenant.autoConfirmExistingPatientBookings;
  } else {
    // 2. New Patient Booking
    if (!normPhone) {
      throw new Error("Please enter a valid 11-digit Bangladeshi mobile number");
    }
    // Check if phone number already belongs to an existing registered patient
    const [existingPatient] = await db
      .select()
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, input.tenantId),
          eq(schema.patients.phone, normPhone),
          isNull(schema.patients.deletedAt)
        )
      )
      .limit(1);

    if (existingPatient) {
      patientId = existingPatient.id;
      patientName = existingPatient.name;
      patientEmail = existingPatient.email || patientEmail;
      finalAssignedCardNumber = existingPatient.cardNumber;
    }
  }

  if (!patientPhone) {
    throw new Error("Please enter a valid 11-digit Bangladeshi mobile number");
  }

  // Calculate start & end times in Asia/Dhaka (+06:00)
  const startTime = new Date(`${input.date}T${input.time.padStart(5, "0")}:00+06:00`);

  const services = await db
    .select()
    .from(schema.services)
    .where(
      and(
        eq(schema.services.tenantId, input.tenantId),
        inArray(schema.services.id, input.serviceIds),
        eq(schema.services.bookableOnline, true),
        eq(schema.services.isActive, true)
      )
    );

  const totalDuration = services.reduce((acc, s) => acc + s.durationMinutes, 0);
  const endTime = new Date(startTime.getTime() + totalDuration * 60 * 1000);

  const result = await db.transaction(async (tx) => {
    // If not existing patient and not found by phone, auto-register as new patient
    if (!patientId) {
      // Find or advance CARD counter
      const [pCounter] = await tx
        .insert(schema.tenantCounters)
        .values({
          tenantId: input.tenantId,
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

      let pSeq = pCounter ? pCounter.nextValue - 1 : 1;
      let autoCard = generateAutoCardNumber(pSeq, tenant.patientIdMinLen || 10);

      // Loop to guarantee no collision with pre-printed batch cards or existing cards
      while (true) {
        const [colliding] = await tx
          .select({ id: schema.patients.id })
          .from(schema.patients)
          .where(
            and(
              eq(schema.patients.tenantId, input.tenantId),
              eq(schema.patients.cardNumber, autoCard)
            )
          )
          .limit(1);

        if (!colliding) {
          if (pSeq >= pCounter.nextValue) {
            await tx
              .update(schema.tenantCounters)
              .set({ nextValue: pSeq + 1 })
              .where(
                and(
                  eq(schema.tenantCounters.tenantId, input.tenantId),
                  eq(schema.tenantCounters.key, "CARD")
                )
              );
          }
          break;
        }
        pSeq++;
        autoCard = generateAutoCardNumber(pSeq, tenant.patientIdMinLen || 10);
      }

      const [newPatient] = await tx
        .insert(schema.patients)
        .values({
          tenantId: input.tenantId,
          cardNumber: autoCard,
          name: patientName,
          phone: patientPhone,
          email: patientEmail,
          gender: "other",
          createdBy: input.doctorId,
        })
        .returning();

      patientId = newPatient.id;
      finalAssignedCardNumber = newPatient.cardNumber;
    }

    // Increment appointment counter
    const [counter] = await tx
      .insert(schema.tenantCounters)
      .values({
        tenantId: input.tenantId,
        key: "APT",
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
    const appointmentCode = generateRecordCode("APT", tenant.shortCode, seq);

    const [apt] = await tx
      .insert(schema.appointments)
      .values({
        tenantId: input.tenantId,
        appointmentCode,
        patientId,
        pendingPatientName: patientName,
        pendingPatientPhone: patientPhone,
        pendingPatientEmail: patientEmail,
        doctorId: input.doctorId,
        startTime,
        endTime,
        status: isAutoConfirmed ? "confirmed" : "pending",
        source: "public_booking",
        notes: input.notes,
      })
      .returning();

    // Insert booked services into appointment_services (Batch Insert)
    if (services.length > 0) {
      await tx.insert(schema.appointmentServices).values(
        services.map((srv, i) => ({
          tenantId: input.tenantId,
          appointmentId: apt.id,
          serviceId: srv.id,
          serviceNameSnapshot: srv.name,
          durationMinutesSnapshot: srv.durationMinutes,
          priceBdtSnapshot: srv.priceBdt,
          toothCodes: [],
          sortOrder: i + 1,
        }))
      );
    }

    // If auto-confirmed, create queue entry
    if (isAutoConfirmed && patientId) {
      await tx.insert(schema.queueEntries).values({
        tenantId: input.tenantId,
        appointmentId: apt.id,
        patientId,
        doctorId: input.doctorId,
        date: input.date,
        status: "booked",
      });
    }

    return {
      appointmentId: apt.id,
      appointmentCode,
      isAutoConfirmed,
      patientCardNumber: finalAssignedCardNumber,
      // Patient name omitted to prevent leaking names via public confirmation screens
    };
  });

  // Send SMS confirmation asynchronously in background (respects tenant SMS counter)
  if (result.appointmentId) {
    sendAppointmentConfirmationSms({
      tenantId: input.tenantId,
      appointmentId: result.appointmentId,
    }).catch((err) => {
      console.warn("Notice: public booking SMS not dispatched:", err);
    });
  }

  // Send email confirmation if an email is provided
  if (input.email) {
    try {
      const [assignedDoctor] = await db
        .select({ name: schema.users.name, title: schema.users.doctorTitle })
        .from(schema.users)
        .where(eq(schema.users.id, input.doctorId))
        .limit(1);

      const docName = assignedDoctor
        ? formatDoctorName(assignedDoctor.name, assignedDoctor.title)
        : "Dental Surgeon";

      sendEmailInBackground({
        to: input.email.trim(),
        subject: result.isAutoConfirmed
          ? `Appointment Confirmed - ${tenant.name} (${result.appointmentCode})`
          : `Appointment Request Received - ${tenant.name} (${result.appointmentCode})`,
        html: renderAppointmentConfirmationHtml({
          patientName: input.name || "Patient",
          doctorName: docName,
          clinicName: tenant.name,
          clinicAddress: tenant.address || undefined,
          clinicPhone: tenant.phone || undefined,
          displayTime: `${input.date} at ${input.time}`,
          appointmentCode: result.appointmentCode,
          isConfirmed: result.isAutoConfirmed,
        }),
      });
    } catch (e) {
      console.warn("Notice: could not prepare booking confirmation email:", e);
    }
  }

  return result;
}
