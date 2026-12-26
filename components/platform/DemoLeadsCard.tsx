"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CalendarCheck,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  Building2,
} from "lucide-react";
import { getSpecialtyDefinition } from "@/lib/specialties";
import { formatDhakaDate } from "@/lib/utils";
import type { DemoLeadRecord, DemoLeadStatus } from "@/app/actions/lead";
import {
  updateDemoLeadStatusAction,
  deleteDemoLeadAction,
} from "@/app/(platform)/platform/actions";

interface Props {
  initialLeads: DemoLeadRecord[];
}

function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("01")) return `88${digits}`;
  return digits;
}

export default function DemoLeadsCard({ initialLeads }: Props) {
  const [leads, setLeads] = useState<DemoLeadRecord[]>(initialLeads);
  const [statusFilter, setStatusFilter] = useState<"ALL" | DemoLeadStatus>("ALL");
  const [isPending, startTransition] = useTransition();

  const newCount = leads.filter((l) => l.status === "NEW").length;

  const filteredLeads =
    statusFilter === "ALL"
      ? leads
      : leads.filter((l) => l.status === statusFilter);

  const handleStatusChange = (leadId: string, nextStatus: DemoLeadStatus) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l))
    );
    startTransition(async () => {
      try {
        await updateDemoLeadStatusAction(leadId, nextStatus);
        toast.success(`Lead marked as ${nextStatus}`);
      } catch {
        toast.error("Failed to update lead status");
      }
    });
  };

  const handleDelete = (leadId: string, name: string) => {
    if (!window.confirm(`Delete demo request from ${name}?`)) return;
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    startTransition(async () => {
      try {
        await deleteDemoLeadAction(leadId);
        toast.success("Demo request removed");
      } catch {
        toast.error("Failed to delete demo request");
      }
    });
  };

  const statusBadgeClasses: Record<DemoLeadStatus, string> = {
    NEW: "bg-amber-100 text-amber-900 border-amber-300",
    CONTACTED: "bg-blue-100 text-blue-800 border-blue-300",
    CONVERTED: "bg-emerald-100 text-emerald-800 border-emerald-300",
    ARCHIVED: "bg-gray-100 text-gray-600 border-gray-200",
  };

  return (
    <div className="glass-panel rounded-2xl border border-[#E4E4E7] overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E8EEF7] text-[#2A5CAA] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#1C1C1E]">
                Demo Booking Requests ({leads.length})
              </h2>
              {newCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black uppercase tracking-wider">
                  {newCount} New
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Live inquiries submitted by doctors and chambers via{" "}
              <a
                href="/booking"
                target="_blank"
                rel="noreferrer"
                className="text-[#2A5CAA] font-mono hover:underline inline-flex items-center gap-0.5"
              >
                /booking <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(["ALL", "NEW", "CONTACTED", "CONVERTED", "ARCHIVED"] as const).map(
            (st) => {
              const active = statusFilter === st;
              const count =
                st === "ALL"
                  ? leads.length
                  : leads.filter((l) => l.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#2A5CAA] text-white shadow-2xs"
                      : "bg-white border border-[#E4E4E7] text-[#6B7280] hover:text-[#1C1C1E]"
                  }`}
                >
                  {st === "ALL" ? "All" : st} ({count})
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Leads List */}
      {filteredLeads.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#6B7280]">
          No demo requests in this view yet. Submissions from{" "}
          <span className="font-mono text-[#2A5CAA]">/booking</span> will appear here immediately.
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4E7]">
          {filteredLeads.map((lead) => {
            const specDef = getSpecialtyDefinition(
              lead.specialty || "general_practice"
            );
            const waPhone = normalizeWhatsAppNumber(lead.phone);
            const waMsg = encodeURIComponent(
              `আসসালামু আলাইকুম ${lead.name}, Oris EMR-এ ফ্রি ডেমো রিকোয়েস্ট করার জন্য ধন্যবাদ! আমরা কখন আপনাকে লাইভ ডেমো দেখাতে পারি?`
            );

            const provisionParams = new URLSearchParams();
            if (lead.chamberName) provisionParams.set("name", lead.chamberName);
            if (lead.specialty) provisionParams.set("specialty", lead.specialty);
            if (lead.name) provisionParams.set("adminName", lead.name);
            if (lead.phone) provisionParams.set("phone", lead.phone);
            if (lead.email) provisionParams.set("email", lead.email);
            if (lead.chamberArea && lead.chamberArea !== "N/A") {
              provisionParams.set("address", lead.chamberArea);
            }

            return (
              <div
                key={lead.id}
                className="p-4 sm:p-5 hover:bg-white/80 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                {/* Left Details */}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-[#1C1C1E]">
                      {lead.name}
                    </span>

                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[#1E293B]">
                      <span>{specDef.badgeIcon}</span>
                      <span>{specDef.shortLabel}</span>
                    </span>

                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border uppercase ${
                        statusBadgeClasses[lead.status] || statusBadgeClasses.NEW
                      }`}
                    >
                      {lead.status}
                    </span>

                    <span className="text-[11px] text-[#9CA3AF]">
                      • {formatDhakaDate(new Date(lead.createdAt), "dd MMM yyyy, hh:mm a")}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563]">
                    <span className="inline-flex items-center gap-1 font-bold text-[#1C1C1E] font-mono">
                      <Phone className="w-3.5 h-3.5 text-[#2A5CAA]" />
                      {lead.phone}
                    </span>

                    {lead.chamberName && (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Building2 className="w-3.5 h-3.5 text-[#6B7280]" />
                        {lead.chamberName}
                      </span>
                    )}

                    {lead.chamberArea && lead.chamberArea !== "N/A" && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#6B7280]" />
                        {lead.chamberArea}
                      </span>
                    )}

                    {lead.preferredTime && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        {lead.preferredTime}
                      </span>
                    )}

                    {lead.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#6B7280]" />
                        {lead.email}
                      </span>
                    )}
                  </div>

                  {lead.notes && (
                    <p className="text-xs text-[#374151] bg-[#F8FAFC] border border-[#E4E4E7] rounded-lg px-3 py-1.5 mt-1">
                      <strong>Note:</strong> {lead.notes}
                    </p>
                  )}

                  {(lead.utmSource || lead.utmCampaign) && (
                    <div className="text-[10px] text-[#6B7280] font-mono">
                      UTM: {[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ")}
                    </div>
                  )}
                </div>

                {/* Right Action Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`https://wa.me/${waPhone}?text=${waMsg}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs transition shadow-2xs"
                  >
                    WhatsApp
                  </a>

                  <a
                    href={`tel:${lead.phone}`}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] text-[#1C1C1E] font-semibold text-xs transition"
                  >
                    Call
                  </a>

                  <Link
                    href={`/platform/tenants/new?${provisionParams.toString()}`}
                    className="px-3 py-1.5 rounded-xl bg-[#E8EEF7] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white font-bold text-xs transition inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Provision Clinic</span>
                  </Link>

                  <select
                    value={lead.status}
                    disabled={isPending}
                    onChange={(e) =>
                      handleStatusChange(
                        lead.id,
                        e.target.value as DemoLeadStatus
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E4E4E7] text-xs font-bold text-[#1C1C1E] focus:outline-none focus:border-[#2A5CAA]"
                  >
                    <option value="NEW">NEW</option>
                    <option value="CONTACTED">CONTACTED</option>
                    <option value="CONVERTED">CONVERTED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(lead.id, lead.name)}
                    className="p-1.5 rounded-xl text-[#9CA3AF] hover:text-[#DC2626] hover:bg-red-50 transition cursor-pointer"
                    title="Delete demo request"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
