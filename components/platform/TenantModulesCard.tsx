"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Boxes,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
  Sparkles,
} from "lucide-react";
import {
  CORE_ALWAYS_ON_MODULES,
  MODULE_DEFINITIONS,
  MODULE_KEYS,
  MODULE_PACKAGES,
  detectModulePackage,
  normalizeModulesMap,
  type ModuleKey,
  type ModulePackageKey,
  type TenantModulesMap,
} from "@/lib/modules";
import { updateTenantModulesAction } from "@/app/(platform)/platform/tenants/actions";

interface TenantModulesCardProps {
  tenantId: string;
  initialModules: TenantModulesMap;
}

export function TenantModulesCard({
  tenantId,
  initialModules,
}: TenantModulesCardProps) {
  const router = useRouter();
  const [savedModules, setSavedModules] = useState<TenantModulesMap>(() =>
    normalizeModulesMap(initialModules)
  );
  const [modules, setModules] = useState<TenantModulesMap>(() =>
    normalizeModulesMap(initialModules)
  );
  const [isSaving, setIsSaving] = useState(false);

  const activePackage = useMemo(() => detectModulePackage(modules), [modules]);

  const isDirty = useMemo(
    () => MODULE_KEYS.some((k) => modules[k] !== savedModules[k]),
    [modules, savedModules]
  );

  const handleSelectPackage = (pkgKey: ModulePackageKey) => {
    const pkg = MODULE_PACKAGES.find((p) => p.key === pkgKey);
    if (!pkg) return;
    setModules(normalizeModulesMap(pkg.modules));
  };

  const handleToggleModule = (key: ModuleKey) => {
    setModules((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      return normalizeModulesMap(next);
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await updateTenantModulesAction(tenantId, modules);
      if (!res.success || !res.enabledModules) {
        toast.error(res.error || "Could not update modules.");
        return;
      }
      setSavedModules(res.enabledModules);
      setModules(res.enabledModules);
      toast.success("EMR modules updated! Clinic workspace menus adjusted immediately.");
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save module configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E] flex items-center gap-2">
          <Boxes className="w-4 h-4 text-[#2A5CAA]" />
          <span>EMR Modules &amp; Mode</span>
        </h2>
        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#EBF2FC] text-[#2A5CAA] border border-[#2A5CAA]/20 uppercase">
          {activePackage === "custom"
            ? "Custom Mix"
            : MODULE_PACKAGES.find((p) => p.key === activePackage)?.name || "Active"}
        </span>
      </div>

      {/* 1-Click Package Preset Pills */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-[#6B7280] block">
          Quick Package Presets:
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {MODULE_PACKAGES.map((pkg) => {
            const isSelected = activePackage === pkg.key;
            return (
              <button
                key={pkg.key}
                type="button"
                onClick={() => handleSelectPackage(pkg.key)}
                className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                  isSelected
                    ? "bg-[#EBF2FC] border-[#2A5CAA] ring-1 ring-[#2A5CAA]"
                    : "bg-white border-[#E4E4E7] hover:border-[#2A5CAA]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold text-[#1C1C1E] truncate">
                    {pkg.name}
                  </span>
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A5CAA] shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-[#6B7280] block truncate mt-0.5">
                  {pkg.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Always-On Core Modules */}
      <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900">
          <Lock className="w-3 h-3 text-emerald-700" />
          <span>Core Always Enabled</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CORE_ALWAYS_ON_MODULES.map((core) => (
            <span
              key={core.key}
              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-emerald-800 border border-emerald-200"
            >
              ✓ {core.label}
            </span>
          ))}
        </div>
      </div>

      {/* Individual Module Toggles */}
      <div className="divide-y divide-[#F4F4F5]">
        {MODULE_DEFINITIONS.map((mod) => {
          const isLockedOff =
            mod.requires?.some((reqKey) => !modules[reqKey]) ?? false;
          const isChecked = modules[mod.key] && !isLockedOff;

          return (
            <label
              key={mod.key}
              className={`py-2.5 flex items-start justify-between gap-3 ${
                isLockedOff ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              }`}
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#1C1C1E] block">
                  {mod.label}
                </span>
                <span className="text-[11px] text-[#6B7280] block leading-snug">
                  {isLockedOff
                    ? "Requires Appointment Scheduling to be enabled"
                    : mod.description}
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isChecked}
                disabled={isLockedOff}
                onClick={() => !isLockedOff && handleToggleModule(mod.key)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors mt-0.5 cursor-pointer disabled:cursor-not-allowed ${
                  isChecked ? "bg-[#2A5CAA]" : "bg-[#D4D4D8]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-2xs ${
                    isChecked ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </button>
            </label>
          );
        })}
      </div>

      {/* Save Button */}
      <button
        type="button"
        onClick={handleSave}
        disabled={!isDirty || isSaving}
        className="w-full py-2.5 px-4 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
      >
        {isSaving ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Updating Chamber Modules...</span>
          </>
        ) : isDirty ? (
          <>
            <Save className="w-3.5 h-3.5" />
            <span>Save Module Changes</span>
          </>
        ) : (
          <>
            <Sparkles className="w-3.5 h-3.5" />
            <span>Modules Up to Date</span>
          </>
        )}
      </button>
    </div>
  );
}
