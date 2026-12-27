"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  CreditCard,
  User,
  Search,
  Loader2,
  FileText,
  AlertTriangle,
  Printer,
  Armchair,
  CheckCircle2,
  Clock,
  Sparkles,
  UserPlus,
  X,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { formatBdt, formatPaymentMethod } from "@/lib/utils";
import {
  createInvoiceAction,
  recordPaymentAction,
  getPatientBillingContextAction,
} from "@/app/(tenant)/app/billing/actions";
import { searchPatientsForBookingAction } from "@/app/(tenant)/app/appointments/actions";
import { QuickRegisterPatientModal } from "@/components/patients/QuickRegisterPatientModal";

export interface ServiceOption {
  id: string;
  name: string;
  priceBdt: number;
}

export interface InvoiceLine {
  id: string;
  serviceId?: string;
  description: string;
  toothCodes: string[];
  quantity: number;
  unitPriceBdt: number;
}

export interface UnpaidInvoice {
  id: string;
  invoiceCode: string;
  totalBdt: number;
  paidBdt: number;
  dueBdt: number;
  createdAt: string;
  doctorId?: string | null;
  doctorName?: string | null;
}

interface Props {
  services: ServiceOption[];
  preselectedPatient?: {
    id: string;
    name: string;
    cardNumber: string;
    phone: string;
  } | null;
  appointmentId?: string;
  initialItems?: InvoiceLine[];
  patientDues?: {
    totalDueBdt: number;
    unpaidInvoices: UnpaidInvoice[];
  };
  prescriptionInfo?: {
    id?: string;
    rxCode: string;
    diagnosis?: string | null;
    toothCodes?: string[];
    isAlreadyBilled?: boolean;
    billedInvoiceCode?: string | null;
    billedInvoiceId?: string | null;
  } | null;
  alreadyBilledInfo?: {
    invoiceCode: string;
    invoiceId: string;
    message?: string;
  } | null;
  doctors?: { id: string; name: string }[];
  defaultDoctorId?: string;
  initialSessionFee?: number;
  specialty?: string | null;
  enableToothChart?: boolean;
}

