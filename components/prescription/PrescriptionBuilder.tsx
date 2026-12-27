"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ToothSelector } from "./ToothSelector";
import { ClinicalAutocompleteInput } from "./ClinicalAutocompleteInput";
import { PatientProfileModal } from "./PatientProfileModal";
import { UploadReportModal } from "./UploadReportModal";
import { BarcodeSvg } from "@/components/barcode/BarcodeSvg";
import { checkMedicineAllergy, type AllergyCheckResult } from "@/lib/clinical-flags";
import { getSpecialtyDefinition } from "@/lib/specialties";
import { getSpecialtyPresetBundle } from "@/lib/specialty-presets";
import { parseDoctorDegreesLines } from "@/lib/doctor-degrees";
import { getDhakaTodayStr, addDhakaDays, addDhakaMonths, formatDhakaDate } from "@/lib/utils";
import {
  savePrescriptionAction,
  getPatientClinicalHistoryAction,
  quickCreateMedicineOnRxAction,
} from "@/app/(tenant)/app/prescriptions/actions";
import { sendPrescriptionSmsAction } from "@/app/(tenant)/app/sms-actions";
import {
  COMMON_MEDICINE_STRENGTHS,
  MEDICINE_FORM_OPTIONS,
  extractStrengthFromSnapshot,
  formatMedicineLineSnapshot,
  normalizeMedicineStrength,
  parseMedicineSearchWithStrength,
  type MedicineFormOption,
} from "@/lib/prescription-format";
import type { TenantModulesMap } from "@/lib/modules";
import { deletePatientAttachmentAction } from "@/app/(tenant)/app/patients/actions";
import {
  AlertCircle,
  AlertTriangle,
  Armchair,
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquare,
  Phone,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

export interface PatientAttachmentItem {
  id: string;
  title?: string | null;
  kind: string;
  reportCode?: string | null;
  s3Key: string;
  contentType?: string | null;
  sizeBytes?: number | null;
  uploadedAt: string;
  uploadedByName?: string | null;
  url: string;
}

export interface SelectedMedicineItem {
  id: string;
  medicineId: string;
  brandName: string | null;
  genericName: string;
  strength: string | null;
  form: string;
  drugClass: string | null;
  dosagePatternId?: string;
  dosageTextBn?: string;
  mealTimingId?: string;
  mealTimingTextBn?: string;
  durationOptionId?: string;
  durationTextBn?: string;
  customInstruction?: string;
  allergyNotice?: AllergyCheckResult;
}

export interface PreviousPrescriptionData {
  id: string;
  rxCode: string;
  chiefComplaint?: string | null;
  examination?: string | null;
  diagnosis?: string | null;
  investigations?: string | null;
  toothCodes?: string[];
  nextVisitDate?: string | null;
  notes?: string | null;
  sessionNotes?: string | null;
  sessionFeeBdt?: number | null;
  createdAt: string;
  doctorName?: string | null;
  items: SelectedMedicineItem[];
  advice: string[];
}

interface PrescriptionBuilderProps {
  patient: {
    id: string;
    name: string;
    cardNumber: string;
    gender: string;
    approxAge: number | null;
    allergyFlags: string[];
    medicalConditions: string[];
    bloodGroup?: string | null;
    phone?: string | null;
  };
  appointmentId?: string;
  previousPrescription?: PreviousPrescriptionData | null;
  initialReports?: PatientAttachmentItem[];
  catalogMedicines: {
    id: string;
    brandName: string | null;
    genericName: string;
    strength: string | null;
    form: string;
    drugClass: string | null;
  }[];
  dosagePatterns: {
    id: string;
    labelBn: string;
    code: string;
    formGroup: string;
  }[];
  mealTimings: {
    id: string;
    labelBn: string;
    code: string;
  }[];
  durationOptions: {
    id: string;
    labelBn: string;
    daysCount: number | null;
  }[];
  adviceTemplates: {
    id: string;
    groupName: string;
    textBn: string;
  }[];
  quickTexts: {
    id: string;
    kind: string;
    text: string;
  }[];
  clinic?: {
    name: string;
    address?: string | null;
    phone?: string | null;
    logoKey?: string | null;
    logoUrl?: string | null;
    rxPrintLetterhead?: boolean;
    specialty?: string | null;
    enableToothChart?: boolean;
    enableChairManagement?: boolean;
  };
  doctor?: {
    name: string;
    doctorTitle?: string | null;
    doctorDegrees?: string | null;
    doctorSpecialty?: string | null;
    doctorRegNo?: string | null;
  };
  enabledModules?: TenantModulesMap;
}

export function PrescriptionBuilder({
  patient,
  appointmentId,
  previousPrescription,
  initialReports = [],
  catalogMedicines,
  dosagePatterns,
  mealTimings,
  durationOptions,
  adviceTemplates,
  quickTexts,
  clinic = {
    name: "Oris Medical Chamber",
    address: "House 24, Road 7, Dhanmondi, Dhaka 1205",
    phone: "01700000000",
    rxPrintLetterhead: true,
  },
  doctor = {
    name: "Karim Ahmed",
    doctorTitle: "Dr.",
    doctorDegrees: "MBBS, FCPS",
    doctorSpecialty: "Consultant Physician",
    doctorRegNo: "BMDC-0025",
  },
  enabledModules,
}: PrescriptionBuilderProps) {
  const router = useRouter();
  const specialtyDef = getSpecialtyDefinition(clinic.specialty);
  const showToothChart =
    clinic.enableToothChart !== undefined
      ? clinic.enableToothChart
      : specialtyDef.defaultEnableToothChart;

  const showBilling = !enabledModules || enabledModules.billing;
  const showQueue = !enabledModules || enabledModules.queue;
  const showReports = !enabledModules || enabledModules.reports;

  // Clinical reports & attachments
  const [reports, setReports] = useState<PatientAttachmentItem[]>(initialReports);
  const [isReportsDrawerOpen, setIsReportsDrawerOpen] = useState(false);

  // Follow-up rewrite mode state
  const [isRewriting, setIsRewriting] = useState<boolean>(Boolean(previousPrescription));
  const [rewritePrescriptionId, setRewritePrescriptionId] = useState<string | null>(
    previousPrescription ? previousPrescription.id : null
  );

  // Clinical Notes State (prefilled from previous Rx by default if follow-up)
  const [chiefComplaint, setChiefComplaint] = useState(previousPrescription?.chiefComplaint || "");
  const [examination, setExamination] = useState(previousPrescription?.examination || "");
  const [diagnosis, setDiagnosis] = useState(previousPrescription?.diagnosis || "");
  const [investigations, setInvestigations] = useState(previousPrescription?.investigations || "");
  const [toothCodes, setToothCodes] = useState<string[]>(previousPrescription?.toothCodes || []);
  const [nextVisitDate, setNextVisitDate] = useState<string>(previousPrescription?.nextVisitDate || "");
  const [notes, setNotes] = useState(previousPrescription?.notes || "");
  const [sessionNotes, setSessionNotes] = useState(previousPrescription?.sessionNotes || "");
  const [sessionFeeBdt, setSessionFeeBdt] = useState<number | string>(
    previousPrescription?.sessionFeeBdt !== null && previousPrescription?.sessionFeeBdt !== undefined
      ? previousPrescription.sessionFeeBdt
      : ""
  );

  // Patient Clinical History State
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [patientHistory, setPatientHistory] = useState<{
    prescriptions: any[];
    appointmentSessionLogs: any[];
  } | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Tooth selector modal
  const [isToothModalOpen, setIsToothModalOpen] = useState(false);

  // Prescribed items & advice state (prefilled from previous Rx if follow-up)
  const [selectedItems, setSelectedItems] = useState<SelectedMedicineItem[]>(
    previousPrescription?.items || []
  );
  const [selectedAdvice, setSelectedAdvice] = useState<string[]>(
    previousPrescription?.advice || []
  );
  const [customAdviceInput, setCustomAdviceInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function handleStartNewPrescription() {
    setIsRewriting(false);
    setRewritePrescriptionId(null);
    setChiefComplaint("");
    setExamination("");
    setDiagnosis("");
    setInvestigations("");
    setToothCodes([]);
    setNextVisitDate("");
    setNotes("");
    setSessionNotes("");
    setSessionFeeBdt("");
    setSelectedItems([]);
    setSelectedAdvice([]);
    toast.info("Switched to Blank New Prescription. You can revert back to the previous Rx anytime.");
  }

  function handleRevertToRewrite() {
    if (!previousPrescription) return;
    setIsRewriting(true);
    setRewritePrescriptionId(previousPrescription.id);
    setChiefComplaint(previousPrescription.chiefComplaint || "");
    setExamination(previousPrescription.examination || "");
    setDiagnosis(previousPrescription.diagnosis || "");
    setInvestigations(previousPrescription.investigations || "");
    setToothCodes(previousPrescription.toothCodes || []);
    setNextVisitDate(previousPrescription.nextVisitDate || "");
    setNotes(previousPrescription.notes || "");
    setSessionNotes(previousPrescription.sessionNotes || "");
    setSessionFeeBdt(
      previousPrescription.sessionFeeBdt !== null && previousPrescription.sessionFeeBdt !== undefined
        ? previousPrescription.sessionFeeBdt
        : ""
    );
    setSelectedItems(previousPrescription.items || []);
    setSelectedAdvice(previousPrescription.advice || []);
    toast.success(`Restored previous prescription (${previousPrescription.rxCode}) for rewriting.`);
  }

  // Medicine catalog & search (supports inline quick-add with strength / mg)
  const [medicinesList, setMedicinesList] = useState(catalogMedicines);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<typeof catalogMedicines>([]);
  const [typedSearchStrength, setTypedSearchStrength] = useState<string | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeStrengthItemId, setActiveStrengthItemId] = useState<string | null>(null);

  // Quick-add custom medicine + strength (mg) right from Rx canvas
  const [isQuickAddMedOpen, setIsQuickAddMedOpen] = useState(false);
  const [quickMedBrand, setQuickMedBrand] = useState("");
  const [quickMedGeneric, setQuickMedGeneric] = useState("");
  const [quickMedStrength, setQuickMedStrength] = useState("");
  const [quickMedForm, setQuickMedForm] = useState<MedicineFormOption>("tablet");
  const [isCreatingQuickMed, setIsCreatingQuickMed] = useState(false);

  // Modals state
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Post-save modal state (PrescriptionViewModal)
  const [savedPrescription, setSavedPrescription] = useState<{
    id: string;
    rxCode: string;
    smsSent?: boolean;
    smsOutOfBalance?: boolean;
    smsMessage?: string;
  } | null>(null);
  const [isResendingRxSms, setIsResendingRxSms] = useState(false);

  const handleSendSavedRxSms = async () => {
    if (!savedPrescription) return;
    setIsResendingRxSms(true);
    try {
      const res = await sendPrescriptionSmsAction(savedPrescription.id);
      if (res.sent) {
        toast.success(
          `Prescription SMS sent to patient! (${res.remaining ?? 0} SMS left)`
        );
        setSavedPrescription((prev) =>
          prev
            ? {
                ...prev,
                smsSent: true,
                smsOutOfBalance: false,
                smsMessage: `SMS delivered (${res.remaining ?? 0} SMS credits left)`,
              }
            : prev
        );
      } else if (res.outOfBalance) {
        toast.error(
          res.error || "Out of SMS balance! Please contact platform admin to recharge."
        );
        setSavedPrescription((prev) =>
          prev
            ? {
                ...prev,
                smsSent: false,
                smsOutOfBalance: true,
                smsMessage: res.error || "Out of SMS balance",
              }
            : prev
        );
      } else {
        toast.warning(res.error || "Could not send prescription SMS.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to send prescription SMS.");
    } finally {
      setIsResendingRxSms(false);
    }
  };

  // Allergy block modal state
  const [blockingItem, setBlockingItem] = useState<{
    medicine: (typeof catalogMedicines)[0];
    allergy: AllergyCheckResult;
    strengthOverride?: string | null;
  } | null>(null);

  const handleSearchMedicine = (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      setTypedSearchStrength(null);
      return;
    }
    const { nameQuery, parsedStrength } = parseMedicineSearchWithStrength(query);
    setTypedSearchStrength(parsedStrength);

    const qFull = query.trim().toLowerCase();
    const qName = nameQuery.toLowerCase();

    const matches = medicinesList
      .filter((m) => {
        const brand = (m.brandName || "").toLowerCase();
        const generic = m.genericName.toLowerCase();
        const combined = `${brand} ${generic} ${(m.strength || "").toLowerCase()} ${m.form.toLowerCase()}`;
        return (
          brand.includes(qFull) ||
          generic.includes(qFull) ||
          combined.includes(qFull) ||
          (qName.length >= 2 && (brand.includes(qName) || generic.includes(qName)))
        );
      })
      .slice(0, 8);
    setSearchResults(matches);
  };

  const openQuickAddMedicinePanel = (prefillFromSearch = true) => {
    if (prefillFromSearch && searchQuery.trim()) {
      const { nameQuery, parsedStrength } =
        parseMedicineSearchWithStrength(searchQuery);
      setQuickMedBrand(nameQuery);
      if (parsedStrength) {
        setQuickMedStrength(parsedStrength);
      }
    }
    setIsSearchFocused(false);
    setIsQuickAddMedOpen(true);
  };

  const addMedicine = (
    medicine: (typeof catalogMedicines)[0],
    overrideConfirmed = false,
    strengthOverride?: string | null
  ) => {
    // Check allergy
    if (!overrideConfirmed && medicine.drugClass) {
      const allergyCheck = checkMedicineAllergy(medicine, patient.allergyFlags);
      if (allergyCheck.level === "block") {
        setBlockingItem({
          medicine,
          allergy: allergyCheck,
          strengthOverride,
        });
        return;
      }
    }

    const defaultDosage = dosagePatterns[0]?.labelBn || "১+০+১";
    const defaultMeal = mealTimings[0]?.labelBn || "খাবার পরে";
    const defaultDuration = durationOptions[0]?.labelBn || "৫ দিন";
    const resolvedStrength =
      strengthOverride !== undefined && strengthOverride !== null
        ? normalizeMedicineStrength(strengthOverride)
        : medicine.strength || "";

    const newItemId = Math.random().toString(36).substring(7);
    const newItem: SelectedMedicineItem = {
      id: newItemId,
      medicineId: medicine.id,
      brandName: medicine.brandName,
      genericName: medicine.genericName,
      strength: resolvedStrength || null,
      form: medicine.form,
      drugClass: medicine.drugClass,
      dosageTextBn: defaultDosage,
      mealTimingTextBn: defaultMeal,
      durationTextBn: defaultDuration,
      customInstruction: "",
      allergyNotice: checkMedicineAllergy(medicine, patient.allergyFlags),
    };

    setSelectedItems((prev) => [...prev, newItem]);
    if (!resolvedStrength) {
      setActiveStrengthItemId(newItemId);
    }
    setSearchQuery("");
    setSearchResults([]);
    setTypedSearchStrength(null);
    setIsSearchFocused(false);
  };

  const handleQuickCreateAndAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = quickMedBrand.trim();
    const cleanGen = quickMedGeneric.trim();
    if (!cleanName && !cleanGen) {
      toast.error("Please enter the medicine name.");
      return;
    }

    setIsCreatingQuickMed(true);
    try {
      const normalizedMg = normalizeMedicineStrength(quickMedStrength);
      const created = await quickCreateMedicineOnRxAction({
        brandName: cleanName || undefined,
        genericName: cleanGen || cleanName,
        strength: normalizedMg || undefined,
        form: quickMedForm,
      });

      setMedicinesList((prev) => [created, ...prev]);
      addMedicine(created, false, normalizedMg || created.strength);

      setQuickMedBrand("");
      setQuickMedGeneric("");
      setQuickMedStrength("");
      setQuickMedForm("tablet");
      setIsQuickAddMedOpen(false);

      toast.success(
        `Added ${created.brandName || created.genericName}${
          created.strength ? ` (${created.strength})` : ""
        } to Rx & chamber catalog!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to add new medicine.");
    } finally {
      setIsCreatingQuickMed(false);
    }
  };

  const updateItem = (id: string, updates: Partial<SelectedMedicineItem>) => {
    setSelectedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const removeItem = (id: string) => {
    setSelectedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleAdviceLine = (line: string) => {
    if (selectedAdvice.includes(line)) {
      setSelectedAdvice((prev) => prev.filter((a) => a !== line));
    } else {
      setSelectedAdvice((prev) => [...prev, line]);
    }
  };

  const toggleAdviceGroup = (groupName: string) => {
    const groupLines = adviceTemplates
      .filter((a) => a.groupName === groupName)
      .map((a) => a.textBn);

    const allPresent = groupLines.every((l) => selectedAdvice.includes(l));
    if (allPresent) {
      setSelectedAdvice((prev) => prev.filter((l) => !groupLines.includes(l)));
    } else {
      const missing = groupLines.filter((l) => !selectedAdvice.includes(l));
      setSelectedAdvice((prev) => [...prev, ...missing]);
    }
  };

  const handleAddCustomAdvice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAdviceInput.trim()) return;
    if (!selectedAdvice.includes(customAdviceInput.trim())) {
      setSelectedAdvice((prev) => [...prev, customAdviceInput.trim()]);
    }
    setCustomAdviceInput("");
  };

  const loadPatientHistory = async () => {
    if (patientHistory !== null) {
      setIsHistoryDrawerOpen((prev) => !prev);
      return;
    }
    setIsLoadingHistory(true);
    setIsHistoryDrawerOpen(true);
    try {
      const hist = await getPatientClinicalHistoryAction(patient.id);
      setPatientHistory(hist);
    } catch (err) {
      console.error(err);
      toast.error("Could not load clinical history");
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const copyMedicinesFromPastRx = (rx: any) => {
    if (!rx.items || rx.items.length === 0) {
      toast.info("No medicines recorded in this previous prescription");
      return;
    }
    const newItems: SelectedMedicineItem[] = rx.items
      .filter((it: any) => Boolean(it.medicineId))
      .map((it: any) => ({
        id: Math.random().toString(36).substring(7),
        medicineId: it.medicineId,
        brandName: it.brandName || null,
        genericName: it.genericName || it.medicineLineSnapshot || "Medicine",
        strength: extractStrengthFromSnapshot(it.medicineLineSnapshot, {
          form: it.form,
          brandName: it.brandName,
          genericName: it.genericName || "",
          fallbackStrength: it.strength,
        }),
        form: it.form || "tablet",
        drugClass: it.drugClass || null,
        dosageTextBn: it.dosageTextBn || "১+০+১",
        mealTimingTextBn: it.mealTimingTextBn || "খাবার পরে",
        durationTextBn: it.durationTextBn || "৫ দিন",
        customInstruction: it.customInstruction || "",
      }));

    if (newItems.length === 0) {
      toast.info("Medicines from this legacy prescription are no longer in the catalog.");
      return;
    }

    setSelectedItems((prev) => [...prev, ...newItems]);
    toast.success(`Copied ${newItems.length} medicines from ${rx.rxCode}`);
  };

  const handleSave = async () => {
    if (selectedItems.length === 0 && !chiefComplaint && !diagnosis && !sessionNotes.trim()) {
      toast.error("Please add at least one medication, chief complaint, diagnosis, or session procedure log");
      return;
    }

    setIsSaving(true);
    try {
      const formattedItems = selectedItems.map((item, idx) => ({
        medicineId: item.medicineId,
        medicineLineSnapshot: formatMedicineLineSnapshot(item),
        dosagePatternId: item.dosagePatternId || null,
        dosageTextBn: item.dosageTextBn || null,
        mealTimingId: item.mealTimingId || null,
        mealTimingTextBn: item.mealTimingTextBn || null,
        durationOptionId: item.durationOptionId || null,
        durationTextBn: item.durationTextBn || null,
        customInstruction: item.customInstruction || null,
        sortOrder: idx + 1,
      }));

      const formattedAdvice = selectedAdvice.map((text, idx) => ({
        textBn: text,
        sortOrder: idx + 1,
      }));

      const cleanFee =
        sessionFeeBdt !== "" && !isNaN(Number(sessionFeeBdt))
          ? Number(sessionFeeBdt)
          : undefined;

      const res = await savePrescriptionAction({
        patientId: patient.id,
        rewritePrescriptionId: isRewriting ? rewritePrescriptionId : undefined,
        appointmentId,
        chiefComplaint,
        examination,
        diagnosis,
        investigations,
        toothCodes: showToothChart ? toothCodes : [],
        nextVisitDate: nextVisitDate || null,
        notes,
        sessionNotes: sessionNotes?.trim() || undefined,
        sessionFeeBdt: cleanFee,
        allergyOverride: selectedItems.some((i) => i.allergyNotice?.level === "block"),
        items: formattedItems,
        adviceLines: formattedAdvice,
      });

      toast.success(
        isRewriting
          ? `Prescription ${res.rxCode} updated successfully!`
          : `Prescription ${res.rxCode} saved successfully!`
      );
      if (res.smsResult?.outOfBalance) {
        toast.warning(
          res.smsResult.error ||
            "Out of SMS balance: Digital Rx SMS could not be sent to patient."
        );
      } else if (res.smsResult?.sent) {
        toast.info(
          `Digital Rx SMS sent to patient (${res.smsResult.remaining} SMS left)`
        );
      }
      setSavedPrescription({
        id: res.prescriptionId,
        rxCode: res.rxCode,
        smsSent: Boolean(res.smsResult?.sent),
        smsOutOfBalance: Boolean(res.smsResult?.outOfBalance),
        smsMessage: res.smsResult?.sent
          ? `Short Rx link sent via SMS (${res.smsResult.remaining ?? 0} credits left)`
          : res.smsResult?.outOfBalance
          ? res.smsResult.error
          : undefined,
      });
    } catch (e: any) {
      toast.error(e?.message || "Failed to save prescription");
    } finally {
      setIsSaving(false);
    }
  };

  const adviceGroups = Array.from(new Set(adviceTemplates.map((a) => a.groupName)));

  // Filtered template suggestions
  const ccSuggestions = quickTexts.filter((q) => q.kind === "chief_complaint");
  const oeSuggestions = quickTexts.filter((q) => q.kind === "examination");
  const dxSuggestions = quickTexts.filter((q) => q.kind === "diagnosis");
  const ixSuggestions = quickTexts.filter((q) => q.kind === "investigation");

  const defaultProcedureSuggestions = getSpecialtyPresetBundle(
    specialtyDef.key
  ).procedureLogSuggestions.map((text, idx) => ({
    id: `proc-${specialtyDef.key}-${idx + 1}`,
    text,
  }));

  const procSuggestions = [
    ...defaultProcedureSuggestions,
    ...quickTexts
      .filter((q) => q.kind === "history" || q.kind === "procedure")
      .map((q) => ({ id: q.id, text: q.text })),
  ];

  return (
    <div className="bg-[#EAEAEA] min-h-screen py-6 px-3 sm:px-6 font-sans">
      {/* ------------------------------------------------------------- */}
      {/* TOP FLOATING / STICKY ACTION BAR (OUTSIDE THE WHITE PAGE)     */}
      {/* ------------------------------------------------------------- */}
      <header className="sticky top-3 z-30 max-w-4xl mx-auto mb-6">
        <div className="bg-[#1C1C1E] text-white p-3 rounded-2xl shadow-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3">
          {/* Left Actions */}
          <div className="flex items-center gap-2">
            <Link
              href="/app/prescriptions"
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Go Back</span>
            </Link>

            {appointmentId && showQueue && (
              <Link
                href="/app/queue"
                className="px-3 py-1.5 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-xs font-bold flex items-center gap-1.5 transition text-white shadow-xs"
              >
                <Armchair className="w-3.5 h-3.5" />
                <span>Return to Queue</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition text-white cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Patient Profile</span>
            </button>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Upload / Reports button (when reports module enabled) */}
            {showReports && (
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition text-white cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-blue-300" />
                <span>Upload Scans / Reports</span>
                {reports.length > 0 && (
                  <span className="px-1.5 py-0.2 bg-[#2A5CAA] text-white rounded-full text-[10px] font-bold">
                    {reports.length}
                  </span>
                )}
              </button>
            )}

            {/* Treatment History & Past Prescriptions Toggle */}
            <button
              type="button"
              onClick={loadPatientHistory}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isHistoryDrawerOpen
                  ? "bg-emerald-500 text-black font-extrabold shadow-sm"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-emerald-300" />
              <span>Past Rx &amp; History</span>
            </button>

            {/* View Reports Drawer Toggle if reports exist */}
            {showReports && reports.length > 0 && (
              <button
                type="button"
                onClick={() => setIsReportsDrawerOpen(!isReportsDrawerOpen)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  isReportsDrawerOpen
                    ? "bg-amber-500 text-black font-extrabold"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isReportsDrawerOpen ? "Hide Scans" : "View Scans"}</span>
              </button>
            )}

            {/* Allergy Banner Pill */}
            {patient.allergyFlags.length > 0 && (
              <div className="px-3 py-1.5 rounded-xl bg-[#FF453A]/20 border border-[#FF453A]/40 text-[#FF453A] text-xs font-bold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Allergy:</span>
                <span className="font-extrabold">{patient.allergyFlags.join(", ")}</span>
              </div>
            )}

            {/* Prominent Save & Print Prescription Button */}
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#30D158] hover:bg-[#28B84D] text-black font-black text-xs flex items-center gap-2 shadow-lg shadow-[#30D158]/20 transition disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>{isRewriting ? "Updating..." : "Issuing..."}</span>
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4 text-black" />
                  <span>
                    {isRewriting
                      ? `Update & Save Rx (${previousPrescription?.rxCode})`
                      : "Save & Print Document"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Reports / Scans Drawer (Collapsible) */}
      <AnimatePresence>
        {isReportsDrawerOpen && reports.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="max-w-4xl mx-auto mb-6 bg-white p-4 rounded-2xl border border-gray-300 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#2A5CAA]" />
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                  Patient Scans &amp; Radiographs ({reports.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="text-xs text-[#2A5CAA] hover:underline font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload New Scan</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="group relative border border-gray-200 rounded-xl p-2 bg-gray-50 hover:bg-white transition"
                >
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block aspect-video bg-black rounded-lg overflow-hidden relative flex items-center justify-center text-white"
                  >
                    {r.contentType?.startsWith("image/") ? (
                      <img
                        src={r.url}
                        alt={r.title || "Scan"}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                    ) : (
                      <FileText className="w-8 h-8 text-gray-400" />
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono text-white">
                      {r.kind.toUpperCase()}
                    </span>
                  </a>
                  <p className="text-[11px] font-bold text-gray-800 mt-1.5 truncate">
                    {r.title || r.reportCode || "Clinical Scan"}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Treatment History & Past Prescriptions Drawer (Collapsible) */}
      <AnimatePresence>
        {isHistoryDrawerOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="max-w-4xl mx-auto mb-6 bg-white p-4 sm:p-5 rounded-2xl border border-emerald-300 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-700" />
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                  Patient Clinical History &amp; Past Prescriptions
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsHistoryDrawerOpen(false)}
                className="text-xs text-gray-500 hover:text-black font-bold p-1 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLoadingHistory ? (
              <div className="py-8 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Loading clinical treatment history...</span>
              </div>
            ) : !patientHistory ||
              (patientHistory.prescriptions.length === 0 &&
                patientHistory.appointmentSessionLogs.length === 0) ? (
              <div className="py-6 text-center text-xs text-gray-500 italic">
                No past prescriptions or session notes recorded for this patient yet.
              </div>
            ) : (
              <div className="space-y-4 pt-3 max-h-96 overflow-y-auto pr-1">
                {patientHistory.prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="border border-gray-200 rounded-xl p-3.5 bg-gray-50/60 hover:bg-white transition space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-[#2A5CAA] bg-[#EBF2FC] px-2 py-0.5 rounded-md text-[11px]">
                          {rx.rxCode}
                        </span>
                        <span className="text-gray-600 font-medium text-[11px]">
                          {formatDhakaDate(new Date(rx.createdAt), "d MMM yyyy, h:mm a")}
                        </span>
                        {rx.doctorName && (
                          <span className="text-gray-500 text-[11px]">
                            • Dr. {rx.doctorName}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {rx.items && rx.items.length > 0 && (
                          <button
                            type="button"
                            onClick={() => copyMedicinesFromPastRx(rx)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] flex items-center gap-1 transition shadow-2xs cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Copy Medicines ({rx.items.length})</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Clinical Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      {rx.diagnosis && (
                        <div>
                          <span className="font-bold text-gray-700">Diagnosis: </span>
                          <span className="text-gray-900 font-medium">{rx.diagnosis}</span>
                          {!diagnosis && (
                            <button
                              type="button"
                              onClick={() => setDiagnosis(rx.diagnosis)}
                              className="ml-1 text-[10px] text-[#2A5CAA] hover:underline font-bold cursor-pointer"
                            >
                              (Use)
                            </button>
                          )}
                        </div>
                      )}
                      {rx.toothCodes && rx.toothCodes.length > 0 && (
                        <div>
                          <span className="font-bold text-gray-700">Teeth: </span>
                          <span className="font-mono font-bold text-gray-900">
                            {rx.toothCodes.join(", ")}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Procedure Log / Session Notes */}
                    {rx.sessionNotes && (
                      <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/60 text-[11px]">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold text-amber-900 uppercase text-[10px]">
                            Previous Procedure Log / Sitting Work
                          </span>
                          {!sessionNotes && (
                            <button
                              type="button"
                              onClick={() => setSessionNotes(rx.sessionNotes)}
                              className="text-[10px] text-amber-800 hover:underline font-bold cursor-pointer"
                            >
                              (Copy into Today&apos;s Log)
                            </button>
                          )}
                        </div>
                        <p className="text-amber-950 font-medium whitespace-pre-line leading-relaxed">
                          {rx.sessionNotes}
                        </p>
                      </div>
                    )}

                    {/* Medicines Preview */}
                    {rx.items && rx.items.length > 0 && (
                      <div className="pt-1">
                        <span className="font-bold text-gray-700 text-[10px] uppercase block mb-1">
                          Prescribed Regimen:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {rx.items.map((it: any, i: number) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-white border border-gray-200 font-medium text-gray-800 text-[10px]"
                            >
                              {it.medicineLineSnapshot || "Med"} ({it.dosageTextBn || "১+০+১"}, {it.durationTextBn || "৫ দিন"})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* Additional Appointment Sitting Logs */}
                {patientHistory.appointmentSessionLogs
                  .filter((apt) => apt.doctorSessionNotes)
                  .map((apt) => (
                    <div
                      key={apt.id}
                      className="border border-amber-200 rounded-xl p-3 bg-amber-50/40 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-amber-900">
                          Visit Sitting • {formatDhakaDate(new Date(apt.startTime), "d MMM yyyy")}
                        </span>
                        {apt.doctorSessionFeeBdt && (
                          <span className="font-mono font-bold text-emerald-800">
                            Sitting Fee: ৳{apt.doctorSessionFeeBdt.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="text-amber-950 text-[11px] whitespace-pre-line">
                        {apt.doctorSessionNotes}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* FOLLOW-UP REWRITE / NEW PRESCRIPTION BANNER                   */}
      {/* ------------------------------------------------------------- */}
      {previousPrescription && (
        <div className="max-w-4xl mx-auto w-full">
          {isRewriting ? (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border-2 border-emerald-500/40 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-950">
                      Follow-up Visit • Rewriting on Previous Rx
                    </span>
                    <span className="font-mono font-bold text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-md shadow-2xs">
                      {previousPrescription.rxCode}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 font-medium mt-0.5">
                    Previous Rx issued on {formatDhakaDate(new Date(previousPrescription.createdAt), "dd MMM yyyy")}
                    {previousPrescription.nextVisitDate && ` • Next follow-up was set for: ${previousPrescription.nextVisitDate}`}
                    . You can update diagnosis, medicines, and today&apos;s charged amount, or start fresh.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartNewPrescription}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-300 font-bold text-xs flex items-center gap-1.5 transition shadow-2xs self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Add a New Prescription</span>
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-950">
                      New Blank Prescription Mode
                    </span>
                    <span className="text-[11px] font-bold bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-md">
                      Separate Rx
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 font-medium mt-0.5">
                    Writing a fresh blank prescription for {patient.name}. You can revert back to rewrite the previous Rx anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRevertToRewrite}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-2xs self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>← Revert to Rewrite Previous Rx ({previousPrescription.rxCode})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* THE WHITE PAPER PRESCRIPTION CANVAS (WYSIWYG Dental Sheet)    */}
      {/* ------------------------------------------------------------- */}
      <main className="bg-white shadow-2xl rounded-sm border border-gray-300 max-w-4xl mx-auto p-8 sm:p-12 text-black font-sans min-h-[1150px] relative transition-all flex flex-col justify-between">
        <div>
          {/* Header / Clinic Letterhead */}
          {clinic.rxPrintLetterhead !== false && (
            <div className="border-b-2 border-black pb-4 mb-5 flex flex-col sm:flex-row items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {clinic.logoUrl ? (
                  <img
                    src={clinic.logoUrl}
                    alt={clinic.name}
                    className="w-16 h-16 object-contain shrink-0 rounded-lg"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm font-black text-xl">
                    {specialtyDef.badgeIcon}
                  </div>
                )}
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-950">
                    {clinic.name}
                  </h1>
                  <p className="text-xs text-gray-700 font-medium">{clinic.address}</p>
                  <p className="text-xs text-gray-700 font-medium">
                    Phone: {clinic.phone || "—"}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <h2 className="text-base sm:text-lg font-bold text-gray-950">
                  {doctor.doctorTitle} {doctor.name}
                </h2>
                {parseDoctorDegreesLines(doctor.doctorDegrees).map((line, idx) => (
                  <p key={idx} className="text-xs text-gray-700 leading-snug">
                    {line}
                  </p>
                ))}
                <p className="text-xs text-gray-700">{doctor.doctorSpecialty}</p>
                <p className="text-xs font-mono font-bold text-gray-900 mt-0.5">
                  Reg No: {doctor.doctorRegNo}
                </p>
              </div>
            </div>
          )}

          {/* Patient Information Banner Box */}
          <div className="border border-black p-3.5 rounded-xs mb-6 flex flex-wrap items-center justify-between text-xs bg-gray-50/70 text-gray-950 gap-4">
            <div className="space-y-1">
              <div>
                <span className="font-bold text-gray-700">Patient Name:</span>{" "}
                <span className="font-bold text-gray-950 text-sm ml-1">{patient.name}</span>
              </div>
              <div>
                <span className="font-bold text-gray-700">Age/Gender:</span>{" "}
                <span className="font-medium ml-1">
                  {patient.approxAge ? `${patient.approxAge} yrs` : "—"} / {patient.gender}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div>
                <span className="font-bold text-gray-700">Card No:</span>{" "}
                <span className="font-mono font-bold ml-1 text-sm tracking-wide">
                  {patient.cardNumber}
                </span>
              </div>
              <div>
                <span className="font-bold text-gray-700">Date:</span>{" "}
                <span className="font-medium ml-1">
                  {formatDhakaDate(new Date(), "d MMM yyyy")}
                </span>
              </div>
            </div>

            <div className="text-right">
              <BarcodeSvg
                value={patient.cardNumber}
                width={1.2}
                height={28}
                fontSize={9}
                className="inline-block"
              />
              <span className="block text-[10px] font-mono text-gray-500 font-bold mt-0.5">
                RX BARCODE (PREVIEW)
              </span>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* 2-COLUMN PRESCRIPTION BODY (FINDINGS & RX MEDICINES)          */}
          {/* ------------------------------------------------------------- */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Clinical Findings (4 Cols) */}
            <div className="md:col-span-4 border-r border-gray-200 pr-5 space-y-6">
              {/* 1. CHIEF COMPLAINT */}
              <div>
                <ClinicalAutocompleteInput
                  label="CHIEF COMPLAINT"
                  value={chiefComplaint}
                  onChange={setChiefComplaint}
                  placeholder="Type or search complaints..."
                  suggestions={ccSuggestions}
                  rows={2}
                />
              </div>

              {/* 2. ON EXAMINATION */}
              <div>
                <ClinicalAutocompleteInput
                  label="ON EXAMINATION"
                  value={examination}
                  onChange={setExamination}
                  placeholder="Clinical findings..."
                  suggestions={oeSuggestions}
                  rows={2}
                />
              </div>

              {/* 3. DIAGNOSIS */}
              <div>
                <ClinicalAutocompleteInput
                  label="DIAGNOSIS"
                  value={diagnosis}
                  onChange={setDiagnosis}
                  placeholder="Provisional diagnosis..."
                  suggestions={dxSuggestions}
                  rows={2}
                />
              </div>

              {/* 4. TEETH (FDI) - Visible only when Tooth Chart is enabled (e.g. Dental Chambers) */}
              {showToothChart && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-black uppercase tracking-wider text-[#1C1C1E]">
                      TEETH (FDI)
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsToothModalOpen(true)}
                      className="text-[11px] font-bold text-[#2A5CAA] hover:text-[#1E4282] hover:bg-[#EBF2FC] px-2 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer border border-[#2A5CAA]/20"
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                      <span>{toothCodes.length > 0 ? "Edit Teeth" : "Select FDI"}</span>
                    </button>
                  </div>

                  {toothCodes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 p-2 bg-gray-50 border border-gray-200 rounded-xl">
                      {toothCodes.map((code) => (
                        <span
                          key={code}
                          className="px-2 py-0.5 rounded bg-black text-white font-mono font-bold text-xs"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div
                      onClick={() => setIsToothModalOpen(true)}
                      className="p-2.5 rounded-xl border border-dashed border-gray-300 bg-gray-50/50 text-xs text-gray-400 italic cursor-pointer hover:bg-gray-100 hover:text-gray-600 transition"
                    >
                      Click to select affected teeth on FDI chart...
                    </div>
                  )}
                </div>
              )}

              {/* 5. INVESTIGATIONS ADVISED */}
              <div>
                <ClinicalAutocompleteInput
                  label="INVESTIGATIONS ADVISED"
                  value={investigations}
                  onChange={setInvestigations}
                  placeholder={specialtyDef.investigationsPlaceholder}
                  suggestions={ixSuggestions}
                  rows={2}
                />
              </div>

              {/* 6. CLINICAL HISTORY / VITALS & PROCEDURE LOG */}
              <div>
                <ClinicalAutocompleteInput
                  label={specialtyDef.procedureLogLabel}
                  value={sessionNotes}
                  onChange={setSessionNotes}
                  placeholder={specialtyDef.procedureLogPlaceholder}
                  suggestions={procSuggestions}
                  rows={3}
                />
              </div>
            </div>

            {/* RIGHT COLUMN: ℞ Medications & Advice (8 Cols) */}
            <div className="md:col-span-8 pl-1 space-y-6">
              {/* Stylized ℞ Mark & Quick Add Medicine + mg Button */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-3xl font-serif font-black text-black select-none tracking-tight">
                  ℞
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isQuickAddMedOpen) {
                        setIsQuickAddMedOpen(false);
                      } else {
                        openQuickAddMedicinePanel(true);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#EBF2FC] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white border border-[#2A5CAA]/25 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Medicine + mg</span>
                  </button>
                  <span className="text-xs text-gray-500 font-medium">
                    {selectedItems.length} {selectedItems.length === 1 ? "medicine" : "medicines"} added
                  </span>
                </div>
              </div>

              {/* Fast Medicine Search Input (supports typing strength e.g. "Napa 500" or "Sergel 40mg") */}
              <div className="relative space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search medicine + optional mg (e.g. Napa 500, Sergel 40mg, Amoxicillin)..."
                    value={searchQuery}
                    onFocus={() => setIsSearchFocused(true)}
                    onChange={(e) => handleSearchMedicine(e.target.value)}
                    className="w-full pl-10 pr-8 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-black focus:ring-1 focus:ring-black transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSearchResults([]);
                        setTypedSearchStrength(null);
                      }}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-black cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Instant Search Results Dropdown + Quick-Create Trigger */}
                {isSearchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-white border border-gray-300 rounded-xl shadow-2xl max-h-80 overflow-y-auto divide-y divide-gray-100">
                    {searchResults.map((med) => {
                      const allergy = checkMedicineAllergy(med, patient.allergyFlags);
                      const displayStrength = typedSearchStrength || med.strength;
                      return (
                        <div
                          key={med.id}
                          onClick={() =>
                            addMedicine(med, false, typedSearchStrength)
                          }
                          className={`p-3 flex items-center justify-between hover:bg-blue-50 transition cursor-pointer ${
                            allergy.level === "block" ? "bg-red-50/60" : ""
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-gray-950">
                                {med.brandName || med.genericName}
                              </span>
                              <span className="px-1.5 py-0.2 rounded bg-gray-200 text-[10px] font-bold uppercase text-gray-700">
                                {med.form}
                              </span>
                              {displayStrength && (
                                <span
                                  className={`text-[11px] font-mono font-bold px-1.5 py-0.2 rounded ${
                                    typedSearchStrength
                                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                      : "text-gray-600 bg-gray-100"
                                  }`}
                                >
                                  {displayStrength}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {med.genericName}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {allergy.level === "block" && (
                              <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                                ALLERGY
                              </span>
                            )}
                            <span className="text-xs font-bold text-[#2A5CAA] hover:underline">
                              {typedSearchStrength
                                ? `+ Add (${typedSearchStrength})`
                                : "+ Add"}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Always offer 1-click "Create & Add with custom mg" at bottom of search dropdown */}
                    <button
                      type="button"
                      onClick={() => openQuickAddMedicinePanel(true)}
                      className="w-full p-3 bg-[#F8FAFC] hover:bg-[#EBF2FC] text-left flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Pill className="w-4 h-4 text-[#2A5CAA] shrink-0" />
                        <span className="text-xs font-bold text-[#2A5CAA] truncate">
                          + Add &ldquo;{parseMedicineSearchWithStrength(searchQuery).nameQuery}&rdquo;
                          {typedSearchStrength ? ` (${typedSearchStrength})` : ""} as new medicine with custom mg
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-white border border-[#CBD5E1] text-[#334155] shrink-0">
                        Custom mg
                      </span>
                    </button>
                  </div>
                )}

                {/* Inline Quick-Add Medicine + Strength (mg) Panel */}
                {isQuickAddMedOpen && (
                  <form
                    onSubmit={handleQuickCreateAndAddMedicine}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#2A5CAA]/35 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1C1C1E]">
                        <Pill className="w-3.5 h-3.5 text-[#2A5CAA]" />
                        <span>Add New Medicine with Strength (mg)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsQuickAddMedOpen(false)}
                        className="text-gray-400 hover:text-black p-0.5 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase mb-0.5">
                          Medicine / Brand Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={quickMedBrand}
                          onChange={(e) => setQuickMedBrand(e.target.value)}
                          placeholder="e.g. Sergel, Napa, Monas"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-semibold outline-none focus:border-[#2A5CAA]"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-bold text-[#2A5CAA] uppercase mb-0.5">
                          Strength (mg / ml)
                        </label>
                        <input
                          type="text"
                          value={quickMedStrength}
                          onChange={(e) => setQuickMedStrength(e.target.value)}
                          onBlur={(e) =>
                            setQuickMedStrength(
                              normalizeMedicineStrength(e.target.value)
                            )
                          }
                          placeholder="e.g. 500 mg"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#2A5CAA]/40 text-xs font-mono font-bold outline-none focus:border-[#2A5CAA]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase mb-0.5">
                          Form
                        </label>
                        <select
                          value={quickMedForm}
                          onChange={(e) =>
                            setQuickMedForm(e.target.value as MedicineFormOption)
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-white border border-gray-300 text-xs font-semibold outline-none focus:border-[#2A5CAA] capitalize"
                        >
                          {MEDICINE_FORM_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f.charAt(0).toUpperCase() + f.slice(1)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase mb-0.5">
                          Generic (Optional)
                        </label>
                        <input
                          type="text"
                          value={quickMedGeneric}
                          onChange={(e) => setQuickMedGeneric(e.target.value)}
                          placeholder="e.g. Esomeprazole"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-xs outline-none focus:border-[#2A5CAA]"
                        />
                      </div>
                    </div>

                    {/* Quick 1-Tap mg Chips */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-bold text-gray-500 mr-1">
                          Quick mg:
                        </span>
                        {COMMON_MEDICINE_STRENGTHS.map((str) => (
                          <button
                            key={str}
                            type="button"
                            onClick={() => setQuickMedStrength(str)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold transition cursor-pointer border ${
                              quickMedStrength === str
                                ? "bg-[#2A5CAA] text-white border-[#2A5CAA]"
                                : "bg-white text-gray-700 border-gray-200 hover:border-[#2A5CAA]"
                            }`}
                          >
                            {str}
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={isCreatingQuickMed}
                        className="px-3.5 py-1.5 rounded-lg bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {isCreatingQuickMed ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Save &amp; Add to Rx</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Numbered Prescribed Items (Exactly Matching the Screenshot!) */}
              <div className="space-y-4">
                {selectedItems.length === 0 ? (
                  <div className="py-8 text-center border border-dashed border-gray-300 rounded-xl bg-gray-50/50">
                    <p className="text-xs text-gray-500 font-medium">
                      No medications prescribed yet. Search above to add medicines.
                    </p>
                  </div>
                ) : (
                  selectedItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/40 hover:bg-white hover:border-gray-400 transition group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        {/* Clinical Line Header (e.g. 1. Tab. Amodis 400 mg (Metronidazole)) */}
                        <div>
                          <h4 className="text-sm font-extrabold text-gray-950 flex flex-wrap items-baseline gap-1">
                            <span>
                              {idx + 1}.{" "}
                              {item.form
                                ? item.form.charAt(0).toUpperCase() +
                                  item.form.slice(1) +
                                  ". "
                                : ""}
                              {item.brandName || item.genericName}
                            </span>
                            {item.strength ? (
                              <span className="font-mono text-xs font-extrabold px-1.5 py-0.2 rounded bg-[#EBF2FC] text-[#2A5CAA]">
                                {item.strength}
                              </span>
                            ) : null}
                            {item.brandName &&
                              item.genericName &&
                              item.brandName.toLowerCase() !==
                                item.genericName.toLowerCase() && (
                                <span className="font-normal text-gray-600 text-xs">
                                  ({item.genericName})
                                </span>
                              )}
                          </h4>

                          {/* Bangla Dosage Preview (১+০+১ — খাবার পরে — ৭ দিন) */}
                          <div className="text-xs text-gray-800 font-semibold mt-1 flex items-center gap-2">
                            <span>{item.dosageTextBn || "১+০+১"}</span>
                            <span>—</span>
                            <span>{item.mealTimingTextBn || "খাবার পরে"}</span>
                            <span>—</span>
                            <span>{item.durationTextBn || "৭ দিন"}</span>
                            {item.customInstruction && (
                              <>
                                <span>—</span>
                                <span className="text-blue-700 italic">
                                  {item.customInstruction}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Remove item button */}
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-gray-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 transition cursor-pointer"
                          title="Remove medicine"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Inline Interactive Selectors (Including Strength / mg) */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 mt-2 border-t border-gray-200/60">
                        {/* Strength / mg */}
                        <div>
                          <label className="block text-[10px] font-bold text-[#2A5CAA] uppercase">
                            Strength (mg)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 500 mg"
                            value={item.strength || ""}
                            onFocus={() => setActiveStrengthItemId(item.id)}
                            onChange={(e) =>
                              updateItem(item.id, { strength: e.target.value })
                            }
                            onBlur={(e) =>
                              updateItem(item.id, {
                                strength:
                                  normalizeMedicineStrength(e.target.value) || null,
                              })
                            }
                            className="w-full text-xs font-mono font-bold bg-white border border-[#2A5CAA]/40 rounded-lg p-1.5 focus:border-[#2A5CAA] outline-none text-gray-950"
                          />
                        </div>

                        {/* Dosage Pattern */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase">
                            Dosage
                          </label>
                          <select
                            value={item.dosageTextBn}
                            onChange={(e) => updateItem(item.id, { dosageTextBn: e.target.value })}
                            className="w-full text-xs font-semibold bg-white border border-gray-300 rounded-lg p-1.5 focus:border-black outline-none"
                          >
                            {dosagePatterns.map((dp) => (
                              <option key={dp.id} value={dp.labelBn}>
                                {dp.labelBn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Meal Timing */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase">
                            Timing
                          </label>
                          <select
                            value={item.mealTimingTextBn}
                            onChange={(e) => updateItem(item.id, { mealTimingTextBn: e.target.value })}
                            className="w-full text-xs font-semibold bg-white border border-gray-300 rounded-lg p-1.5 focus:border-black outline-none"
                          >
                            {mealTimings.map((mt) => (
                              <option key={mt.id} value={mt.labelBn}>
                                {mt.labelBn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Duration */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase">
                            Duration
                          </label>
                          <select
                            value={item.durationTextBn}
                            onChange={(e) => updateItem(item.id, { durationTextBn: e.target.value })}
                            className="w-full text-xs font-semibold bg-white border border-gray-300 rounded-lg p-1.5 focus:border-black outline-none"
                          >
                            {durationOptions.map((dur) => (
                              <option key={dur.id} value={dur.labelBn}>
                                {dur.labelBn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Custom Instruction */}
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] font-bold text-gray-500 uppercase">
                            Note (optional)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. ব্যথা থাকলে"
                            value={item.customInstruction || ""}
                            onChange={(e) => updateItem(item.id, { customInstruction: e.target.value })}
                            className="w-full text-xs bg-white border border-gray-300 rounded-lg p-1.5 focus:border-black outline-none"
                          />
                        </div>
                      </div>

                      {/* Quick 1-Tap mg Picker Chips (shown when strength is empty or currently being edited) */}
                      {(!item.strength || activeStrengthItemId === item.id) && (
                        <div className="flex flex-wrap items-center gap-1 pt-2">
                          <span className="text-[10px] font-bold text-gray-500 mr-0.5">
                            Select mg:
                          </span>
                          {COMMON_MEDICINE_STRENGTHS.map((str) => (
                            <button
                              key={str}
                              type="button"
                              onClick={() => {
                                updateItem(item.id, { strength: str });
                                setActiveStrengthItemId(null);
                              }}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold transition cursor-pointer border ${
                                item.strength === str
                                  ? "bg-[#2A5CAA] text-white border-[#2A5CAA]"
                                  : "bg-white text-gray-700 border-gray-200 hover:border-[#2A5CAA] hover:text-[#2A5CAA]"
                              }`}
                            >
                              {str}
                            </button>
                          ))}
                          {activeStrengthItemId === item.id && item.strength && (
                            <button
                              type="button"
                              onClick={() => setActiveStrengthItemId(null)}
                              className="ml-auto text-[10px] font-bold text-[#2A5CAA] hover:underline cursor-pointer"
                            >
                              Done
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Divider between medicines and advice */}
              <div className="border-t border-gray-200 pt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-gray-950">
                    উপদেশ (ADVICE):
                  </h3>
                  <span className="text-xs text-gray-500">
                    {selectedAdvice.length} advice lines
                  </span>
                </div>

                {/* Advice Category Tags */}
                <div className="flex flex-wrap gap-1.5">
                  {adviceGroups.map((group) => {
                    const groupLines = adviceTemplates
                      .filter((a) => a.groupName === group)
                      .map((a) => a.textBn);
                    const isAllSelected = groupLines.every((l) => selectedAdvice.includes(l));
                    return (
                      <button
                        key={group}
                        type="button"
                        onClick={() => toggleAdviceGroup(group)}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer border ${
                          isAllSelected
                            ? "bg-black text-white border-black"
                            : "bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200"
                        }`}
                      >
                        {isAllSelected ? "✓ " : "+ "} {group}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Advice Bullets */}
                {selectedAdvice.length > 0 && (
                  <div className="space-y-1.5 text-xs text-gray-900 leading-relaxed font-medium pt-1">
                    {selectedAdvice.map((line, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-2 group">
                        <span>• {line}</span>
                        <button
                          type="button"
                          onClick={() => toggleAdviceLine(line)}
                          className="text-gray-400 hover:text-red-600 p-0.5 cursor-pointer opacity-0 group-hover:opacity-100 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Custom Advice Input */}
                <form onSubmit={handleAddCustomAdvice} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Type custom advice line (Bangla / English)..."
                    value={customAdviceInput}
                    onChange={(e) => setCustomAdviceInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-lg outline-none focus:bg-white focus:border-black"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    + Add
                  </button>
                </form>
              </div>

              {/* Next Follow-up Visit (পরবর্তী সাক্ষাৎ) */}
              <div className="border-t border-gray-200 pt-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-gray-950">
                    পরবর্তী সাক্ষাৎ (Next Follow-up):
                  </h3>
                  {nextVisitDate && (
                    <span className="text-xs font-bold text-[#2A5CAA]">
                      {formatDhakaDate(new Date(nextVisitDate), "d MMM yyyy")}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {["+3 days", "+7 days", "+14 days", "+1 month"].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => {
                        const todayDhaka = getDhakaTodayStr();
                        if (dur === "+3 days") setNextVisitDate(addDhakaDays(todayDhaka, 3));
                        if (dur === "+7 days") setNextVisitDate(addDhakaDays(todayDhaka, 7));
                        if (dur === "+14 days") setNextVisitDate(addDhakaDays(todayDhaka, 14));
                        if (dur === "+1 month") setNextVisitDate(addDhakaMonths(todayDhaka, 1));
                      }}
                      className="px-3 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800 transition cursor-pointer"
                    >
                      {dur}
                    </button>
                  ))}

                  <input
                    type="date"
                    value={nextVisitDate}
                    min={getDhakaTodayStr()}
                    onChange={(e) => setNextVisitDate(e.target.value)}
                    className="px-3 py-1 bg-white border border-gray-300 rounded-lg text-xs font-medium focus:border-black outline-none"
                  />
                </div>
              </div>

              {/* Private Doctor's Clinical Notes (Not Printed) */}
              <div className="border-t border-gray-200 pt-5">
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                  Private Clinical Notes (For Doctor&apos;s Record, Not Printed)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal treatment notes, procedure reminders..."
                  className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs outline-none focus:bg-white focus:border-black"
                />
              </div>

              {/* Amount to be charged (Visible only when Billing module is enabled) */}
              {showBilling && (
                <div className="border-t-2 border-emerald-500/30 bg-emerald-50/50 p-4 rounded-2xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-emerald-700" />
                        AMOUNT TO BE CHARGED (TODAY&apos;S VISIT / SITTING)
                      </span>
                      <p className="text-[11px] text-emerald-800">
                        Doctor fills up the amount to be charged for today&apos;s visit/consultation. In the billing section, this exact amount will be shown to collect payment.
                      </p>
                    </div>
                    {sessionFeeBdt !== "" && (
                      <span className="font-mono font-black text-xs text-emerald-800 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 shadow-2xs self-start sm:self-auto">
                        Today: ৳{Number(sessionFeeBdt).toLocaleString()}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {[0, 500, 1000, 1500, 2000, 3000, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSessionFeeBdt(amt)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          sessionFeeBdt === amt
                            ? "bg-emerald-700 text-white shadow-xs"
                            : "bg-white text-emerald-900 border border-emerald-200 hover:bg-emerald-100"
                        }`}
                      >
                        {amt === 0 ? "৳0 (Routine / Free Follow-up)" : `৳${amt.toLocaleString()}`}
                      </button>
                    ))}

                    <div className="flex items-center gap-1 bg-white border border-emerald-300 rounded-xl px-2.5 py-1 shadow-2xs">
                      <span className="text-xs font-bold text-emerald-800">Custom ৳</span>
                      <input
                        type="number"
                        min={0}
                        value={sessionFeeBdt}
                        onChange={(e) =>
                          setSessionFeeBdt(e.target.value === "" ? "" : Number(e.target.value))
                        }
                        placeholder="e.g. 1500"
                        className="w-24 text-xs font-bold font-mono outline-none text-emerald-950"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* PRESCRIPTION FOOTER & SIGNATURE BLOCK                         */}
        {/* ------------------------------------------------------------- */}
        <footer className="border-t border-gray-200 pt-8 mt-12 flex flex-col sm:flex-row items-end justify-between gap-4 text-xs text-gray-600">
          <div>
            <span className="font-mono text-gray-500">
              Generated via Oris EMR • {patient.cardNumber}
            </span>
          </div>

          <div className="text-right space-y-0.5">
            <div className="w-48 border-b border-black mb-1.5 ml-auto" />
            <p className="font-bold text-gray-900 text-sm">
              {doctor.doctorTitle} {doctor.name}
            </p>
            <p className="font-mono text-[11px] text-gray-600">
              {doctor.doctorRegNo}
            </p>
          </div>
        </footer>
      </main>

      {/* ------------------------------------------------------------- */}
      {/* MODALS: POST-SAVE, PROFILE, UPLOAD, ALLERGY, TOOTH            */}
      {/* ------------------------------------------------------------- */}

      {/* 1. Prescription Saved Success Action Modal */}
      {savedPrescription && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-[#E4E4E7] shadow-2xl space-y-6 animate-in zoom-in-95">
            <div className="text-center space-y-2.5">
              <div className="w-16 h-16 rounded-full bg-[#30D158]/15 text-[#30D158] flex items-center justify-center mx-auto mb-2">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <h3 className="text-xl font-black text-[#1C1C1E]">
                Prescription Issued Successfully!
              </h3>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Prescription{" "}
                <span className="font-mono font-bold text-[#2A5CAA] bg-[#E8EEF7] px-2 py-0.5 rounded">
                  {savedPrescription.rxCode}
                </span>{" "}
                for <strong>{patient.name}</strong> has been saved.
              </p>
              {savedPrescription.smsMessage && (
                <p
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl inline-block ${
                    savedPrescription.smsOutOfBalance
                      ? "bg-[#FFEBEA] text-[#DC2626] border border-[#FCA5A5]"
                      : "bg-[#E8F8EE] text-[#248A3D]"
                  }`}
                >
                  {savedPrescription.smsMessage}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-1">
              {showBilling && (
                <Link
                  href={`/app/billing/new?patientId=${patient.id}${
                    appointmentId ? `&appointmentId=${appointmentId}` : ""
                  }${
                    sessionFeeBdt !== "" && !isNaN(Number(sessionFeeBdt))
                      ? `&sessionFee=${sessionFeeBdt}`
                      : ""
                  }`}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <CreditCard className="w-4.5 h-4.5" />
                  <span>
                    Proceed to Billing &amp; Collect Payment
                    {sessionFeeBdt !== "" && Number(sessionFeeBdt) > 0
                      ? ` (৳${Number(sessionFeeBdt).toLocaleString()})`
                      : ""}{" "}
                    →
                  </span>
                </Link>
              )}

              <Link
                href={`/print/prescription/${savedPrescription.id}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-4 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Printer className="w-4.5 h-4.5" />
                <span>Open &amp; Print Prescription ↗</span>
              </Link>

              {patient.phone && (
                <button
                  type="button"
                  onClick={handleSendSavedRxSms}
                  disabled={isResendingRxSms}
                  className="w-full py-3 px-4 rounded-xl bg-[#EBF2FC] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white border border-[#2A5CAA]/25 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {isResendingRxSms ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                  <span>
                    {savedPrescription.smsSent
                      ? "Resend Short Rx Link via SMS"
                      : "Send Short Rx Link via SMS"}
                  </span>
                </button>
              )}

              {showQueue ? (
                <Link
                  href="/app/queue"
                  className="w-full py-3 px-4 rounded-xl bg-[#F4F4F5] hover:bg-[#E8EEF7] text-[#1C1C1E] hover:text-[#2A5CAA] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Armchair className="w-4.5 h-4.5 text-[#2A5CAA]" />
                  <span>
                    {showToothChart && clinic.enableChairManagement !== false
                      ? "Return to In-Chair Queue"
                      : "Return to Live Patient Queue"}
                  </span>
                </Link>
              ) : (
                <Link
                  href="/app/prescriptions/new"
                  onClick={() => setSavedPrescription(null)}
                  className="w-full py-3 px-4 rounded-xl bg-[#F4F4F5] hover:bg-[#E8EEF7] text-[#1C1C1E] hover:text-[#2A5CAA] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Plus className="w-4.5 h-4.5 text-[#2A5CAA]" />
                  <span>Select Next Patient &amp; Write Rx</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setSavedPrescription(null);
                  router.push("/app/prescriptions");
                }}
                className="w-full py-2.5 px-4 rounded-xl text-gray-500 hover:text-gray-800 font-semibold text-xs text-center transition cursor-pointer"
              >
                Close &amp; Go to Prescriptions List
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Patient Profile Modal */}
      {isProfileModalOpen && (
        <PatientProfileModal
          patientId={patient.id}
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
        />
      )}

      {/* 3. Upload Radiograph / Report Modal */}
      {isUploadModalOpen && (
        <UploadReportModal
          patientId={patient.id}
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onUploaded={(newReport) => {
            setReports((prev) => [newReport, ...prev]);
            setIsReportsDrawerOpen(true);
            setIsUploadModalOpen(false);
          }}
        />
      )}

      {/* 4. Tooth Selector Modal */}
      {showToothChart && isToothModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-7 shadow-2xl border border-gray-300 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Select Teeth (FDI Notation)
                </h3>
                <p className="text-xs text-gray-500">
                  Full adult &amp; child panoramic dental arch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsToothModalOpen(false)}
                className="text-gray-400 hover:text-black p-1.5 rounded-lg hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ToothSelector
              selectedTeeth={toothCodes}
              onChange={setToothCodes}
            />

            <div className="flex justify-end pt-3 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setIsToothModalOpen(false)}
                className="px-6 py-2.5 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Done ({toothCodes.length} selected)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Drug Allergy Conflict Modal */}
      {blockingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-[#FF453A] shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3 text-[#FF453A]">
              <AlertCircle className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-gray-950">
                  Drug Allergy Warning
                </h3>
                <span className="text-xs font-semibold text-[#FF453A]">
                  Critical Clinical Conflict
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-800 leading-relaxed">
              Patient has documented allergy:{" "}
              <strong className="text-[#FF453A]">
                {blockingItem.allergy.matchedFlag}
              </strong>
              . This medicine belongs to drug class:{" "}
              <strong className="text-gray-900 font-mono">
                {blockingItem.medicine.drugClass}
              </strong>
              . Prescribing this may cause adverse allergic reactions.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setBlockingItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const med = blockingItem.medicine;
                  const strengthOverride = blockingItem.strengthOverride;
                  setBlockingItem(null);
                  addMedicine(med, true, strengthOverride);
                }}
                className="px-4 py-2 rounded-xl bg-[#FF453A] hover:bg-[#D9382F] text-white text-xs font-bold transition shadow-xs"
              >
                Override &amp; Add Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
