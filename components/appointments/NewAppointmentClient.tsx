"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Clock,
  User,
  Search,
  Check,
  AlertTriangle,
  Plus,
  ArrowLeft,
  Loader2,
  Stethoscope,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatBdt, formatDhakaTime, formatDhakaDate } from "@/lib/utils";
import {
  getStaffSlotsAction,
  createStaffAppointmentAction,
  searchPatientsForBookingAction,
} from "@/app/(tenant)/app/appointments/actions";
import { QuickRegisterPatientModal } from "@/components/patients/QuickRegisterPatientModal";
import { getSpecialtyDefinition } from "@/lib/specialties";

interface Doctor {
  id: string;
  name: string;
}

interface Service {
  id: string;
  name: string;
  durationMinutes: number;
  priceBdt: number;
  category: string;
}

interface Chair {
  id: string;
  name: string;
}

interface Props {
  doctors: Doctor[];
  services: Service[];
  chairs: Chair[];
  initialPatientId?: string;
  initialPatientName?: string;
  initialPatientCard?: string;
  initialServices?: string[];
  initialSlots?: {
    time: string;
    displayTime: string;
    startTime: string;
    endTime: string;
    doctorId: string;
  }[];
  specialty?: string | null;
  enableChairManagement?: boolean;
}

interface PatientMatch {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  cardNumber: string;
}

