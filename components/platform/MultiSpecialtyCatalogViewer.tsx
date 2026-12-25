"use client";

import { useMemo, useState } from "react";
import { SPECIALTIES, getSpecialtyDefinition, type SpecialtyKey } from "@/lib/specialties";
import { getSpecialtyPresetBundle } from "@/lib/specialty-presets";
import { EyeOff, CheckCircle2, MessageSquare, Pill, Stethoscope, ClipboardList } from "lucide-react";

export function MultiSpecialtyCatalogViewer() {
  const [selectedSpecialty, setSelectedSpecialty] = useState<SpecialtyKey>("dental");

  const specDef = useMemo(
    () => getSpecialtyDefinition(selectedSpecialty),
    [selectedSpecialty]
  );

  const bundle = useMemo(
    () => getSpecialtyPresetBundle(selectedSpecialty),
    [selectedSpecialty]
  );

  const adviceGroups = useMemo(
    () => Array.from(new Set(bundle.adviceTemplates.map((a) => a.groupName))),
    [bundle]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1C1C1E] tracking-tight">
          Multi-Specialty Master Catalogs &amp; Auto-Presets
        </h1>
        <p className="text-sm text-[#6B7280]">
          Inspect the automatic clinical services, Bangladesh medicine brands, Bangla advice, and consultation workflow provisioned for each medical specialty.
        </p>
      </div>

      {/* Specialty Selector Strip */}
      <div className="glass-panel p-4 rounded-2xl border border-[#E4E4E7] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
            Select Medical Category ({SPECIALTIES.length} Specialties Supported)
          </span>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${
              specDef.defaultEnableToothChart
                ? "bg-[#EBF2FC] text-[#2A5CAA] border-[#2A5CAA]/20"
                : "bg-emerald-50 text-emerald-800 border-emerald-200"
            }`}
          >
            {specDef.defaultEnableToothChart ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>FDI Tooth Chart Enabled by Default</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>FDI Tooth Chart Hidden by Default</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {SPECIALTIES.map((s) => {
            const active = s.key === selectedSpecialty;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSelectedSpecialty(s.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "bg-[#2A5CAA] text-white border-[#2A5CAA] shadow-xs"
                    : "bg-white text-[#4B5563] border-[#E4E4E7] hover:border-[#2A5CAA]/40"
                }`}
              >
                <span>{s.badgeIcon}</span>
                <span>{s.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#6B7280] pt-1">
          <strong className="text-[#1C1C1E]">{specDef.name}:</strong> {specDef.description}
        </p>
      </div>

      {/* 4-Column Catalog Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* 1. Services */}
        <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-[#2A5CAA]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1E]">
              Services ({bundle.services.length})
            </h2>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            Across {bundle.categories.length} categories with duration &amp; online booking flags.
          </p>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4E7] text-xs pr-1">
            {bundle.services.map((s) => (
              <div key={s.key} className="py-2 flex justify-between gap-2">
                <span className="font-semibold text-[#1C1C1E]">{s.name}</span>
                <span className="text-[#6B7280] font-mono shrink-0">{s.durationMinutes}m</span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Medicines */}
        <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
          <div className="flex items-center gap-2">
            <Pill className="w-5 h-5 text-[#30D158]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1E]">
              Medicines ({bundle.medicines.length})
            </h2>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            Bangladesh brand &amp; generic formulations with drug-class allergy guards.
          </p>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4E7] text-xs pr-1">
            {bundle.medicines.map((m) => (
              <div key={m.key} className="py-2 flex justify-between gap-2">
                <div>
                  <span className="font-bold text-[#1C1C1E]">
                    {m.brandName || m.genericName}
                    {m.strength ? ` (${m.strength})` : ""}
                  </span>
                  {m.brandName && (
                    <span className="text-[#6B7280] block text-[11px]">
                      {m.genericName}
                    </span>
                  )}
                </div>
                <span className="text-[#6B7280] capitalize text-[10px] font-mono shrink-0">
                  {m.form}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Clinical Findings & Quick Texts */}
        <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-purple-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1E]">
              Findings &amp; Tests ({bundle.quickTexts.length})
            </h2>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            1-click C/C, On Examination, Diagnosis, and Investigations.
          </p>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4E7] text-xs pr-1">
            {bundle.quickTexts.map((qt) => (
              <div key={qt.key} className="py-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#2A5CAA] block">
                  {qt.kind.replace("_", " ")}
                </span>
                <span className="text-[#1C1C1E] font-medium">{qt.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Bangla Advice & Dosages */}
        <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#FF9F0A]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1E]">
              Bangla Advice ({bundle.adviceTemplates.length})
            </h2>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            {bundle.dosagePatterns.length} Bangla dosage chips &amp; {adviceGroups.length} advice groups.
          </p>
          <div className="max-h-80 overflow-y-auto space-y-2 text-xs pr-1">
            {bundle.adviceTemplates.map((adv) => (
              <div key={adv.key} className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E4E4E7]">
                <span className="text-[10px] font-bold text-[#2A5CAA] block">
                  {adv.groupName}
                </span>
                <span className="text-[#1C1C1E] text-[11px]" lang="bn">
                  {adv.textBn}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