export default function NewInvoiceClient({
  services,
  preselectedPatient,
  appointmentId,
  initialItems,
  patientDues,
  prescriptionInfo,
  alreadyBilledInfo,
  doctors = [],
  defaultDoctorId,
  initialSessionFee,
  specialty = "dental",
  enableToothChart = true,
}: Props) {
  const router = useRouter();
  const isDental = specialty === "dental";

  // Patient state
  const [patientQuery, setPatientQuery] = useState(preselectedPatient?.name || "");
  const [patientResults, setPatientResults] = useState<any[]>([]);
  const [isSearchingPatient, setIsSearchingPatient] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(preselectedPatient || null);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(defaultDoctorId || "");
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [currentPatientDues, setCurrentPatientDues] = useState(patientDues);
  const [currentPrescriptionInfo, setCurrentPrescriptionInfo] = useState(prescriptionInfo);
  const [currentAppointmentId, setCurrentAppointmentId] = useState<string | undefined>(appointmentId);
  const [currentPrescriptionId, setCurrentPrescriptionId] = useState<string | undefined>(prescriptionInfo?.id);
  const [currentAlreadyBilledInfo, setCurrentAlreadyBilledInfo] = useState(alreadyBilledInfo || null);

  // Line items state
  const [items, setItems] = useState<InvoiceLine[]>(() => {
    const rxTeeth = prescriptionInfo?.toothCodes || [];
    if (initialItems && initialItems.length > 0) {
      return initialItems.map((it) => ({
        ...it,
        quantity: Math.max(1, it.quantity || 1),
        unitPriceBdt: Math.max(0, it.unitPriceBdt || 0),
        toothCodes: it.toothCodes && it.toothCodes.length > 0 ? it.toothCodes : rxTeeth,
      }));
    }
    return [
      {
        id: "line-1",
        description: "",
        toothCodes: rxTeeth,
        quantity: 1,
        unitPriceBdt: 0,
      },
    ];
  });

  // Discount
  const [discountBdt, setDiscountBdt] = useState<number>(0);

  // Subtotal & Total
  const subtotalBdt = items.reduce(
    (acc, it) => acc + (it.quantity || 0) * (it.unitPriceBdt || 0),
    0
  );
  const totalBdt = Math.max(0, subtotalBdt - (discountBdt || 0));

  // Settlement Options: "full" | "due" | "partial"
  const [settlementMode, setSettlementMode] = useState<"full" | "due" | "partial">(() => {
    if (initialSessionFee === 0) return "due";
    if (initialSessionFee !== undefined && initialSessionFee > 0) return "partial";
    return "full";
  });
  const [customAdvance, setCustomAdvance] = useState<number>(() => {
    if (initialSessionFee !== undefined && initialSessionFee > 0) return initialSessionFee;
    return 0;
  });
  const [advanceMethod, setAdvanceMethod] = useState<"cash" | "bkash" | "nagad" | "card">("cash");
  const [advanceRef, setAdvanceRef] = useState<string>("");

  const advanceAmount =
    settlementMode === "full"
      ? totalBdt
      : settlementMode === "due"
      ? 0
      : Math.min(totalBdt, Math.max(0, customAdvance));

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Success Modal
  const [savedInvoice, setSavedInvoice] = useState<{
    id: string;
    totalBdt: number;
    paidBdt: number;
    dueBdt: number;
  } | null>(null);

  // Settle Past Due Modal
  const [dueModalInvoice, setDueModalInvoice] = useState<UnpaidInvoice | null>(null);
  const [duePayAmount, setDuePayAmount] = useState<number>(0);
  const [duePayMethod, setDuePayMethod] = useState<"cash" | "bkash" | "nagad" | "card">("cash");
  const [duePayRef, setDuePayRef] = useState<string>("");
  const [isPayingDue, setIsPayingDue] = useState(false);

  async function handlePatientSearch(q: string) {
    setPatientQuery(q);
    if (!q || q.trim().length < 1) {
      setPatientResults([]);
      return;
    }

    setIsSearchingPatient(true);
    try {
      const results = await searchPatientsForBookingAction(q);
      setPatientResults(results);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearchingPatient(false);
    }
  }

  function addLineItem() {
    setItems((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        description: "",
        toothCodes: [],
        quantity: 1,
        unitPriceBdt: 0,
      },
    ]);
  }

  function removeLineItem(index: number) {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  }

  function updateLine(index: number, patch: Partial<InvoiceLine>) {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...patch };
      return copy;
    });
  }

  function handleSelectCatalogService(index: number, serviceId: string) {
    const s = services.find((srv) => srv.id === serviceId);
    if (s) {
      updateLine(index, {
        serviceId: s.id,
        description: s.name,
      });
    }
  }

  async function handleSelectPatient(p: any) {
    setSelectedPatient(p);
    setPatientQuery(p.name);
    setPatientResults([]);

    try {
      const context = await getPatientBillingContextAction(p.id);
      if (context) {
        setCurrentAppointmentId(context.appointmentId || undefined);
        setCurrentPrescriptionId(context.prescriptionInfo?.id || undefined);
        setCurrentAlreadyBilledInfo(context.alreadyBilledInfo || null);

        if (context.doctorId) {
          setSelectedDoctorId(context.doctorId);
        }

        if (context.prescriptionInfo) {
          setCurrentPrescriptionInfo(context.prescriptionInfo);
        } else {
          setCurrentPrescriptionInfo(null);
        }

        const rxTeeth = context.prescriptionInfo?.toothCodes || [];
        const doctorFee = context.initialSessionFee ?? 0;

        if (context.bookedServices && context.bookedServices.length > 0) {
          const merged = context.bookedServices.map((bs: any) => ({
            ...bs,
            quantity: Math.max(1, bs.quantity || 1),
            unitPriceBdt: Math.max(0, bs.unitPriceBdt ?? doctorFee),
            toothCodes: bs.toothCodes && bs.toothCodes.length > 0 ? bs.toothCodes : rxTeeth,
          }));
          setItems(merged);
          toast.success(`Loaded consultation details for ${p.name}`);
        } else if (context.alreadyBilledInfo || context.prescriptionInfo?.isAlreadyBilled) {
          // Clear items to clean slate and notify
          setItems([
            {
              id: "line-1",
              description: "",
              toothCodes: rxTeeth,
              quantity: 1,
              unitPriceBdt: 0,
            },
          ]);
          toast.warning(
            `This visit is already billed (${context.alreadyBilledInfo?.invoiceCode || context.prescriptionInfo?.billedInvoiceCode})`
          );
        } else if (context.prescriptionInfo) {
          setItems([
            {
              id: "line-1",
              serviceId: undefined,
              description: context.prescriptionInfo.diagnosis
                ? isDental
                  ? `Dental Treatment & Care (${context.prescriptionInfo.diagnosis})`
                  : `Clinical Consultation & Care (${context.prescriptionInfo.diagnosis})`
                : isDental
                  ? "Dental Consultation & Treatment"
                  : "Clinical Consultation & Treatment",
              toothCodes: enableToothChart ? rxTeeth : [],
              quantity: 1,
              unitPriceBdt: doctorFee,
            },
          ]);
        }

        if (doctorFee > 0) {
          setSettlementMode("full");
          setCustomAdvance(doctorFee);
        } else if (doctorFee === 0) {
          setSettlementMode("due");
        }

        if (context.patientDues) {
          setCurrentPatientDues(context.patientDues);
        }
      }
    } catch (err) {
      console.error("Failed to load patient billing context:", err);
    }
  }


  async function handleSettlePastDue() {
    if (!dueModalInvoice || duePayAmount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    try {
      setIsPayingDue(true);
      const payRes = await recordPaymentAction({
        invoiceId: dueModalInvoice.id,
        amountBdt: duePayAmount,
        method: duePayMethod,
        transactionRef: duePayRef,
        appointmentId: currentAppointmentId,
      });

      toast.success(`Recorded payment of ${formatBdt(duePayAmount)} for ${dueModalInvoice.invoiceCode}`);
      if (payRes?.smsResult?.outOfBalance) {
        toast.warning(payRes.smsResult.error || "Out of SMS balance: SMS receipt not sent.");
      } else if (payRes?.smsResult?.sent) {
        toast.info(`SMS receipt sent (${payRes.smsResult.remaining} SMS left)`);
      }
      setDueModalInvoice(null);
      setDuePayAmount(0);
      setDuePayRef("");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to record due payment");
    } finally {
      setIsPayingDue(false);
    }
  }

  async function handleSubmit() {
    if (!selectedPatient) {
      toast.error("Please select a patient.");
      return;
    }

    const validItems = items.filter(
      (it) => it.description.trim().length > 0 && it.quantity > 0
    );

    if (validItems.length === 0) {
      toast.error("Please add at least one billable item with a description.");
      return;
    }

    if (items.some((it) => it.unitPriceBdt < 0 || it.quantity < 1)) {
      toast.error("Item quantity must be at least 1 and price must be 0 or greater.");
      return;
    }

    if (discountBdt < 0 || discountBdt > subtotalBdt) {
      toast.error("Discount cannot be negative or exceed the subtotal.");
      return;
    }

    if (advanceAmount > totalBdt) {
      toast.error(`Advance payment cannot exceed invoice total (৳${totalBdt})`);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await createInvoiceAction({
        patientId: selectedPatient.id,
        doctorId: selectedDoctorId || undefined,
        appointmentId: currentAppointmentId,
        prescriptionId: currentPrescriptionId,
        discountBdt,
        items: validItems.map((v) => ({
          serviceId: v.serviceId,
          description: v.description,
          toothCodes: v.toothCodes,
          quantity: v.quantity,
          unitPriceBdt: v.unitPriceBdt,
        })),
        advancePayment:
          advanceAmount > 0
            ? {
                amountBdt: advanceAmount,
                method: advanceMethod,
                transactionRef: advanceRef,
              }
            : undefined,
      });

      toast.success("Invoice generated successfully!");
      if (res?.smsResult?.outOfBalance) {
        toast.warning(res.smsResult.error || "Out of SMS balance: Invoice SMS not sent.");
      } else if (res?.smsResult?.sent) {
        toast.info(`Invoice SMS sent to patient (${res.smsResult.remaining} SMS left)`);
      }
      setSavedInvoice({
        id: res.invoiceId,
        totalBdt,
        paidBdt: advanceAmount,
        dueBdt: Math.max(0, totalBdt - advanceAmount),
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to create invoice");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Settle Past Due Modal */}
      {dueModalInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-[#E4E4E7] shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div>
                <h3 className="text-lg font-black text-[#1C1C1E]">
                  Settle Previous Due
                </h3>
                <span className="text-xs text-[#6B7280]">
                  Invoice: <strong className="font-mono text-[#2A5CAA]">{dueModalInvoice.invoiceCode}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDueModalInvoice(null)}
                className="p-1 rounded-lg text-[#6B7280] hover:text-[#1C1C1E] hover:bg-[#F4F4F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Treating Doctor & Audit Attribution Notice */}
            <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-950 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-blue-900">
                <Stethoscope className="w-4 h-4 text-[#2A5CAA]" />
                <span>
                  Treating Doctor: {dueModalInvoice.doctorName ? (dueModalInvoice.doctorName.startsWith("Dr.") ? dueModalInvoice.doctorName : `Dr. ${dueModalInvoice.doctorName}`) : "Attending Doctor"}
                </span>
              </div>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                Treatment revenue earned for this invoice remains credited to the treating doctor. Your user account will be recorded as the cashier/collector receiving physical funds.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF7EB] border border-[#FF9F0A]/30 flex justify-between items-center text-sm">
              <span className="text-[#B45309] font-bold">Total Remaining Due:</span>
              <span className="font-black text-lg text-[#B45309]">
                {formatBdt(dueModalInvoice.dueBdt)}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#4B5563] block mb-1">
                  Payment Amount (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  max={dueModalInvoice.dueBdt}
                  value={duePayAmount || ""}
                  onChange={(e) => setDuePayAmount(Number(e.target.value))}
                  placeholder={`Max ${dueModalInvoice.dueBdt}`}
                  className="w-full px-3.5 py-2.5 text-base font-black border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA] bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setDuePayAmount(dueModalInvoice.dueBdt)}
                  className="text-xs font-bold text-[#2A5CAA] hover:underline mt-1 inline-block"
                >
                  Pay full remaining due ({formatBdt(dueModalInvoice.dueBdt)})
                </button>
              </div>

              <div>
                <label className="text-xs font-bold text-[#4B5563] block mb-1">
                  Payment Method
                </label>
                <select
                  value={duePayMethod}
                  onChange={(e) => setDuePayMethod(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold border border-[#E4E4E7] rounded-xl outline-none bg-white"
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Bank Card</option>
                </select>
              </div>

              {duePayMethod !== "cash" && (
                <div>
                  <label className="text-xs font-bold text-[#4B5563] block mb-1">
                    Transaction / TrxID
                  </label>
                  <input
                    type="text"
                    value={duePayRef}
                    onChange={(e) => setDuePayRef(e.target.value)}
                    placeholder="e.g. 9J283LA1"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E4E4E7] rounded-xl outline-none bg-white font-mono"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E4E7]">
              <button
                type="button"
                onClick={() => setDueModalInvoice(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F4F4F5] text-xs font-bold text-[#4B5563] hover:bg-[#E4E4E7]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSettlePastDue}
                disabled={isPayingDue || duePayAmount <= 0}
                className="px-5 py-2.5 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-xs font-black shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {isPayingDue ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Record Due Payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Created Success Modal */}
      {savedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-[#E4E4E7] shadow-2xl space-y-6 animate-in zoom-in-95 text-center">
            <div className="w-16 h-16 rounded-full bg-[#30D158]/15 text-[#30D158] flex items-center justify-center mx-auto mb-1">
              <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
            </div>

            <div>
              <h3 className="text-xl font-black text-[#1C1C1E]">
                Invoice Generated Successfully!
              </h3>
              <p className="text-sm text-[#4B5563] mt-1">
                Settlement for <strong>{selectedPatient?.name}</strong> has been finalized.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F4F4F5] space-y-2 text-sm">
              <div className="flex justify-between text-[#4B5563]">
                <span>Total Amount:</span>
                <span className="font-bold text-[#1C1C1E]">{formatBdt(savedInvoice.totalBdt)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Paid Amount:</span>
                <span>{formatBdt(savedInvoice.paidBdt)}</span>
              </div>
              {savedInvoice.dueBdt > 0 ? (
                <div className="flex justify-between text-rose-600 font-black pt-1 border-t border-[#E4E4E7]">
                  <span>Due Balance:</span>
                  <span>{formatBdt(savedInvoice.dueBdt)}</span>
                </div>
              ) : (
                <div className="text-center pt-1 border-t border-[#E4E4E7] text-xs font-bold text-emerald-600">
                  ✓ Paid in Full
                </div>
              )}
            </div>

            <div className="space-y-3 pt-1">
              <Link
                href={`/print/invoice/${savedInvoice.id}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-4 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
              >
                <Printer className="w-4.5 h-4.5" />
                <span>Open &amp; Print Invoice Receipt ↗</span>
              </Link>

              <Link
                href="/app/queue"
                className="w-full py-3 px-4 rounded-xl bg-[#F4F4F5] hover:bg-[#E8EEF7] text-[#1C1C1E] hover:text-[#2A5CAA] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Armchair className="w-4.5 h-4.5 text-[#2A5CAA]" />
                <span>Return to Live Queue</span>
              </Link>

              {selectedPatient && (
                <Link
                  href={`/app/patients/${selectedPatient.id}`}
                  className="w-full py-3 px-4 rounded-xl bg-[#F4F4F5] hover:bg-[#E8EEF7] text-[#1C1C1E] hover:text-[#2A5CAA] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <User className="w-4.5 h-4.5 text-[#2A5CAA]" />
                  <span>View Patient Profile</span>
                </Link>
              )}

              <Link
                href="/app/billing"
                className="w-full py-2.5 px-4 rounded-xl text-center text-[#4B5563] hover:text-[#1C1C1E] font-bold text-sm block transition cursor-pointer"
              >
                ← Return to Billing List
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/app/billing"
            className="p-2.5 rounded-2xl bg-white border border-[#E4E4E7] text-[#6B7280] hover:text-[#1C1C1E] transition cursor-pointer shadow-2xs"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-[#1C1C1E] tracking-tight">
              Create New Invoice &amp; Settlement
            </h1>
            <p className="text-sm text-[#6B7280]">
              Itemized billing for {isDental ? "dental procedures" : "clinical consultations & procedures"}, prescriptions, full payment or remaining due.
            </p>
          </div>
        </div>
      </div>

      {/* Previous Outstanding Dues Alert */}
      {currentPatientDues && currentPatientDues.totalDueBdt > 0 && (
        <div className="p-5 rounded-3xl bg-[#FFF7EB] border-2 border-[#FF9F0A]/40 space-y-3 animate-in fade-in shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-[#B45309] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#92400E]">
                  Patient Has Previous Outstanding Due: {formatBdt(currentPatientDues.totalDueBdt)}
                </h3>
                <p className="text-xs text-[#B45309]">
                  {currentPatientDues.unpaidInvoices.length} unpaid / partial invoice(s) on record for this patient.
                </p>
              </div>
            </div>

            <Link
              href="/app/billing/dues"
              className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100 transition self-start sm:self-center shadow-xs"
            >
              Review All Chamber Dues →
            </Link>
          </div>

          {initialSessionFee !== undefined && initialSessionFee > 0 && currentPatientDues.unpaidInvoices.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  ৳
                </div>
                <div>
                  <p className="text-xs font-black text-emerald-950">
                    Doctor&apos;s Recommendation: Collect {formatBdt(initialSessionFee)} for Today&apos;s Sitting
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    Deducted directly from ongoing treatment package due ({currentPatientDues.unpaidInvoices[0]?.invoiceCode}) without creating a duplicate invoice.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const targetInv = currentPatientDues.unpaidInvoices[0];
                  setDueModalInvoice(targetInv);
                  setDuePayAmount(Math.min(initialSessionFee, targetInv.dueBdt));
                }}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs shadow-md transition cursor-pointer shrink-0"
              >
                Collect Sitting ({formatBdt(initialSessionFee)}) →
              </button>
            </div>
          )}

          {initialSessionFee === 0 && (
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-900 font-medium flex items-center justify-between mt-2">
              <span>Doctor noted: Routine Follow-up Sitting (৳0 charge today). Outstanding treatment balance remains intact.</span>
            </div>
          )}

          <div className="divide-y divide-amber-200/60 pt-1">
            {currentPatientDues.unpaidInvoices.slice(0, 3).map((dueInv) => (
              <div key={dueInv.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#1C1C1E]">
                      {dueInv.invoiceCode}
                    </span>
                    {dueInv.doctorName && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90 text-amber-900 border border-amber-300 shadow-2xs">
                        Served by: {dueInv.doctorName.startsWith("Dr.") ? dueInv.doctorName : `Dr. ${dueInv.doctorName}`}
                      </span>
                    )}
                  </div>
                  <span className="text-amber-800 text-[11px] block mt-0.5">
                    Total: {formatBdt(dueInv.totalBdt)} (Paid: {formatBdt(dueInv.paidBdt)})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-rose-600">
                    Due: {formatBdt(dueInv.dueBdt)}
                  </span>
                  {initialSessionFee !== undefined && initialSessionFee > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDueModalInvoice(dueInv);
                        setDuePayAmount(Math.min(initialSessionFee, dueInv.dueBdt));
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition cursor-pointer flex items-center gap-1"
                    >
                      <span>Collect Sitting ({formatBdt(Math.min(initialSessionFee, dueInv.dueBdt))})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDueModalInvoice(dueInv);
                      setDuePayAmount(
                        initialSessionFee !== undefined && initialSessionFee > 0
                          ? Math.min(initialSessionFee, dueInv.dueBdt)
                          : dueInv.dueBdt
                      );
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-2xs transition cursor-pointer"
                  >
                    Settle Due
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Already Billed Warning Banner or Prescription Source Badge */}
      {(currentAlreadyBilledInfo || currentPrescriptionInfo?.isAlreadyBilled) ? (
        <div className="p-4 rounded-2xl bg-[#FFF7EB] border border-[#FF9F0A]/40 flex items-center justify-between text-xs shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#FF9F0A] shrink-0" />
            <div>
              <p className="font-bold text-[#FF9F0A]">
                This visit is already billed ({currentAlreadyBilledInfo?.invoiceCode || currentPrescriptionInfo?.billedInvoiceCode})
              </p>
              <p className="text-[11px] text-[#8E8E93]">
                {currentPrescriptionInfo?.rxCode
                  ? `Prescription ${currentPrescriptionInfo.rxCode} has already been billed under an invoice. Duplicate items have been excluded.`
                  : "Items from this appointment visit have already been billed. Duplicate items have been excluded."}
              </p>
            </div>
          </div>
          <Link
            href="/app/billing"
            className="px-3 py-1.5 rounded-xl bg-white border border-[#FF9F0A]/30 text-[#FF9F0A] font-bold text-xs hover:bg-[#FFF7EB] transition cursor-pointer shrink-0"
          >
            View Invoices
          </Link>
        </div>
      ) : currentPrescriptionInfo ? (
        <div className="p-4 rounded-2xl bg-[#EBF2FC] border border-[#2A5CAA]/30 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2A5CAA]" />
            <span className="text-[#2A5CAA] font-bold">
              Linked to Prescription <strong className="font-mono font-black">{currentPrescriptionInfo.rxCode}</strong>
              {currentPrescriptionInfo.diagnosis && ` • Diagnosis: ${currentPrescriptionInfo.diagnosis}`}
              {currentPrescriptionInfo.toothCodes && currentPrescriptionInfo.toothCodes.length > 0 && ` • Teeth: ${currentPrescriptionInfo.toothCodes.join(", ")}`}
            </span>
          </div>
          <span className="text-[#2A5CAA] bg-white px-2.5 py-0.5 rounded-md font-bold text-[11px] shadow-2xs">
            Auto-populated
          </span>
        </div>
      ) : null}

      {/* Select Patient */}
      <div className="glass-panel p-5 rounded-3xl border border-[#E4E4E7] space-y-3.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-[#1C1C1E] uppercase tracking-wider flex items-center gap-2">
            <User className="w-4 h-4 text-[#2A5CAA]" />
            <span>Patient Information</span>
          </span>
          {!selectedPatient && (
            <button
              type="button"
              onClick={() => setIsRegisterModalOpen(true)}
              className="text-xs font-bold text-[#2A5CAA] hover:text-[#1E4282] flex items-center gap-1 hover:underline cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Quick Register New</span>
            </button>
          )}
        </div>

        {selectedPatient ? (
          <div className="p-4 rounded-2xl bg-[#EBF2FC] border border-[#2A5CAA]/20 flex items-center justify-between shadow-2xs">
            <div>
              <span className="font-black text-base text-[#1C1C1E] block">
                {selectedPatient.name}
              </span>
              <div className="flex items-center gap-2 text-sm text-[#4B5563] mt-0.5">
                <span className="font-mono font-bold">{selectedPatient.cardNumber}</span>
                {selectedPatient.phone && <span>• {selectedPatient.phone}</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPatient(null);
                setPatientQuery("");
                setCurrentPatientDues({ totalDueBdt: 0, unpaidInvoices: [] });
                setCurrentPrescriptionInfo(null);
                setItems([
                  {
                    id: "line-1",
                    description: "",
                    toothCodes: [],
                    quantity: 1,
                    unitPriceBdt: 0,
                  },
                ]);
              }}
              className="px-3.5 py-1.5 text-xs font-bold text-[#FF453A] hover:bg-white rounded-xl transition cursor-pointer border border-rose-200"
            >
              Change Patient
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3.5 top-3.5 text-[#A1A1AA]" />
            <input
              type="text"
              placeholder="Search patient by name, phone, or card number..."
              value={patientQuery}
              onChange={(e) => handlePatientSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 text-sm sm:text-base bg-white border border-[#E4E4E7] rounded-2xl outline-none focus:border-[#2A5CAA] shadow-2xs font-medium"
            />
            {isSearchingPatient && (
              <Loader2 className="w-4 h-4 animate-spin absolute right-3.5 top-3.5 text-[#6B7280]" />
            )}

            {patientResults.length > 0 && (
              <div className="absolute left-0 right-0 top-14 bg-white rounded-2xl shadow-xl border border-[#E4E4E7] z-20 max-h-56 overflow-y-auto divide-y divide-[#E4E4E7]">
                {patientResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPatient(p)}
                    className="w-full p-3 text-left hover:bg-[#F4F4F5] transition flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-sm text-[#1C1C1E] block">
                        {p.name}
                      </span>
                      <span className="text-xs text-[#6B7280]">{p.phone}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#2A5CAA] bg-[#EBF2FC] px-2.5 py-1 rounded-lg">
                      {p.cardNumber}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {patientQuery.trim().length >= 2 && patientResults.length === 0 && !isSearchingPatient && (
              <div className="absolute left-0 right-0 top-14 bg-white rounded-2xl shadow-xl border border-[#E4E4E7] z-20 p-4 text-center space-y-2">
                <p className="text-xs text-[#6B7280]">
                  No existing patient found matching &ldquo;<span className="font-semibold text-[#1C1C1E]">{patientQuery}</span>&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register &ldquo;{patientQuery}&rdquo; as New Patient</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* In-page Quick Patient Registration Modal */}
        <QuickRegisterPatientModal
          isOpen={isRegisterModalOpen}
          onClose={() => setIsRegisterModalOpen(false)}
          onSuccess={(newPatient) => {
            handleSelectPatient(newPatient);
            setIsRegisterModalOpen(false);
          }}
          initialName={patientQuery}
        />
      </div>

      {/* Attending Doctor Attribution (Served By) */}
      {doctors.length > 0 && (
        <div className="glass-panel p-5 rounded-3xl border border-[#E4E4E7] space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#1C1C1E] uppercase tracking-wider flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#2A5CAA]" />
              <span>Attending Doctor (Served By)</span>
            </span>
            {selectedDoctorId && (
              <span className="text-[11px] font-bold text-[#2A5CAA] bg-[#EBF2FC] px-2.5 py-0.5 rounded-full border border-[#2A5CAA]/20">
                Revenue &amp; Patient Count Linked
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-[#E4E4E7] bg-white text-sm font-semibold text-[#1C1C1E] focus:outline-hidden focus:ring-2 focus:ring-[#2A5CAA]/20 focus:border-[#2A5CAA] cursor-pointer"
            >
              <option value="">General Clinic / No specific doctor...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name.startsWith("Dr.") ? d.name : `Dr. ${d.name}`}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#6B7280]">
              Attributing the bill calculates the patient count and revenue earned by this doctor, visible in their portal and clinic reports.
            </p>
          </div>
        </div>
      )}

      {/* Billable Line Items */}
      <div className="glass-panel p-5 rounded-3xl border border-[#E4E4E7] space-y-4 shadow-2xs">
        <div className="flex items-center justify-between pb-2 border-b border-[#E4E4E7]">
          <span className="text-sm font-extrabold text-[#1C1C1E] uppercase tracking-wider flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2A5CAA]" />
            <span>Billable Items &amp; Procedures</span>
          </span>
          <button
            type="button"
            onClick={addLineItem}
            className="text-xs font-bold text-[#2A5CAA] hover:underline flex items-center gap-1.5 cursor-pointer bg-[#EBF2FC] px-3 py-1.5 rounded-xl transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Custom Row</span>
          </button>
        </div>

        {currentPatientDues && currentPatientDues.totalDueBdt > 0 && (
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
            <p>
              <span className="font-bold">Multi-Sitting Treatment Note:</span> If today&apos;s visit is an ongoing sitting (e.g. Root Canal sitting 2/3) for the existing treatment package above, collect the sitting fee from the <strong>Collect Sitting</strong> banner above to deduct it from the treatment balance without double-charging the patient.
            </p>
          </div>
        )}

        <div className="space-y-3">
          {items.map((line, idx) => (
            <div
              key={line.id}
              className="p-3.5 bg-white rounded-2xl border border-[#E4E4E7] grid grid-cols-12 gap-3 items-center shadow-2xs"
            >
              {/* Preset selector + description */}
              <div className={`col-span-12 ${enableToothChart ? "md:col-span-5" : "md:col-span-7"} space-y-1.5`}>
                <select
                  onChange={(e) =>
                    handleSelectCatalogService(idx, e.target.value)
                  }
                  value={line.serviceId || ""}
                  className="w-full px-3 py-2 text-sm border border-[#E4E4E7] rounded-xl outline-none text-[#4B5563] bg-[#F4F4F5] font-medium"
                >
                  <option value="">-- Pick from Service Catalog --</option>
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} ({formatBdt(srv.priceBdt)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Service, consultation or item description..."
                  value={line.description}
                  onChange={(e) =>
                    updateLine(idx, { description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA]"
                />
              </div>

              {/* Tooth code - only shown when Tooth FDI Chart is enabled */}
              {enableToothChart && (
                <div className="col-span-4 md:col-span-2">
                  <label className="text-[10px] font-bold uppercase text-[#6B7280] block mb-0.5">
                    Tooth No(s)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 16, 21"
                    value={line.toothCodes.join(", ")}
                    onChange={(e) =>
                      updateLine(idx, {
                        toothCodes: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E4E4E7] rounded-xl outline-none font-mono"
                  />
                </div>
              )}

              {/* Quantity */}
              <div className="col-span-3 md:col-span-2">
                <label className="text-[10px] font-bold uppercase text-[#6B7280] block mb-0.5 text-center">
                  Qty
                </label>
                <input
                  type="number"
                  min={1}
                  value={line.quantity || 1}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    updateLine(idx, { quantity: isNaN(parsed) || parsed < 1 ? 1 : parsed });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E4E4E7] rounded-xl outline-none text-center font-bold font-mono"
                />
              </div>

              {/* Unit Price */}
              <div className="col-span-3 md:col-span-2">
                <label className="text-[10px] font-bold uppercase text-[#6B7280] block mb-0.5">
                  Price (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Price (৳)"
                  value={line.unitPriceBdt !== undefined && line.unitPriceBdt !== null ? line.unitPriceBdt : ""}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    updateLine(idx, { unitPriceBdt: isNaN(parsed) ? 0 : Math.max(0, parsed) });
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#E4E4E7] rounded-xl outline-none font-black font-mono"
                />
              </div>

              {/* Delete button */}
              <div className="col-span-2 md:col-span-1 text-right pt-3">
                <button
                  type="button"
                  onClick={() => removeLineItem(idx)}
                  disabled={items.length <= 1}
                  className="p-2 text-[#6B7280] hover:text-[#FF453A] disabled:opacity-30 transition rounded-lg hover:bg-rose-50 cursor-pointer"
                  title="Remove row"
                >
                  <Trash2 className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Calculations & Settlement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Settlement Mode & Payment Details */}
        <div className="glass-panel p-5 rounded-3xl border border-[#E4E4E7] space-y-4 shadow-2xs">
          <span className="text-sm font-extrabold text-[#1C1C1E] uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#2A5CAA]" />
            <span>Settlement / Payment Status</span>
          </span>

          {/* 3 Quick Settlement Options */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSettlementMode("full")}
              className={`p-3 rounded-2xl text-center border-2 transition cursor-pointer ${
                settlementMode === "full"
                  ? "bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs"
                  : "bg-white border-[#E4E4E7] text-[#4B5563] hover:bg-[#F4F4F5]"
              }`}
            >
              <span className="block font-black text-sm">Full Paid</span>
              <span className="text-xs font-mono font-bold mt-0.5 block">{formatBdt(totalBdt)}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettlementMode("partial");
                if (customAdvance <= 0 || customAdvance >= totalBdt) {
                  setCustomAdvance(Math.round(totalBdt / 2));
                }
              }}
              className={`p-3 rounded-2xl text-center border-2 transition cursor-pointer ${
                settlementMode === "partial"
                  ? "bg-amber-50 border-amber-500 text-amber-800 shadow-xs"
                  : "bg-white border-[#E4E4E7] text-[#4B5563] hover:bg-[#F4F4F5]"
              }`}
            >
              <span className="block font-black text-sm">Partial</span>
              <span className="text-xs font-mono font-bold mt-0.5 block">
                {customAdvance > 0 && settlementMode === "partial"
                  ? formatBdt(customAdvance)
                  : "Custom Amount"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettlementMode("due")}
              className={`p-3 rounded-2xl text-center border-2 transition cursor-pointer ${
                settlementMode === "due"
                  ? "bg-rose-50 border-rose-500 text-rose-800 shadow-xs"
                  : "bg-white border-[#E4E4E7] text-[#4B5563] hover:bg-[#F4F4F5]"
              }`}
            >
              <span className="block font-black text-sm">Full Due</span>
              <span className="text-xs font-bold mt-0.5 block">৳0 Now</span>
            </button>
          </div>

          <div className="space-y-3 pt-1">
            {settlementMode === "partial" && (
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-900">
                    Partial Amount Paid Today (৳)
                  </label>
                  <span className="text-[11px] font-semibold text-amber-700">
                    Total: {formatBdt(totalBdt)}
                  </span>
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-[#6B7280]">
                    ৳
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={totalBdt}
                    value={customAdvance || ""}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCustomAdvance(Math.max(0, Math.min(totalBdt, val)));
                    }}
                    placeholder="Enter custom paid amount"
                    className="w-full pl-8 pr-3.5 py-2.5 text-base font-black border border-amber-300 rounded-xl outline-none focus:border-[#2A5CAA] bg-white font-mono shadow-2xs"
                  />
                </div>

                {/* Quick Preset Percentage Chips */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider mr-1">
                    Quick:
                  </span>
                  {[
                    { label: "25%", pct: 0.25 },
                    { label: "50%", pct: 0.5 },
                    { label: "75%", pct: 0.75 },
                  ].map((preset) => {
                    const presetAmount = Math.round(totalBdt * preset.pct);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCustomAdvance(presetAmount)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                          customAdvance === presetAmount
                            ? "bg-amber-500 text-white border-amber-500 shadow-2xs"
                            : "bg-white text-amber-900 border-amber-200 hover:bg-amber-100/70"
                        }`}
                      >
                        {preset.label} ({formatBdt(presetAmount)})
                      </button>
                    );
                  })}
                </div>

                {/* Live Due Breakdown */}
                <div className="flex items-center justify-between text-xs font-bold pt-1 border-t border-amber-200/80">
                  <span className="text-emerald-700">
                    Paid Now: {formatBdt(customAdvance || 0)}
                  </span>
                  <span className="text-rose-600">
                    Due Later: {formatBdt(Math.max(0, totalBdt - (customAdvance || 0)))}
                  </span>
                </div>
              </div>
            )}

            {advanceAmount > 0 && (
              <>
                <div>
                  <label className="text-xs font-bold text-[#4B5563] block mb-1">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(["cash", "bkash", "nagad", "card"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAdvanceMethod(m)}
                        className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition cursor-pointer ${
                          advanceMethod === m
                            ? "bg-[#2A5CAA] border-[#2A5CAA] text-white shadow-2xs"
                            : "bg-white border-[#E4E4E7] text-[#4B5563] hover:bg-[#F4F4F5]"
                        }`}
                      >
                        {formatPaymentMethod(m)}
                      </button>
                    ))}
                  </div>
                </div>

                {advanceMethod !== "cash" && (
                  <div>
                    <label className="text-xs font-bold text-[#4B5563] block mb-1">
                      Transaction ID / Reference
                    </label>
                    <input
                      type="text"
                      value={advanceRef}
                      onChange={(e) => setAdvanceRef(e.target.value)}
                      placeholder="e.g. 8G7231KL"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#E4E4E7] rounded-xl outline-none bg-white font-mono"
                    />
                  </div>
                )}
              </>
            )}

            {settlementMode === "due" && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                <span className="font-bold block">✓ Mark Invoice as Outstanding Due</span>
                <p>
                  No payment will be recorded today. The full <strong>{formatBdt(totalBdt)}</strong> will be tracked under Outstanding Dues.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Totals Summary */}
        <div className="glass-panel p-5 rounded-3xl border border-[#E4E4E7] space-y-3 flex flex-col justify-between shadow-2xs">
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-[#4B5563]">
              <span>Subtotal:</span>
              <span className="font-bold text-[#1C1C1E]">
                {formatBdt(subtotalBdt)}
              </span>
            </div>

            <div className="flex justify-between items-center text-[#4B5563]">
              <span>Discount (৳):</span>
              <input
                type="number"
                min={0}
                max={subtotalBdt}
                value={discountBdt || ""}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDiscountBdt(isNaN(val) ? 0 : Math.max(0, Math.min(subtotalBdt, val)));
                }}
                placeholder="0"
                className="w-28 px-3 py-1.5 text-sm border border-[#E4E4E7] rounded-xl outline-none text-right font-bold font-mono"
              />
            </div>

            <div className="flex justify-between text-base font-extrabold text-[#1C1C1E] pt-3 border-t border-[#E4E4E7]">
              <span>Total Payable:</span>
              <span className="text-[#2A5CAA] text-xl font-black">
                {formatBdt(totalBdt)}
              </span>
            </div>

            <div className="flex justify-between text-sm font-bold text-[#30D158]">
              <span>Paid Today:</span>
              <span>{advanceAmount > 0 ? `- ${formatBdt(advanceAmount)}` : "৳0"}</span>
            </div>

            <div className="flex justify-between text-sm font-extrabold text-[#FF453A] pt-1.5 border-t border-[#E4E4E7]">
              <span>Remaining Due:</span>
              <span>{formatBdt(Math.max(0, totalBdt - advanceAmount))}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={
              isSubmitting ||
              !selectedPatient ||
              subtotalBdt <= 0 ||
              items.some((i) => i.unitPriceBdt < 0 || i.quantity < 1)
            }
            className="w-full py-4 rounded-2xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white font-black text-sm sm:text-base shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Check className="w-5 h-5 stroke-[2.5]" />
            )}
            <span>Generate &amp; Finalize Invoice</span>
          </button>
        </div>
      </div>
    </div>
  );
}
