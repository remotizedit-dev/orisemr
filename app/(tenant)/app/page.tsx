import Link from "next/link";
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { requireClinicStaff } from "@/lib/session";
import { formatBdt, formatDhakaDate, formatDoctorName } from "@/lib/utils";
import {
  Calendar,
  CreditCard,
  FileText,
  Layers,
  Printer,
  UserPlus,
  Users,
} from "lucide-react";

export const metadata = {
  title: "Dashboard",
};

export default async function TenantDashboardPage() {
  const { tenant, user, enabledModules } = await requireClinicStaff();

  const canPrescribe = Boolean(
    (user.isDoctor ||
      user.role === "DOCTOR" ||
      user.role === "TENANT_ADMIN" ||
      user.role === "SUPER_ADMIN") &&
      user.role !== "RECEPTIONIST"
  );

  const isPureDoctor = Boolean(
    (user.isDoctor || user.role === "DOCTOR") &&
      user.role !== "TENANT_ADMIN" &&
      user.role !== "SUPER_ADMIN" &&
      user.role !== "RECEPTIONIST"
  );

  const visibilityMode =
    (tenant.doctorPatientVisibilityMode as "ISOLATED" | "COLLABORATIVE") ||
    "ISOLATED";
  const filterByDoctor = isPureDoctor && visibilityMode === "ISOLATED";

  const todayDhakaStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const todayStart = new Date(`${todayDhakaStr}T00:00:00+06:00`);

  // Fetch only the data needed for this chamber's active modules in parallel
  const [
    todayQueue,
    todayAppointments,
    dues,
    patientCountRows,
    totalRxCountRows,
    todayRxCountRows,
    followUpsTodayRows,
    recentPrescriptions,
    recentPatients,
  ] = await Promise.all([
    // 1. Today's queue entries (only if queue module enabled)
    enabledModules.queue
      ? db
          .select({
            id: schema.queueEntries.id,
            status: schema.queueEntries.status,
            serialNo: schema.queueEntries.serialNo,
            serialCode: schema.queueEntries.serialCode,
            patientName: schema.patients.name,
            patientCard: schema.patients.cardNumber,
            doctorName: schema.users.name,
          })
          .from(schema.queueEntries)
          .innerJoin(
            schema.patients,
            eq(schema.queueEntries.patientId, schema.patients.id)
          )
          .innerJoin(
            schema.users,
            eq(schema.queueEntries.doctorId, schema.users.id)
          )
          .where(
            and(
              eq(schema.queueEntries.tenantId, tenant.id),
              eq(schema.queueEntries.date, todayDhakaStr),
              filterByDoctor
                ? eq(schema.queueEntries.doctorId, user.id)
                : undefined
            )
          )
      : Promise.resolve([]),

    // 2. Scheduled appointments (only if appointments module enabled)
    enabledModules.appointments
      ? db
          .select({
            id: schema.appointments.id,
            code: schema.appointments.appointmentCode,
            startTime: schema.appointments.startTime,
            status: schema.appointments.status,
            patientId: schema.appointments.patientId,
            patientName: schema.patients.name,
            patientPhone: schema.patients.phone,
            pendingName: schema.appointments.pendingPatientName,
            doctorName: schema.users.name,
          })
          .from(schema.appointments)
          .leftJoin(
            schema.patients,
            eq(schema.appointments.patientId, schema.patients.id)
          )
          .innerJoin(
            schema.users,
            eq(schema.appointments.doctorId, schema.users.id)
          )
          .where(
            and(
              eq(schema.appointments.tenantId, tenant.id),
              filterByDoctor
                ? eq(schema.appointments.doctorId, user.id)
                : undefined
            )
          )
          .orderBy(desc(schema.appointments.startTime))
          .limit(6)
      : Promise.resolve([]),

    // 3. Outstanding Dues sum (only if billing module enabled)
    enabledModules.billing
      ? db
          .select({
            total: schema.invoices.totalBdt,
            paid: schema.invoices.paidBdt,
          })
          .from(schema.invoices)
          .where(
            and(
              eq(schema.invoices.tenantId, tenant.id),
              inArray(schema.invoices.status, ["due", "partial"]),
              filterByDoctor ? eq(schema.invoices.doctorId, user.id) : undefined
            )
          )
      : Promise.resolve([]),

    // 4. Registered patients count
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.patients)
      .where(
        and(
          eq(schema.patients.tenantId, tenant.id),
          isNull(schema.patients.deletedAt),
          filterByDoctor
            ? eq(schema.patients.assignedDoctorId, user.id)
            : undefined
        )
      ),

    // 5. Total prescriptions count
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.prescriptions)
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          filterByDoctor
            ? eq(schema.prescriptions.doctorId, user.id)
            : undefined
        )
      ),

    // 6. Prescriptions written today
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.prescriptions)
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          gte(schema.prescriptions.createdAt, todayStart),
          filterByDoctor
            ? eq(schema.prescriptions.doctorId, user.id)
            : undefined
        )
      ),

    // 7. Follow-ups scheduled for today
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.prescriptions)
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          eq(schema.prescriptions.nextVisitDate, todayDhakaStr),
          filterByDoctor
            ? eq(schema.prescriptions.doctorId, user.id)
            : undefined
        )
      ),

    // 8. Recent prescriptions (used prominently when appointments/queue are off)
    db
      .select({
        id: schema.prescriptions.id,
        rxCode: schema.prescriptions.rxCode,
        diagnosis: schema.prescriptions.diagnosis,
        createdAt: schema.prescriptions.createdAt,
        patientId: schema.prescriptions.patientId,
        patientName: schema.patients.name,
        patientCard: schema.patients.cardNumber,
        doctorName: schema.users.name,
      })
      .from(schema.prescriptions)
      .innerJoin(
        schema.patients,
        eq(schema.prescriptions.patientId, schema.patients.id)
      )
      .innerJoin(
        schema.users,
        eq(schema.prescriptions.doctorId, schema.users.id)
      )
      .where(
        and(
          eq(schema.prescriptions.tenantId, tenant.id),
          filterByDoctor
            ? eq(schema.prescriptions.doctorId, user.id)
            : undefined
        )
      )
      .orderBy(desc(schema.prescriptions.createdAt))
      .limit(6),

    // 9. Recent registered patients for 1-click Rx creation
    !enabledModules.appointments || !enabledModules.billing
      ? db
          .select({
            id: schema.patients.id,
            name: schema.patients.name,
            phone: schema.patients.phone,
            cardNumber: schema.patients.cardNumber,
            approxAge: schema.patients.approxAge,
            gender: schema.patients.gender,
          })
          .from(schema.patients)
          .where(
            and(
              eq(schema.patients.tenantId, tenant.id),
              isNull(schema.patients.deletedAt),
              filterByDoctor
                ? eq(schema.patients.assignedDoctorId, user.id)
                : undefined
            )
          )
          .orderBy(desc(schema.patients.createdAt))
          .limit(6)
      : Promise.resolve([]),
  ]);

  const waitingCount = todayQueue.filter((q) => q.status === "waiting").length;
  const inChairCount = todayQueue.filter((q) => q.status === "in_chair").length;
  const billingCount = todayQueue.filter((q) => q.status === "billing").length;
  const doneCount = todayQueue.filter((q) => q.status === "done").length;

  const totalDueAmount = dues.reduce(
    (acc, inv) => acc + (inv.total - inv.paid),
    0
  );

  const totalPatientsCount = patientCountRows[0]?.count ?? 0;
  const totalRxCount = totalRxCountRows[0]?.count ?? 0;
  const todayRxCount = todayRxCountRows[0]?.count ?? 0;
  const followUpsTodayCount = followUpsTodayRows[0]?.count ?? 0;

  const isRxCentricMode = !enabledModules.queue && !enabledModules.appointments;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[#1C1C1E] tracking-tight">
            {isRxCentricMode
              ? "Digital Prescription Workspace"
              : "Today's Chamber Dashboard"}
          </h1>
          <p className="text-base font-medium text-[#4B5563] mt-1">
            {isRxCentricMode
              ? "Register patients, look up past records, and write or print smart Digital Prescriptions."
              : "Live patient arrivals, chamber activity, and clinical overview."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/app/patients/new"
            prefetch={false}
            className="px-4.5 py-3 rounded-2xl bg-white border border-[#E4E4E7] text-[#1C1C1E] hover:bg-[#F4F4F5] text-sm font-bold flex items-center gap-2 shadow-xs transition"
          >
            <UserPlus className="w-4 h-4 text-[#2A5CAA]" />
            <span>New Patient</span>
          </Link>

          {canPrescribe && (
            <Link
              href="/app/prescriptions/new"
              prefetch={false}
              className={`px-4.5 py-3 rounded-2xl text-sm font-bold flex items-center gap-2 shadow-sm transition ${
                enabledModules.queue
                  ? "bg-white border border-[#E4E4E7] text-[#2A5CAA] hover:bg-[#EBF2FC]"
                  : "bg-[#2A5CAA] hover:bg-[#1E4282] text-white"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Write Digital Rx</span>
            </Link>
          )}

          {enabledModules.queue && (
            <Link
              href="/app/queue"
              prefetch={false}
              className="px-4.5 py-3 rounded-2xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-sm font-bold flex items-center gap-2 shadow-sm transition"
            >
              <Layers className="w-4 h-4" />
              <span>Open Live Queue</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards Grid (Adapts to Live Queue mode vs Digital Rx mode) */}
      {enabledModules.queue ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <Link
            href="/app/queue"
            prefetch={false}
            className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                Waiting Lounge
              </span>
              <div className="w-3 h-3 rounded-full bg-[#FF9F0A]" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#1C1C1E]">
                {waitingCount}
              </span>
              <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                View queue →
              </span>
            </div>
          </Link>

          <Link
            href="/app/queue"
            prefetch={false}
            className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                {tenant.enableChairManagement
                  ? "In Dental Chair"
                  : "In Consultation"}
              </span>
              <div className="w-3 h-3 rounded-full bg-[#2A5CAA] animate-ping" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#2A5CAA]">
                {inChairCount}
              </span>
              <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                {tenant.enableChairManagement
                  ? "Chair active →"
                  : "View active →"}
              </span>
            </div>
          </Link>

          {enabledModules.billing ? (
            <Link
              href="/app/queue"
              prefetch={false}
              className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                  Pending Billing
                </span>
                <div className="w-3 h-3 rounded-full bg-[#FF453A]" />
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-4xl font-black text-[#1C1C1E]">
                  {billingCount}
                </span>
                <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                  Take payment →
                </span>
              </div>
            </Link>
          ) : (
            <Link
              href="/app/prescriptions"
              prefetch={false}
              className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                  Rx Written Today
                </span>
                <div className="w-3 h-3 rounded-full bg-[#2A5CAA]" />
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-4xl font-black text-[#1C1C1E]">
                  {todayRxCount}
                </span>
                <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                  View Rx list →
                </span>
              </div>
            </Link>
          )}

          <div className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                Completed Today
              </span>
              <div className="w-3 h-3 rounded-full bg-[#30D158]" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#1C1C1E]">
                {doneCount}
              </span>
              <span className="text-sm text-[#4B5563] font-semibold">
                Visits finished
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <Link
            href="/app/patients"
            prefetch={false}
            className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                Total Patients
              </span>
              <Users className="w-4 h-4 text-[#2A5CAA]" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#1C1C1E]">
                {totalPatientsCount}
              </span>
              <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                Directory →
              </span>
            </div>
          </Link>

          <Link
            href={canPrescribe ? "/app/prescriptions/new" : "/app/prescriptions"}
            prefetch={false}
            className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                Rx Issued Today
              </span>
              <div className="w-3 h-3 rounded-full bg-[#30D158]" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#2A5CAA]">
                {todayRxCount}
              </span>
              <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                {canPrescribe ? "Write Rx →" : "View all →"}
              </span>
            </div>
          </Link>

          <Link
            href="/app/prescriptions"
            prefetch={false}
            className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                Total Prescriptions
              </span>
              <FileText className="w-4 h-4 text-[#6B7280]" />
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-4xl font-black text-[#1C1C1E]">
                {totalRxCount}
              </span>
              <span className="text-sm text-[#2A5CAA] font-bold group-hover:underline">
                Archive →
              </span>
            </div>
          </Link>

          {enabledModules.billing ? (
            <Link
              href="/app/billing/dues"
              prefetch={false}
              className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] hover:border-[#2A5CAA]/40 transition group shadow-2xs hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                  Pending Dues
                </span>
                <CreditCard className="w-4 h-4 text-[#FF9F0A]" />
              </div>
              <div className="mt-4 flex items-baseline justify-between gap-2">
                <span className="text-2xl sm:text-3xl font-black text-[#1C1C1E] font-mono truncate">
                  {formatBdt(totalDueAmount)}
                </span>
                <span className="text-xs text-[#2A5CAA] font-bold group-hover:underline shrink-0">
                  Dues →
                </span>
              </div>
            </Link>
          ) : (
            <div className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold uppercase text-[#4B5563] tracking-wide">
                  Follow-ups Today
                </span>
                <div className="w-3 h-3 rounded-full bg-[#FF9F0A]" />
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-4xl font-black text-[#1C1C1E]">
                  {followUpsTodayCount}
                </span>
                <span className="text-sm text-[#4B5563] font-semibold">
                  Scheduled revisits
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Appointments (when enabled) OR Recent Digital Prescriptions */}
        <div
          className={`${
            enabledModules.billing || recentPatients.length > 0
              ? "lg:col-span-2"
              : "lg:col-span-3"
          } space-y-6`}
        >
          {enabledModules.appointments ? (
            <div className="glass-panel rounded-3xl border border-[#E4E4E7] overflow-hidden shadow-2xs">
              <div className="p-5 border-b border-[#E4E4E7] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-5 h-5 text-[#2A5CAA]" />
                  <h2 className="text-base font-extrabold text-[#1C1C1E]">
                    Today&apos;s Appointments
                  </h2>
                </div>
                <Link
                  href="/app/appointments"
                  prefetch={false}
                  className="text-sm font-bold text-[#2A5CAA] hover:underline"
                >
                  All Appointments →
                </Link>
              </div>

              <div className="divide-y divide-[#E4E4E7]">
                {todayAppointments.length === 0 ? (
                  <div className="p-10 text-center text-sm font-medium text-[#6B7280]">
                    No appointments booked for today.
                  </div>
                ) : (
                  todayAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-4 hover:bg-white/80 transition flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="min-w-[100px] text-center px-3 py-2 rounded-2xl bg-[#E8EEF7] border border-[#2A5CAA]/20 shrink-0 shadow-2xs">
                          <span className="text-sm font-black text-[#2A5CAA] block whitespace-nowrap font-mono tracking-tight">
                            {formatDhakaDate(apt.startTime, "hh:mm a")}
                          </span>
                          <span className="text-xs text-[#6B7280] block mt-0.5 whitespace-nowrap font-medium">
                            {formatDhakaDate(apt.startTime, "dd MMM yyyy")}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-base text-[#1C1C1E] truncate">
                            {apt.patientId ? (
                              <Link
                                href={`/app/patients/${apt.patientId}`}
                                prefetch={false}
                                className="hover:text-[#2A5CAA] hover:underline"
                                title="Open patient profile"
                              >
                                {apt.patientName || apt.pendingName || "Patient"}
                              </Link>
                            ) : (
                              <span>
                                {apt.patientName || apt.pendingName || "Patient"}
                              </span>
                            )}
                          </div>
                          <div className="text-xs sm:text-sm text-[#4B5563] truncate mt-0.5">
                            <span className="font-mono font-bold text-[#2A5CAA]">
                              {apt.code}
                            </span>{" "}
                            • Doctor: {formatDoctorName(apt.doctorName)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${
                            apt.status === "confirmed"
                              ? "bg-[#E8F8EE] text-[#30D158]"
                              : apt.status === "pending"
                              ? "bg-[#FFF7EB] text-[#FF9F0A]"
                              : "bg-[#F4F4F5] text-[#6B7280]"
                          }`}
                        >
                          {apt.status}
                        </span>
                        {apt.patientId && (
                          <Link
                            href={`/app/patients/${apt.patientId}`}
                            prefetch={false}
                            className="text-xs sm:text-sm font-bold text-[#2A5CAA] hover:underline hidden sm:inline"
                          >
                            Profile →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl border border-[#E4E4E7] overflow-hidden shadow-2xs">
              <div className="p-5 border-b border-[#E4E4E7] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-[#2A5CAA]" />
                  <h2 className="text-base font-extrabold text-[#1C1C1E]">
                    Recent Digital Prescriptions
                  </h2>
                </div>
                <Link
                  href="/app/prescriptions"
                  prefetch={false}
                  className="text-sm font-bold text-[#2A5CAA] hover:underline"
                >
                  All Prescriptions →
                </Link>
              </div>

              <div className="divide-y divide-[#E4E4E7]">
                {recentPrescriptions.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm font-medium text-[#6B7280]">
                      No prescriptions written yet. Register a patient and issue your first Digital Rx!
                    </p>
                    {canPrescribe && (
                      <Link
                        href="/app/prescriptions/new"
                        prefetch={false}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A5CAA] text-white text-xs font-bold hover:bg-[#1E4282] transition"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Write First Prescription</span>
                      </Link>
                    )}
                  </div>
                ) : (
                  recentPrescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-4 hover:bg-white/80 transition flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/app/patients/${rx.patientId}`}
                            prefetch={false}
                            className="font-extrabold text-base text-[#1C1C1E] hover:text-[#2A5CAA] hover:underline truncate"
                          >
                            {rx.patientName}
                          </Link>
                          <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-[#E8EEF7] text-[#2A5CAA] font-bold">
                            {rx.rxCode}
                          </span>
                        </div>
                        <div className="text-xs text-[#4B5563] truncate mt-0.5">
                          {rx.diagnosis ? (
                            <span className="font-semibold text-[#1C1C1E]">
                              Dx: {rx.diagnosis} •{" "}
                            </span>
                          ) : null}
                          <span>
                            {formatDoctorName(rx.doctorName)} •{" "}
                            {formatDhakaDate(rx.createdAt, "dd MMM yyyy, hh:mm a")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/print/prescription/${rx.id}`}
                          target="_blank"
                          prefetch={false}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#E4E4E7] hover:border-[#2A5CAA]/40 text-xs font-bold text-[#1C1C1E] flex items-center gap-1.5 transition"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#2A5CAA]" />
                          <span>Print</span>
                        </Link>
                        {canPrescribe && (
                          <Link
                            href={`/app/prescriptions/new?patientId=${rx.patientId}`}
                            prefetch={false}
                            className="px-3 py-1.5 rounded-xl bg-[#EBF2FC] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white text-xs font-bold transition hidden sm:inline-flex"
                          >
                            Rewrite Rx
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Billing Dues (if enabled) & Quick Patient Rx List */}
        {(enabledModules.billing || recentPatients.length > 0) && (
          <div className="space-y-6">
            {enabledModules.billing && (
              <div className="glass-panel p-6 rounded-3xl border border-[#E4E4E7] space-y-4 shadow-2xs">
                <div className="flex items-center gap-2.5 pb-2 border-b border-[#E4E4E7]">
                  <CreditCard className="w-5 h-5 text-[#FF9F0A]" />
                  <h2 className="text-base font-extrabold text-[#1C1C1E]">
                    Outstanding Patient Dues
                  </h2>
                </div>

                <div>
                  <span className="text-sm font-semibold text-[#4B5563] block">
                    Total Unpaid Balance:
                  </span>
                  <span className="text-3xl font-black text-[#1C1C1E] mt-1 block font-mono">
                    {formatBdt(totalDueAmount)}
                  </span>
                </div>

                <p className="text-sm text-[#6B7280] leading-relaxed">
                  Review overdue patient invoices and record settled balances at front desk.
                </p>

                <Link
                  href="/app/billing/dues"
                  prefetch={false}
                  className="block text-center py-3 px-4 rounded-xl bg-white border border-[#E4E4E7] hover:border-[#2A5CAA]/40 text-sm font-bold text-[#1C1C1E] hover:bg-[#F4F4F5] transition shadow-2xs"
                >
                  Review Dues List →
                </Link>
              </div>
            )}

            {recentPatients.length > 0 && (
              <div className="glass-panel rounded-3xl border border-[#E4E4E7] overflow-hidden shadow-2xs">
                <div className="p-5 border-b border-[#E4E4E7] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4.5 h-4.5 text-[#2A5CAA]" />
                    <h2 className="text-sm font-extrabold text-[#1C1C1E]">
                      Recent Patients
                    </h2>
                  </div>
                  <Link
                    href="/app/patients"
                    prefetch={false}
                    className="text-xs font-bold text-[#2A5CAA] hover:underline"
                  >
                    All →
                  </Link>
                </div>

                <div className="divide-y divide-[#E4E4E7]">
                  {recentPatients.map((pt) => (
                    <div
                      key={pt.id}
                      className="p-3.5 hover:bg-white/80 transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/app/patients/${pt.id}`}
                          prefetch={false}
                          className="text-xs font-extrabold text-[#1C1C1E] hover:text-[#2A5CAA] hover:underline block truncate"
                        >
                          {pt.name}
                        </Link>
                        <span className="text-[11px] text-[#6B7280] font-mono block truncate">
                          {pt.phone || pt.cardNumber}
                        </span>
                      </div>

                      {canPrescribe ? (
                        <Link
                          href={`/app/prescriptions/new?patientId=${pt.id}`}
                          prefetch={false}
                          className="px-2.5 py-1.5 rounded-lg bg-[#EBF2FC] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white text-[11px] font-bold shrink-0 transition"
                        >
                          + Write Rx
                        </Link>
                      ) : (
                        <Link
                          href={`/app/patients/${pt.id}`}
                          prefetch={false}
                          className="text-[11px] font-bold text-[#2A5CAA] hover:underline shrink-0"
                        >
                          Profile →
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
