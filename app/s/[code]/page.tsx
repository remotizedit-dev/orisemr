import { notFound, redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { generateSignedPrintUrl } from "@/lib/signed-urls";
import { ExpiredLinkScreen } from "@/components/print/ExpiredLinkScreen";
import { formatDhakaDate } from "@/lib/utils";
import { BarcodeSvg } from "@/components/barcode/BarcodeSvg";
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Stethoscope,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ShortPreviewRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = (code || "").trim();
  if (!cleanCode) {
    notFound();
  }

  const [link] = await db
    .select()
    .from(schema.shortLinks)
    .where(eq(schema.shortLinks.code, cleanCode))
    .limit(1);

  if (!link) {
    notFound();
  }

  const [tenant] = await db
    .select({
      id: schema.tenants.id,
      name: schema.tenants.name,
      phone: schema.tenants.phone,
      address: schema.tenants.address,
      brandColor: schema.tenants.brandColor,
    })
    .from(schema.tenants)
    .where(eq(schema.tenants.id, link.tenantId))
    .limit(1);

  if (link.expiresAt.getTime() < Date.now()) {
    return <ExpiredLinkScreen clinicName={tenant?.name} phone={tenant?.phone} />;
  }

  // Record click count asynchronously without blocking redirect/render
  db.update(schema.shortLinks)
    .set({ clicks: sql`${schema.shortLinks.clicks} + 1` })
    .where(eq(schema.shortLinks.code, cleanCode))
    .catch(() => {});

  if (link.targetType === "prescription") {
    const signedRxUrl = generateSignedPrintUrl(
      `/print/prescription/${link.targetId}`,
      3600
    );
    redirect(`${signedRxUrl}&view=pdf`);
  }

  if (link.targetType === "invoice") {
    const signedInvUrl = generateSignedPrintUrl(
      `/print/invoice/${link.targetId}`,
      3600
    );
    redirect(`${signedInvUrl}&view=pdf`);
  }

  if (link.targetType === "appointment") {
    const [apt] = await db
      .select({
        id: schema.appointments.id,
        appointmentCode: schema.appointments.appointmentCode,
        startTime: schema.appointments.startTime,
        endTime: schema.appointments.endTime,
        status: schema.appointments.status,
        doctorName: schema.users.name,
        doctorTitle: schema.users.doctorTitle,
        doctorSpecialty: schema.users.doctorSpecialty,
        serialNo: schema.queueEntries.serialNo,
      })
      .from(schema.appointments)
      .innerJoin(schema.users, eq(schema.appointments.doctorId, schema.users.id))
      .leftJoin(
        schema.queueEntries,
        eq(schema.appointments.id, schema.queueEntries.appointmentId)
      )
      .where(eq(schema.appointments.id, link.targetId))
      .limit(1);

    if (!apt || !tenant) {
      notFound();
    }

    const brand = tenant.brandColor || "#2A5CAA";

    return (
      <div className="min-h-screen bg-[#F4F4F5] flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E4E4E7] shadow-xl overflow-hidden">
          {/* Brand Top Strip */}
          <div
            className="px-6 py-5 text-white space-y-1"
            style={{ backgroundColor: brand }}
          >
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-85 block">
              Digital Appointment Slip
            </span>
            <h1 className="text-xl font-black tracking-tight">{tenant.name}</h1>
            {tenant.address && (
              <p className="text-xs opacity-90 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{tenant.address}</span>
              </p>
            )}
          </div>

          <div className="p-6 space-y-5">
            {/* Status & Serial */}
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                  apt.status === "confirmed"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : apt.status === "cancelled"
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{apt.status}</span>
              </span>

              {apt.serialNo ? (
                <span className="px-3 py-1 rounded-xl bg-[#EBF2FC] text-[#2A5CAA] font-mono text-xs font-black border border-[#2A5CAA]/20">
                  Serial #{apt.serialNo}
                </span>
              ) : null}
            </div>

            {/* Date, Time & Doctor */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-[#2A5CAA] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#64748B] font-semibold block">
                    Appointment Date
                  </span>
                  <span className="text-sm font-extrabold text-[#1C1C1E]">
                    {formatDhakaDate(apt.startTime, "EEEE, dd MMM yyyy")}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#2A5CAA] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#64748B] font-semibold block">
                    Scheduled Time
                  </span>
                  <span className="text-sm font-extrabold text-[#1C1C1E] font-mono">
                    {formatDhakaDate(apt.startTime, "hh:mm a")} –{" "}
                    {formatDhakaDate(apt.endTime, "hh:mm a")}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Stethoscope className="w-4 h-4 text-[#2A5CAA] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#64748B] font-semibold block">
                    Consultant Doctor
                  </span>
                  <span className="text-sm font-extrabold text-[#1C1C1E] block">
                    {apt.doctorTitle || "Dr."} {apt.doctorName}
                  </span>
                  {apt.doctorSpecialty && (
                    <span className="text-[11px] text-[#64748B]">
                      {apt.doctorSpecialty}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Barcode for Front Desk Check-in */}
            <div className="text-center pt-1">
              <BarcodeSvg
                value={apt.appointmentCode}
                width={1.3}
                height={34}
                fontSize={10}
                className="inline-block"
              />
              <p className="text-[11px] text-[#6B7280] mt-1">
                Show this slip at the reception desk upon arrival.
              </p>
            </div>

            {tenant.phone && (
              <a
                href={`tel:${tenant.phone}`}
                className="w-full py-3 px-4 rounded-xl bg-[#F4F4F5] hover:bg-[#E8EEF7] text-[#1C1C1E] hover:text-[#2A5CAA] text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                <Phone className="w-4 h-4 text-[#2A5CAA]" />
                <span>Call Chamber ({tenant.phone})</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  notFound();
}
