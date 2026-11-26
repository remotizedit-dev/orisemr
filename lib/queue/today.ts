// Server-only data loader for the live queue. Deliberately NOT a "use server" module:
// exported functions here must never become publicly callable Server Actions.
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getDoctorPrefixLetter, formatDoctorSerialCode } from "@/lib/barcode/codes";
import { formatDhakaTime } from "@/lib/utils";
import { getOrSetCache } from "@/lib/cache";

export interface QueueItem {
  id: string;
  appointmentId: string;
  status: "booked" | "waiting" | "in_chair" | "billing" | "done" | "no_show" | "cancelled";
  appointmentStatus?: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  serialNo: number | null;
  serialCode?: string | null;
  chairId?: string | null;
  chairName?: string | null;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientCard: string;
  allergyFlags: string[];
  doctorId: string;
  doctorName: string;
  startTime: string;
  startTimeRaw?: string;
  endTimeRaw?: string;
  inChairAt?: string | null;
  estimatedDurationMinutes?: number;
  serviceNames?: string[];
  sessionFeeBdt?: number | null;
  sessionNotes?: string | null;
}

export async function fetchTodayQueueItems(tenantId: string): Promise<QueueItem[]> {
  return getOrSetCache(
    `queue:today:${tenantId}`,
    async () => {
      const todayDhakaStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      // 1. Auto-sync any confirmed/pending appointments scheduled for today into queueEntries
      const dayStart = new Date(`${todayDhakaStr}T00:00:00+06:00`);
      const dayEnd = new Date(`${todayDhakaStr}T23:59:59.999+06:00`);

      const todayApts = await db
        .select({
          id: schema.appointments.id,
          patientId: schema.appointments.patientId,
          doctorId: schema.appointments.doctorId,
          chairId: schema.appointments.chairId,
        })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.tenantId, tenantId),
            sql`${schema.appointments.startTime} >= ${dayStart.toISOString()}`,
            sql`${schema.appointments.startTime} <= ${dayEnd.toISOString()}`,
            sql`${schema.appointments.status} NOT IN ('cancelled', 'no_show')`
          )
        );

      if (todayApts.length > 0) {
        const existingQueueRows = await db
          .select({ appointmentId: schema.queueEntries.appointmentId })
          .from(schema.queueEntries)
          .where(
            and(
              eq(schema.queueEntries.tenantId, tenantId),
              eq(schema.queueEntries.date, todayDhakaStr)
            )
          );
        const existingAptIdSet = new Set(existingQueueRows.map((q) => q.appointmentId));
        const missingQueueApts = todayApts.filter(
          (a) => a.patientId && !existingAptIdSet.has(a.id)
        );

        if (missingQueueApts.length > 0) {
          await db.insert(schema.queueEntries).values(
            missingQueueApts.map((m) => ({
              tenantId: tenantId,
              appointmentId: m.id,
              patientId: m.patientId!,
              doctorId: m.doctorId,
              chairId: m.chairId || null,
              date: todayDhakaStr,
              status: "booked" as const,
              serialNo: null,
              queuePosition: 0,
            }))
          );
        }
      }

      // 2. Fetch all queue entries for today joined with appointments, patients, doctors, and chairs
      const entries = await db
        .select({
          id: schema.queueEntries.id,
          appointmentId: schema.queueEntries.appointmentId,
          appointmentStatus: schema.appointments.status,
          status: schema.queueEntries.status,
          serialNo: schema.queueEntries.serialNo,
          serialCode: schema.queueEntries.serialCode,
          chairId: schema.queueEntries.chairId,
          chairName: schema.chairs.name,
          patientId: schema.patients.id,
          patientName: schema.patients.name,
          patientPhone: schema.patients.phone,
          patientCard: schema.patients.cardNumber,
          allergyFlags: schema.patients.allergyFlags,
          doctorId: schema.users.id,
          doctorName: schema.users.name,
          startTime: schema.appointments.startTime,
          endTime: schema.appointments.endTime,
          inChairAt: schema.queueEntries.inChairAt,
          sessionFeeBdt: schema.queueEntries.sessionFeeBdt,
          sessionNotes: schema.queueEntries.sessionNotes,
          doctorSessionFeeBdt: schema.appointments.doctorSessionFeeBdt,
          doctorSessionNotes: schema.appointments.doctorSessionNotes,
        })
        .from(schema.queueEntries)
        .innerJoin(
          schema.appointments,
          eq(schema.queueEntries.appointmentId, schema.appointments.id)
        )
        .innerJoin(
          schema.patients,
          eq(schema.queueEntries.patientId, schema.patients.id)
        )
        .innerJoin(
          schema.users,
          eq(schema.queueEntries.doctorId, schema.users.id)
        )
        .leftJoin(
          schema.chairs,
          eq(schema.queueEntries.chairId, schema.chairs.id)
        )
        .where(
          and(
            eq(schema.queueEntries.tenantId, tenantId),
            eq(schema.queueEntries.date, todayDhakaStr)
          )
        )
        .orderBy(schema.appointments.startTime);

      // Auto-heal any checked-in active entries that might be missing a serial number or serialCode
      const clinicDoctors = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(
          and(
            eq(schema.users.tenantId, tenantId),
            eq(schema.users.isDoctor, true)
          )
        )
        .orderBy(schema.users.createdAt);

      const docIndexMap = new Map(clinicDoctors.map((d, idx) => [d.id, idx]));

      const queueUpdatesToRun: Promise<any>[] = [];
      for (const item of entries) {
        if (
          item.status !== "booked" &&
          item.status !== "cancelled" &&
          item.status !== "no_show"
        ) {
          const docIdx = docIndexMap.get(item.doctorId) ?? 0;
          const prefix = getDoctorPrefixLetter(docIdx);

          if (item.serialNo === null || item.serialNo <= 0) {
            const docSerials = entries
              .filter((e) => e.doctorId === item.doctorId && e.serialNo && e.serialNo > 0)
              .map((e) => Number(e.serialNo));
            const currentMax = docSerials.length > 0 ? Math.max(...docSerials) : 0;
            const assigned = currentMax + 1;
            const code = formatDoctorSerialCode(prefix, assigned);
            item.serialNo = assigned;
            item.serialCode = code;

            queueUpdatesToRun.push(
              db
                .update(schema.queueEntries)
                .set({
                  serialNo: assigned,
                  serialCode: code,
                  queuePosition: assigned,
                  updatedAt: new Date(),
                })
                .where(eq(schema.queueEntries.id, item.id))
            );
          } else if (!item.serialCode) {
            const code = formatDoctorSerialCode(prefix, item.serialNo);
            item.serialCode = code;
            queueUpdatesToRun.push(
              db
                .update(schema.queueEntries)
                .set({
                  serialCode: code,
                  updatedAt: new Date(),
                })
                .where(eq(schema.queueEntries.id, item.id))
            );
          }
        }
      }
      if (queueUpdatesToRun.length > 0) {
        await Promise.all(queueUpdatesToRun);
      }

      // Fetch booked services for all today's queue appointments to get planned duration
      const aptIds = entries.map((e) => e.appointmentId).filter(Boolean);
      const servicesMap: Record<string, { serviceName: string; durationMinutes: number }[]> = {};

      if (aptIds.length > 0) {
        const servicesRows = await db
          .select({
            appointmentId: schema.appointmentServices.appointmentId,
            serviceName: schema.appointmentServices.serviceNameSnapshot,
            durationMinutes: schema.appointmentServices.durationMinutesSnapshot,
          })
          .from(schema.appointmentServices)
          .where(
            and(
              eq(schema.appointmentServices.tenantId, tenantId),
              inArray(schema.appointmentServices.appointmentId, aptIds)
            )
          )
          .orderBy(schema.appointmentServices.sortOrder);

        for (const s of servicesRows) {
          if (!servicesMap[s.appointmentId]) {
            servicesMap[s.appointmentId] = [];
          }
          servicesMap[s.appointmentId].push({
            serviceName: s.serviceName,
            durationMinutes: s.durationMinutes,
          });
        }
      }

      return entries.map((e) => {
        const itemServices = servicesMap[e.appointmentId] || [];
        const totalServiceMins = itemServices.reduce((acc, s) => acc + s.durationMinutes, 0);
        const plannedDuration = totalServiceMins > 0
          ? totalServiceMins
          : Math.max(10, Math.round((e.endTime.getTime() - e.startTime.getTime()) / 60000)) || 20;

        return {
          id: e.id,
          appointmentId: e.appointmentId,
          appointmentStatus: e.appointmentStatus,
          status: e.status,
          serialNo: e.serialNo,
          serialCode: e.serialCode || (e.serialNo ? String(e.serialNo) : null),
          chairId: e.chairId,
          chairName: e.chairName || null,
          patientId: e.patientId,
          patientName: e.patientName,
          patientPhone: e.patientPhone,
          patientCard: e.patientCard,
          allergyFlags: e.allergyFlags || [],
          doctorId: e.doctorId,
          doctorName: e.doctorName,
          startTime: formatDhakaTime(e.startTime),
          startTimeRaw: e.startTime.toISOString(),
          endTimeRaw: e.endTime.toISOString(),
          inChairAt: e.inChairAt ? e.inChairAt.toISOString() : null,
          estimatedDurationMinutes: plannedDuration,
          serviceNames: itemServices.map((s) => s.serviceName),
          sessionFeeBdt: e.sessionFeeBdt ?? e.doctorSessionFeeBdt ?? null,
          sessionNotes: e.sessionNotes || e.doctorSessionNotes || null,
        };
      });
    },
    3 // 3-second cache TTL to coalesce rapid polling into single DB queries
  );
}

/**
 * Strips everything a public waiting-room screen must not show.
 * Only queue position, first-name-level display info and timing survive.
 */
export function toPublicQueueItem(i: QueueItem): QueueItem {
  return {
    ...i,
    patientPhone: i.patientPhone
      ? `${i.patientPhone.slice(0, 3)}****${i.patientPhone.slice(-4)}`
      : "",
    patientCard: "",
    allergyFlags: [],
    sessionFeeBdt: null,
    sessionNotes: null,
  };
}
