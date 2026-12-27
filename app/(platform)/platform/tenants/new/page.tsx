"use client";

import { useEffect, useMemo, useState } from "react";
import { generateTempPassword } from "@/lib/temp-password";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClinicAction } from "../actions";
import {
  SPECIALTIES,
  getSpecialtyDefinition,
  isValidSpecialtyKey,
  type SpecialtyKey,
} from "@/lib/specialties";
import { getSpecialtyPresetBundle } from "@/lib/specialty-presets";
import { DoctorDegreesInput } from "@/components/ui/DoctorDegreesInput";
import {
  CORE_ALWAYS_ON_MODULES,
  DEFAULT_ENABLED_MODULES,
  MODULE_DEFINITIONS,
  MODULE_PACKAGES,
  detectModulePackage,
  getModulePackagePreset,
  isValidModulePackageKey,
  normalizeModulesMap,
  type ModuleKey,
  type ModulePackageKey,
  type TenantModulesMap,
} from "@/lib/modules";
import {
  AlertCircle,
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle2,
  CreditCard,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Pill,
  Search,
  Sparkles,
  Stethoscope,
  UserCheck,
} from "lucide-react";

export default function NewTenantPage() {
  const router = useRouter();
  const [specialty, setSpecialty] = useState<SpecialtyKey>("dental");
  const [specialtyFilter, setSpecialtyFilter] = useState("");
  const [enableToothChart, setEnableToothChart] = useState(true);
  const [enabledModules, setEnabledModules] = useState<TenantModulesMap>({
    ...DEFAULT_ENABLED_MODULES,
  });
  const [planName, setPlanName] = useState("Standard");
  const [priceBdt, setPriceBdt] = useState<number>(2000);
  const [smsQuotaLimit, setSmsQuotaLimit] = useState<number>(50);
  const [hasEditedPlanFields, setHasEditedPlanFields] = useState(false);

  const [isDoctor, setIsDoctor] = useState(true);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [prefillPhone, setPrefillPhone] = useState("");
  const [prefillEmail, setPrefillEmail] = useState("");
  const [prefillAddress, setPrefillAddress] = useState("");
  const [prefillAdminName, setPrefillAdminName] = useState("");
  const [doctorDegrees, setDoctorDegrees] = useState("BDS, PGT");
  const [doctorSpecialty, setDoctorSpecialty] = useState("Dental Surgeon");
  const [hasEditedDoctorFields, setHasEditedDoctorFields] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");

  useEffect(() => {
    setAdminPassword(generateTempPassword());

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qName = sp.get("name");
      const qSpec = sp.get("specialty");
      const qPhone = sp.get("phone");
      const qEmail = sp.get("email");
      const qAddress = sp.get("address");
      const qAdminName = sp.get("adminName");
      const qPackage = sp.get("package");

      if (qPackage && isValidModulePackageKey(qPackage)) {
        const pkg = getModulePackagePreset(qPackage);
        setEnabledModules(normalizeModulesMap(pkg.modules));
        setPlanName(pkg.recommendedPlanName);
        setPriceBdt(pkg.recommendedPriceBdt);
      }

      if (qSpec && isValidSpecialtyKey(qSpec)) {
        setSpecialty(qSpec);
        const def = getSpecialtyDefinition(qSpec);
        setEnableToothChart(def.defaultEnableToothChart);
        setDoctorDegrees(def.defaultDegrees);
        setDoctorSpecialty(def.practitionerTitle);
      }
      if (qName) {
        setName(qName);
        setSlug(
          qName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
        );
        const acronym = qName
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
          .slice(0, 4);
        if (acronym.length >= 2) setShortCode(acronym);
      }
      if (qPhone) setPrefillPhone(qPhone);
      if (qEmail) setPrefillEmail(qEmail);
      if (qAddress) setPrefillAddress(qAddress);
      if (qAdminName) setPrefillAdminName(qAdminName);
    }
  }, []);

  const currentSpecialtyDef = useMemo(
    () => getSpecialtyDefinition(specialty),
    [specialty]
  );

  const currentPresetSummary = useMemo(() => {
    const bundle = getSpecialtyPresetBundle(specialty);
    return {
      categoriesCount: bundle.categories.length,
      servicesCount: bundle.services.length,
      medicinesCount: bundle.medicines.length,
      adviceCount: bundle.adviceTemplates.length,
      quickTextsCount: bundle.quickTexts.length,
      sampleServices: bundle.services.slice(0, 4).map((s) => s.name),
      sampleMedicines: bundle.medicines
        .slice(0, 5)
        .map((m) => m.brandName || m.genericName),
    };
  }, [specialty]);

  const filteredSpecialties = useMemo(() => {
    const q = specialtyFilter.trim().toLowerCase();
    if (!q) return SPECIALTIES;
    return SPECIALTIES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.practitionerTitle.toLowerCase().includes(q)
    );
  }, [specialtyFilter]);

  const activeModulePackage = useMemo(
    () => detectModulePackage(enabledModules),
    [enabledModules]
  );

  const handleSelectModulePackage = (pkgKey: ModulePackageKey) => {
    const pkg = getModulePackagePreset(pkgKey);
    setEnabledModules(normalizeModulesMap(pkg.modules));
    if (!hasEditedPlanFields) {
      setPlanName(pkg.recommendedPlanName);
      setPriceBdt(pkg.recommendedPriceBdt);
    }
  };

  const handleToggleIndividualModule = (modKey: ModuleKey) => {
    setEnabledModules((prev) =>
      normalizeModulesMap({
        ...prev,
        [modKey]: !prev[modKey],
      })
    );
  };

  const handleSelectSpecialty = (nextKey: SpecialtyKey) => {
    setSpecialty(nextKey);
    const def = getSpecialtyDefinition(nextKey);
    setEnableToothChart(def.defaultEnableToothChart);
    if (!hasEditedDoctorFields) {
      setDoctorDegrees(def.defaultDegrees);
      setDoctorSpecialty(def.practitionerTitle);
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    if (!slug) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generatedSlug);
    }
    if (!shortCode && val.length >= 2) {
      const acronym = val
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 4);
      setShortCode(acronym);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData(e.currentTarget);
      formData.set("specialty", specialty);
      formData.set("enableToothChart", enableToothChart ? "true" : "false");
      formData.set(
        "modulePackage",
        activeModulePackage === "custom" ? "" : activeModulePackage
      );
      formData.set("enabledModulesJson", JSON.stringify(enabledModules));

      const res = await createClinicAction(formData);

      if (res?.error) {
        setErrorMessage(res.error);
        toast.error(res.error);
        setIsSubmitting(false);
        return;
      }

      toast.success(
        `${currentSpecialtyDef.shortLabel} chamber provisioned with specialty services, medicines & workflow!`
      );
      router.push("/platform/tenants");
    } catch (err: any) {
      const msg =
        err?.message || "An unexpected error occurred while creating the clinic.";
      setErrorMessage(msg);
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/platform/tenants"
          className="p-2 rounded-xl bg-white border border-[#E4E4E7] text-[#6B7280] hover:text-[#1C1C1E] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold text-[#1C1C1E] tracking-tight">
            Create New Clinic / Medical Chamber
          </h1>
          <p className="text-sm text-[#6B7280]">
            Select any medical specialty to auto-provision tailored services, Bangladesh medicine brands, Bangla advice, and clinical workflow.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-[#FFF2F2] border border-[#FF453A]/30 text-[#D70015] flex items-start gap-3 animate-in fade-in duration-200">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#FF453A]" />
          <div>
            <p className="font-bold text-sm">Cannot Create Clinic</p>
            <p className="text-xs mt-0.5 leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 0: Medical Specialty & Auto-Preset Engine */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E4E4E7]">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#2A5CAA]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
                1. Medical Specialty &amp; Auto-Presets
              </h2>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                placeholder="Filter specialties (e.g. Cardio, Derm, Gyne)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E4E4E7] bg-white text-xs focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>
          </div>

          <input type="hidden" name="specialty" value={specialty} />

          {/* Interactive Specialty Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {filteredSpecialties.map((item) => {
              const isSelected = specialty === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectSpecialty(item.key)}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? "bg-[#EBF2FC] border-[#2A5CAA] ring-1 ring-[#2A5CAA] shadow-xs"
                      : "bg-white border-[#E4E4E7] hover:border-[#2A5CAA]/40"
                  }`}
                >
                  <span className="text-lg leading-none mt-0.5 shrink-0">
                    {item.badgeIcon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-[#1C1C1E] truncate">
                        {item.shortLabel}
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2A5CAA] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#6B7280] line-clamp-2 mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Auto-Preset & Workflow Summary Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#F8FAFC] via-[#EFF6FF]/60 to-[#F8FAFC] border border-[#CBD5E1] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-lg">{currentSpecialtyDef.badgeIcon}</span>
                <div>
                  <h3 className="text-xs font-black text-[#1C1C1E] uppercase tracking-wider">
                    Auto-Provisioning Preset: {currentSpecialtyDef.name}
                  </h3>
                  <p className="text-[11px] text-[#4B5563]">
                    Practitioner label: <strong>{currentSpecialtyDef.practitionerTitle}</strong>
                  </p>
                </div>
              </div>

              {/* Tooth FDI Chart Visibility Pill & Override Checkbox */}
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold cursor-pointer shadow-2xs">
                <input
                  type="checkbox"
                  checked={enableToothChart}
                  onChange={(e) => setEnableToothChart(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-[#2A5CAA]"
                />
                {enableToothChart ? (
                  <span className="text-[#2A5CAA]">FDI Tooth Chart: Enabled</span>
                ) : (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <EyeOff className="w-3.5 h-3.5" />
                    FDI Tooth Chart: Hidden
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                  Preset Services
                </span>
                <span className="font-extrabold text-[#1C1C1E]">
                  {currentPresetSummary.servicesCount} services
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                  Preset Medicines
                </span>
                <span className="font-extrabold text-[#1C1C1E]">
                  {currentPresetSummary.medicinesCount} BD meds
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                  Bangla Advice
                </span>
                <span className="font-extrabold text-[#1C1C1E]">
                  {currentPresetSummary.adviceCount} guidelines
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                  Clinical Findings
                </span>
                <span className="font-extrabold text-[#1C1C1E]">
                  {currentPresetSummary.quickTextsCount} C/C, Dx &amp; Ix
                </span>
              </div>
            </div>

            <div className="text-[11px] text-[#475569] space-y-1">
              <div>
                <strong className="text-[#1E293B]">Sample Services:</strong>{" "}
                {currentPresetSummary.sampleServices.join(" • ")}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <Pill className="w-3 h-3 text-emerald-600 shrink-0" />
                <strong className="text-[#1E293B]">Sample Medicines:</strong>{" "}
                <span>{currentPresetSummary.sampleMedicines.join(", ")} &amp; more</span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1B: EMR Module Package & Feature Selection */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E4E4E7]">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[#2A5CAA]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
                2. EMR Module Package (Digital Rx Only vs Full Suite)
              </h2>
            </div>
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#EBF2FC] text-[#2A5CAA] border border-[#2A5CAA]/20">
              {activeModulePackage === "custom"
                ? "Custom Module Selection"
                : MODULE_PACKAGES.find((p) => p.key === activeModulePackage)?.name}
            </span>
          </div>

          <p className="text-xs text-[#6B7280]">
            Choose a streamlined module package for doctors who only want <strong>Patient + Digital Rx</strong>, or enable scheduling, live TV queue, and billing modules as needed. You can change modules anytime later.
          </p>

          {/* 4 Package Preset Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODULE_PACKAGES.map((pkg) => {
              const isSelected = activeModulePackage === pkg.key;
              return (
                <button
                  key={pkg.key}
                  type="button"
                  onClick={() => handleSelectModulePackage(pkg.key)}
                  className={`p-4 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? "bg-[#EBF2FC] border-[#2A5CAA] ring-1 ring-[#2A5CAA] shadow-xs"
                      : "bg-white border-[#E4E4E7] hover:border-[#2A5CAA]/40"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#1C1C1E]">
                        {pkg.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[#334155]">
                          {pkg.badge}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-[#2A5CAA]" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs font-bold text-[#2A5CAA]">{pkg.tagline}</p>
                    <p className="text-[11px] text-[#6B7280] leading-relaxed">
                      {pkg.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Core Always Included + Fine-Grained Module Checkboxes */}
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Core Always Included:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CORE_ALWAYS_ON_MODULES.map((core) => (
                  <span
                    key={core.key}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200"
                  >
                    ✓ {core.label}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] block mb-2">
                Optional Add-On Modules (Customize Anytime):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MODULE_DEFINITIONS.map((mod) => {
                  const isLockedOff =
                    mod.requires?.some((req) => !enabledModules[req]) ?? false;
                  const isChecked = enabledModules[mod.key] && !isLockedOff;
                  return (
                    <label
                      key={mod.key}
                      className={`p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-start gap-2.5 ${
                        isLockedOff
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer hover:border-[#2A5CAA]/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={isLockedOff}
                        onChange={() =>
                          !isLockedOff && handleToggleIndividualModule(mod.key)
                        }
                        className="w-4 h-4 rounded text-[#2A5CAA] mt-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#1C1C1E] block">
                          {mod.label}
                        </span>
                        <span className="text-[11px] text-[#6B7280] block leading-snug">
                          {isLockedOff
                            ? "Requires Appointment Scheduling"
                            : mod.description}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Clinic Profile */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E4E4E7]">
            <Building2 className="w-4 h-4 text-[#2A5CAA]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
              3. Chamber Details
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Clinic / Chamber Business Name *
              </label>
              <input
                type="text"
                name="name"
                required
                value={name}
                onChange={handleNameChange}
                placeholder={`e.g. ${currentSpecialtyDef.clinicExampleName}`}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
              <p className="text-[11px] text-[#6B7280] mt-1">
                The public branding name of the chamber. Displays on the public booking portal, TV queue display, receipts, and prescription headers.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Public URL Slug *
              </label>
              <div className="flex items-center rounded-lg border border-[#E4E4E7] bg-white overflow-hidden">
                <span className="pl-3 text-xs text-[#6B7280] select-none font-mono">
                  /book/
                </span>
                <input
                  type="text"
                  name="slug"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  placeholder={currentSpecialtyDef.clinicExampleSlug}
                  className="w-full px-2 py-2.5 text-sm font-mono focus:outline-none"
                />
              </div>
              <span className="text-[11px] text-[#6B7280] mt-0.5 block">
                Lowercase letters, numbers, and dashes only
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Short Code (2–6 chars) *
              </label>
              <input
                type="text"
                name="shortCode"
                required
                maxLength={6}
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                placeholder="CMC"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm font-mono uppercase focus:outline-none focus:border-[#2A5CAA]"
              />
              <span className="text-[11px] text-[#6B7280] mt-0.5 block">
                Used in codes: INV-{shortCode || "XXX"}-000001
              </span>
            </div>

            {/* Live Public URL Preview */}
            <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E293B]">
                <Globe className="w-3.5 h-3.5 text-[#2A5CAA]" />
                <span>Live Public URL Preview for this Chamber:</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0] shadow-2xs">
                  <div className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider mb-0.5">
                    Patient Online Booking URL
                  </div>
                  <div className="font-mono text-[11px] text-[#2A5CAA] truncate">
                    /book/{slug || currentSpecialtyDef.clinicExampleSlug}
                  </div>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-[#E2E8F0] shadow-2xs">
                  <div className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider mb-0.5">
                    Waiting Room TV Queue Display URL
                  </div>
                  <div className="font-mono text-[11px] text-[#2A5CAA] truncate">
                    /display/{slug || currentSpecialtyDef.clinicExampleSlug}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Phone Number
              </label>
              <input
                type="text"
                name="phone"
                defaultValue={prefillPhone}
                key={`phone-${prefillPhone}`}
                placeholder="01712-345678"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Clinic Email (Reply-To)
              </label>
              <input
                type="email"
                name="email"
                defaultValue={prefillEmail}
                key={`email-${prefillEmail}`}
                placeholder="info@chamber.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Chamber Address
              </label>
              <input
                type="text"
                name="address"
                defaultValue={prefillAddress}
                key={`addr-${prefillAddress}`}
                placeholder="House 12, Road 4, Dhanmondi, Dhaka"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Clinic Admin */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E4E4E7]">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#2A5CAA]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
                4. Clinic Administrator (Primary Account)
              </h2>
            </div>
            <span className="text-[10px] font-semibold text-[#007AFF] bg-[#007AFF]/10 px-2 py-0.5 rounded-full">
              Must change password on first login
            </span>
          </div>
          <p className="text-xs text-[#6B7280]">
            Creates the primary Clinic Administrator account. Upon first sign-in, this admin will be prompted to set a private password and can invite additional doctors or receptionists.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Admin Full Name *
              </label>
              <input
                type="text"
                name="adminName"
                required
                defaultValue={prefillAdminName}
                key={`aname-${prefillAdminName}`}
                placeholder="Dr. Tanvir Ahmed"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Admin Login Email *
              </label>
              <input
                type="email"
                name="adminEmail"
                required
                defaultValue={prefillEmail}
                key={`aemail-${prefillEmail}`}
                placeholder="doctor@chamber.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Initial Temporary Password
              </label>
              <input
                type="text"
                name="adminPassword"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                minLength={10}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm font-mono focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="adminIsDoctor"
                  checked={isDoctor}
                  onChange={(e) => setIsDoctor(e.target.checked)}
                  className="w-4 h-4 rounded text-[#2A5CAA] focus:ring-0"
                />
                <span className="text-sm font-semibold text-[#1C1C1E]">
                  This administrator is also a practising {currentSpecialtyDef.practitionerTitle.toLowerCase()} (is_doctor = true)
                </span>
              </label>
            </div>

            {isDoctor && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                    Doctor Title
                  </label>
                  <input
                    type="text"
                    name="adminDoctorTitle"
                    defaultValue="Dr."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                    BMDC Registration Number
                  </label>
                  <input
                    type="text"
                    name="adminDoctorRegNo"
                    placeholder="BMDC-A-12345"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                    Specialty Designation
                  </label>
                  <input
                    type="text"
                    name="adminDoctorSpecialty"
                    value={doctorSpecialty}
                    onChange={(e) => {
                      setHasEditedDoctorFields(true);
                      setDoctorSpecialty(e.target.value);
                    }}
                    placeholder={currentSpecialtyDef.practitionerTitle}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                    Degrees &amp; Qualifications (Multiple Lines)
                  </label>
                  <DoctorDegreesInput
                    name="adminDoctorDegrees"
                    value={doctorDegrees}
                    onChange={(nextVal) => {
                      setHasEditedDoctorFields(true);
                      setDoctorDegrees(nextVal);
                    }}
                    firstLinePlaceholder={currentSpecialtyDef.defaultDegrees}
                    inputClassName="px-3.5 py-2 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Section 4: Subscription Plan */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E4E4E7]">
            <CreditCard className="w-4 h-4 text-[#2A5CAA]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
              5. Subscription Plan
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Plan Name
              </label>
              <input
                type="text"
                name="planName"
                value={planName}
                onChange={(e) => {
                  setHasEditedPlanFields(true);
                  setPlanName(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Price (BDT)
              </label>
              <input
                type="number"
                name="priceBdt"
                value={priceBdt}
                onChange={(e) => {
                  setHasEditedPlanFields(true);
                  setPriceBdt(Number(e.target.value) || 0);
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Billing Cycle
              </label>
              <select
                name="billingCycle"
                defaultValue="monthly"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2A5CAA] mb-1">
                SMS Credit Limit (Counter)
              </label>
              <input
                type="number"
                name="smsQuotaLimit"
                min={0}
                value={smsQuotaLimit}
                onChange={(e) =>
                  setSmsQuotaLimit(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#2A5CAA]/40 bg-white text-sm font-mono font-bold focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-bold text-[#6B7280] mr-1">
              Quick SMS Quota:
            </span>
            {[0, 50, 100, 250, 500, 1000].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setSmsQuotaLimit(q)}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold border transition cursor-pointer ${
                  smsQuotaLimit === q
                    ? "bg-[#2A5CAA] text-white border-[#2A5CAA]"
                    : "bg-white text-[#334155] border-[#E2E8F0] hover:border-[#2A5CAA]"
                }`}
              >
                {q} SMS
              </button>
            ))}
          </div>
        </div>

        {/* Submission Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-6 rounded-xl bg-[#2A5CAA] hover:bg-[#224b8c] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#2A5CAA]/25 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  Provisioning {currentSpecialtyDef.shortLabel} Chamber &amp; Presets...
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  Create {currentSpecialtyDef.shortLabel} Chamber &amp; Load Specialty Presets
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