export default function NewAppointmentClient({
  doctors,
  services,
  chairs,
  initialPatientId,
  initialPatientName,
  initialPatientCard,
  initialServices,
  initialSlots,
  specialty = "dental",
  enableChairManagement = true,
}: Props) {
  const router = useRouter();
  const specDef = getSpecialtyDefinition(specialty);

  // Patient state
  const [patientQuery, setPatientQuery] = useState(initialPatientName || "");
  const [patientResults, setPatientResults] = useState<PatientMatch[]>([]);
  const [isSearchingPatient, setIsSearchingPatient] = useState(false);
  const [patientEmail, setPatientEmail] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientMatch | null>(
    initialPatientId
      ? {
        id: initialPatientId,
        name: initialPatientName || "",
        phone: "",
        cardNumber: initialPatientCard || "",
      }
      : null
  );
  const [isQuickRegisterOpen, setIsQuickRegisterOpen] = useState(false);

  // Booking details
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("any");
  const [selectedChairId, setSelectedChairId] = useState<string>("");
  const [selectedServices, setSelectedServices] = useState<string[]>(initialServices || []);
  const [procedureSearchQuery, setProcedureSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  });
  const [notes, setNotes] = useState("");

  // Slots state
  const [availableSlots, setAvailableSlots] = useState<
    {
      time: string;
      displayTime: string;
      startTime: string;
      endTime: string;
      doctorId: string;
    }[]
  >(initialSlots || []);
  const isInitialMountRef = useRef(true);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{
    startTime: string;
    endTime: string;
    doctorId: string;
  } | null>(null);

  // Overbooking override
  const [isOverbookingModalOpen, setIsOverbookingModalOpen] = useState(false);
  const [customStartTime, setCustomStartTime] = useState("10:00");
  const [customEndTime, setCustomEndTime] = useState("10:30");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check-in immediately toggle (for today's bookings)
  const todayDhakaStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [checkInImmediately, setCheckInImmediately] = useState(false);

  // Total Duration
  const totalDuration = services
    .filter((s) => selectedServices.includes(s.id))
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const filteredServices = useMemo(() => {
    if (!procedureSearchQuery.trim()) return services;
    const q = procedureSearchQuery.toLowerCase().trim();
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.category && s.category.toLowerCase().includes(q))
    );
  }, [services, procedureSearchQuery]);

  // Search patients debounced
  useEffect(() => {
    if (!patientQuery || selectedPatient) {
      setPatientResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingPatient(true);
      try {
        const res = await searchPatientsForBookingAction(patientQuery);
        setPatientResults(res);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearchingPatient(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [patientQuery, selectedPatient]);

  // Auto fetch slots when date, doctor, or services change
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      if (initialSlots && initialSlots.length > 0) {
        return;
      }
    }

    if (totalDuration > 0 && selectedDate) {
      loadSlots();
    } else {
      setAvailableSlots([]);
      setSelectedSlot(null);
    }
  }, [selectedDate, selectedDoctorId, selectedServices]);

  async function loadSlots() {
    setIsLoadingSlots(true);
    setSelectedSlot(null);
    try {
      const res = await getStaffSlotsAction({
        dateStr: selectedDate,
        durationMinutes: totalDuration,
        doctorId: selectedDoctorId,
      });
      setAvailableSlots(res.slots || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load slots");
    } finally {
      setIsLoadingSlots(false);
    }
  }

  function toggleService(serviceId: string) {
    if (selectedServices.includes(serviceId)) {
      setSelectedServices(selectedServices.filter((id) => id !== serviceId));
    } else {
      setSelectedServices([...selectedServices, serviceId]);
    }
  }

  async function handleBook(isOverbooked: boolean = false) {
    if (!selectedPatient) {
      toast.error("Please select a patient");
      return;
    }
    if (selectedServices.length === 0) {
      toast.error("Please select at least one dental service");
      return;
    }

    let startTime = selectedSlot?.startTime;
    let endTime = selectedSlot?.endTime;
    let docId = selectedSlot?.doctorId;

    // Issue N3: When 'Check-in now' is ticked for today, book from current time without needing a free slot
    if (!selectedSlot && checkInImmediately && selectedDate === todayDhakaStr) {
      const now = new Date();
      const durationMs = (totalDuration > 0 ? totalDuration : 30) * 60000;
      startTime = now.toISOString();
      endTime = new Date(now.getTime() + durationMs).toISOString();
      docId = selectedDoctorId === "any" ? (doctors[0]?.id || "") : selectedDoctorId;
      isOverbooked = true;
    }

    if (isOverbooked && (!startTime || !endTime)) {
      // Use custom time on selected date in Asia/Dhaka (+06:00)
      const sDate = new Date(`${selectedDate}T${customStartTime}:00+06:00`);
      const eDate = new Date(`${selectedDate}T${customEndTime}:00+06:00`);

      startTime = sDate.toISOString();
      endTime = eDate.toISOString();
      docId = selectedDoctorId === "any" ? doctors[0]?.id : selectedDoctorId;
    }

    if (!startTime || !endTime || !docId) {
      toast.error("Please pick an available slot or tick Check-in now");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await createStaffAppointmentAction({
        patientId: selectedPatient.id,
        doctorId: docId,
        chairId: selectedChairId || undefined,
        dateStr: selectedDate,
        startTime,
        endTime,
        serviceIds: selectedServices,
        patientEmail: patientEmail.trim() || undefined,
        isOverbooked,
        notes,
        checkInImmediately: selectedDate === todayDhakaStr && checkInImmediately,
      });

      if (res.error === "OVERLAP" || res.error === "OUTSIDE_HOURS") {
        setIsOverbookingModalOpen(true);
        toast.warning(res.message || "Time is outside doctor working hours. Use Overbook Override to proceed.");
        return;
      }

      const token = (res as any)?.serialCode || (res.serialNo ? `#${res.serialNo}` : "");
      if (token) {
        toast.success(`Appointment booked & patient checked in! Token ${token}`);
      } else {
        toast.success("Appointment successfully scheduled!");
      }
      if ((res as any)?.smsResult?.outOfBalance) {
        toast.warning(
          (res as any).smsResult.error ||
            "Out of SMS balance: Appointment confirmation SMS was not sent."
        );
      } else if ((res as any)?.smsResult?.sent) {
        toast.info(`Appointment SMS sent (${(res as any).smsResult.remaining} SMS left)`);
      }
      if (patientEmail.trim()) {
        toast.info(`Confirmation email sent to ${patientEmail.trim()}`);
      }
      router.push(`/app/appointments?date=${selectedDate}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to book appointment");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/app/appointments"
            className="p-2 rounded-xl bg-white border border-[#E4E4E7] text-[#6B7280] hover:text-[#1C1C1E] transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-[#1C1C1E] tracking-tight">
              Schedule Appointment
            </h1>
            <p className="text-xs text-[#6B7280]">
              Slot calculation engine with double-booking prevention &amp; overbooking override.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Patient & Services */}
        <div className="md:col-span-2 space-y-5">
          {/* Step 1: Select Patient */}
          <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C1C1E] uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#2A5CAA]" />
                <span>1. Select Patient</span>
              </span>
              <button
                type="button"
                onClick={() => setIsQuickRegisterOpen(true)}
                className="text-xs font-bold text-[#2A5CAA] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Quick Register New</span>
              </button>
            </div>

            {selectedPatient ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-[#EBF2FC] border border-[#2A5CAA]/20 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-sm text-[#1C1C1E] block">
                      {selectedPatient.name}
                    </span>
                    <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                      <span className="font-mono">{selectedPatient.cardNumber}</span>
                      {selectedPatient.phone && <span>• {selectedPatient.phone}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedPatient(null);
                      setPatientQuery("");
                      setPatientEmail("");
                    }}
                    className="px-2.5 py-1 text-xs font-semibold text-[#FF453A] hover:bg-white rounded-lg transition cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                    Patient Email Address (Optional — send booking confirmation email)
                  </label>
                  <input
                    type="email"
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    placeholder="patient@example.com (over call or in-clinic confirmation)"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA]"
                  />
                </div>
              </div>
            ) : (
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-[#A1A1AA]" />
                <input
                  type="text"
                  placeholder="Search by name, 01XXXXXXXXX phone, or card number..."
                  value={patientQuery}
                  onChange={(e) => setPatientQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-white border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA]"
                />
                {isSearchingPatient && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin absolute right-3 top-3 text-[#6B7280]" />
                )}

                {patientResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-12 bg-white rounded-xl shadow-xl border border-[#E4E4E7] z-20 max-h-52 overflow-y-auto divide-y divide-[#E4E4E7]">
                    {patientResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedPatient(p);
                          setPatientQuery(p.name);
                          setPatientEmail(p.email || "");
                          setPatientResults([]);
                        }}
                        className="w-full p-2.5 text-left hover:bg-[#F4F4F5] transition flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-xs text-[#1C1C1E] block">
                            {p.name}
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            {p.phone}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#2A5CAA] bg-[#EBF2FC] px-2 py-0.5 rounded-md">
                          {p.cardNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Select Services */}
          <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C1C1E] uppercase tracking-wider flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-[#2A5CAA]" />
                <span>2. Select {specDef.servicePluralLabel}</span>
              </span>
              <span className="text-xs font-semibold text-[#6B7280]">
                Duration:{" "}
                <strong className="text-[#1C1C1E]">{totalDuration} mins</strong>
              </span>
            </div>

            {/* Quick Procedure Search Bar */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={procedureSearchQuery}
                onChange={(e) => setProcedureSearchQuery(e.target.value)}
                placeholder="Search services or consultations by name..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-[#E4E4E7] rounded-xl text-[#1C1C1E] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/20 transition"
              />
              {procedureSearchQuery && (
                <button
                  type="button"
                  onClick={() => setProcedureSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#1C1C1E] p-1 rounded-full cursor-pointer transition"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {filteredServices.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B7280]">
                No services match &quot;{procedureSearchQuery}&quot;
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {filteredServices.map((s) => {
                  const isSelected = selectedServices.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s.id)}
                      className={`p-2.5 rounded-xl border text-left transition flex items-start justify-between cursor-pointer ${isSelected
                          ? "bg-[#EBF2FC] border-[#2A5CAA] text-[#1C1C1E]"
                          : "bg-white border-[#E4E4E7] hover:border-[#2A5CAA]/40 text-[#6B7280]"
                        }`}
                    >
                      <div>
                        <span className="font-bold text-xs block text-[#1C1C1E]">
                          {s.name}
                        </span>
                        <span className="text-[10px] text-[#6B7280]">
                          {s.durationMinutes} mins
                        </span>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[#2A5CAA] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 3: Available Slots */}
          <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C1C1E] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2A5CAA]" />
                <span>3. Select Time Slot</span>
              </span>
              <button
                type="button"
                onClick={() => setIsOverbookingModalOpen(true)}
                className="text-xs font-semibold text-[#FF9F0A] hover:underline flex items-center gap-1"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Overbook Slot</span>
              </button>
            </div>

            {totalDuration === 0 ? (
              <p className="text-xs text-[#6B7280] py-4 text-center">
                Please select at least one procedure above to calculate available slots.
              </p>
            ) : isLoadingSlots ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#2A5CAA]" />
                <span className="text-xs text-[#6B7280]">
                  Calculating non-overlapping doctor windows...
                </span>
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-[#FF453A] font-semibold">
                  No consecutive {totalDuration}-minute slots available on this date.
                </p>
                {checkInImmediately && selectedDate === todayDhakaStr ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold text-left flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Walk-in Check-in Ready</span>
                      <span className="text-[11px] font-normal text-amber-800">
                        Since &apos;Check-in to Waiting Lounge immediately&apos; is selected, you can book right now from current time without needing a free schedule slot.
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsOverbookingModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#FFF7EB] text-[#FF9F0A] text-xs font-bold hover:bg-[#FFEECB] transition cursor-pointer"
                  >
                    Force Overbook with Custom Time
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
                {availableSlots.map((slot) => {
                  const isSelected =
                    selectedSlot?.startTime === slot.startTime &&
                    selectedSlot?.doctorId === slot.doctorId;

                  return (
                    <button
                      key={`${slot.startTime}-${slot.doctorId}`}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`p-2 rounded-xl border text-center transition ${isSelected
                          ? "bg-[#2A5CAA] text-white border-[#2A5CAA] shadow-xs"
                          : "bg-white border-[#E4E4E7] hover:border-[#2A5CAA] text-[#1C1C1E]"
                        }`}
                    >
                      <span className="font-extrabold text-xs block">
                        {slot.displayTime}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Preferences & Summary */}
        <div className="space-y-5">
          <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-4">
            <h3 className="text-xs font-bold text-[#1C1C1E] uppercase tracking-wider">
              Booking Preferences
            </h3>

            {/* Date Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6B7280]">
                Appointment Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA] bg-white"
              />
            </div>

            {/* Doctor Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6B7280]">
                Attending {specialty === "dental" ? "Dentist" : "Doctor"}
              </label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA] bg-white"
              >
                <option value="any">
                  Any Available {specialty === "dental" ? "Dentist" : "Doctor"} (Auto)
                </option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Chair / Room Picker - shown only when Chair Management is active */}
            {enableChairManagement && chairs.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#6B7280]">
                  {specDef.unitLabel}
                </label>
                <select
                  value={selectedChairId}
                  onChange={(e) => setSelectedChairId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA] bg-white"
                >
                  <option value="">Auto Assign / Any {specDef.unitLabel}</option>
                  {chairs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6B7280]">
                Staff Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Special medical conditions, requested tools, etc."
                className="w-full px-3 py-2 text-xs border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA] bg-white"
              />
            </div>

            {/* Selected Slot Display Card */}
            <div className="pt-2">
              {selectedSlot ? (
                <div className="p-3.5 rounded-2xl bg-[#EBF2FC] border-2 border-[#2A5CAA] shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#2A5CAA] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Selected Slot</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#2A5CAA] text-white text-[11px] font-black font-mono">
                      {formatDhakaTime(selectedSlot.startTime)}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-[#1C1C1E] flex items-center justify-between pt-0.5">
                    <span className="font-mono">{formatDhakaTime(selectedSlot.startTime)} - {formatDhakaTime(selectedSlot.endTime)}</span>
                    <span className="text-xs text-[#6B7280] font-semibold">{totalDuration} mins</span>
                  </div>
                  <p className="text-[11px] text-[#4B5563] pt-0.5">
                    Date: <strong className="text-[#1C1C1E]">{formatDhakaDate(selectedSlot.startTime, "dd MMM yyyy")}</strong>
                  </p>
                </div>
              ) : isOverbookingModalOpen ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-400 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-amber-900">
                    <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Overbooking Override</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[11px] font-black font-mono">
                      {customStartTime} - {customEndTime}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 font-semibold pt-0.5">
                    Custom manual time override for {selectedDate}
                  </p>
                </div>
              ) : checkInImmediately && selectedDate === todayDhakaStr ? (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border-2 border-amber-400 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-amber-950">
                    <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>Immediate Walk-in</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[11px] font-black font-mono">
                      Current Time
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 font-medium pt-0.5">
                    Checks in immediately at reception. Auto-assigns next Daily Serial # (SL) and syncs to live TV queue.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center space-y-1">
                  <Clock className="w-4 h-4 text-[#94A3B8] mx-auto" />
                  <p className="text-xs font-bold text-[#64748B]">No Slot Selected</p>
                  <p className="text-[11px] text-[#94A3B8]">Select an available slot from the grid on the left</p>
                </div>
              )}
            </div>

            {/* Summary */}
            <div className="pt-3 border-t border-[#E4E4E7] space-y-2 text-xs">
              <div className="flex justify-between text-[#6B7280]">
                <span>Est. Duration:</span>
                <span className="font-bold text-[#1C1C1E]">
                  {totalDuration} mins
                </span>
              </div>
              <div className="flex justify-between text-[#6B7280]">
                <span>Fee / Billing:</span>
                <span className="font-semibold text-[#2A5CAA]">
                  Set by Doctor in Prescription
                </span>
              </div>
            </div>

            {/* Direct Waiting Lounge Check-in Toggle for Today's Appointments */}
            {selectedDate === todayDhakaStr && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer hover:bg-amber-100/70 transition">
                <input
                  type="checkbox"
                  checked={checkInImmediately}
                  onChange={(e) => setCheckInImmediately(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-[#2A5CAA] focus:ring-0 cursor-pointer accent-[#2A5CAA]"
                />
                <div className="flex-1">
                  <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Check-in to Waiting Lounge immediately</span>
                  </span>
                  <p className="text-[11px] text-amber-800/80 mt-0.5 leading-snug">
                    Patient is present in clinic now. Automatically allocates next Daily Serial # (SL) and syncs to live TV queue.
                  </p>
                </div>
              </label>
            )}

            {/* Book Button */}
            <button
              type="button"
              onClick={() => handleBook(false)}
              disabled={
                isSubmitting ||
                !selectedPatient ||
                selectedServices.length === 0 ||
                (!selectedSlot && !(checkInImmediately && selectedDate === todayDhakaStr))
              }
              className="w-full py-3 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white font-bold text-xs shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : checkInImmediately && selectedDate === todayDhakaStr ? (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Check-in Walk-in Immediately</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Confirm &amp; Book Appointment</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Overbooking Override Dialog Modal */}
      {isOverbookingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#FF9F0A]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Overbooking Override
              </h3>
            </div>
            <p className="text-xs text-[#6B7280]">
              You are manually scheduling an appointment outside default calculated slot windows or over an existing slot. This appointment will be marked as{" "}
              <strong className="text-[#FF453A]">overbooked</strong>.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">
                  Start Time (24h)
                </label>
                <input
                  type="time"
                  value={customStartTime}
                  onChange={(e) => setCustomStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6B7280] block mb-1">
                  End Time (24h)
                </label>
                <input
                  type="time"
                  value={customEndTime}
                  onChange={(e) => setCustomEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E4E4E7] rounded-xl outline-none focus:border-[#2A5CAA]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsOverbookingModalOpen(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#6B7280] hover:bg-[#F4F4F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOverbookingModalOpen(false);
                  handleBook(true);
                }}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-[#FF9F0A] hover:bg-[#E08B07] text-white text-xs font-bold shadow-xs transition"
              >
                Confirm Overbooking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Register Patient Pop-up Modal */}
      <QuickRegisterPatientModal
        isOpen={isQuickRegisterOpen}
        onClose={() => setIsQuickRegisterOpen(false)}
        onSuccess={(newPatient) => {
          setSelectedPatient({
            id: newPatient.id,
            name: newPatient.name,
            phone: newPatient.phone,
            cardNumber: newPatient.cardNumber,
            email: newPatient.email,
          });
          setPatientQuery(newPatient.name);
          if (newPatient.email) setPatientEmail(newPatient.email);
          setIsQuickRegisterOpen(false);
          toast.success(`Patient ${newPatient.name} registered and selected!`);
        }}
        initialName={patientQuery}
      />
    </div>
  );
}
