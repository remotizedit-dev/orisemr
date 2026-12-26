"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ALLERGY_FLAGS, MEDICAL_CONDITIONS } from "@/lib/clinical-flags";
import {
  checkDuplicatePhoneAction,
  registerPatientAction,
  getTenantDoctorsAction,
} from "../actions";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  Phone,
  Plus,
  User,
  UserPlus,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { normalizeBdPhone } from "@/lib/utils";

export default function NewPatientPage() {
  const router = useRouter();
  const [cardNumber, setCardNumber] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [approxAge, setApproxAge] = useState<string>("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [bloodGroup, setBloodGroup] = useState<string>("");
  const [address, setAddress] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");

  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [allergyNotes, setAllergyNotes] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [assignedDoctorId, setAssignedDoctorId] = useState<string>("");
  const [doctors, setDoctors] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    getTenantDoctorsAction()
      .then(setDoctors)
      .catch(() => { });
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMode, setSubmitMode] = useState<"profile" | "rx">("profile");
  const [duplicateWarning, setDuplicateWarning] = useState<{
    id: string;
    name: string;
    cardNumber: string;
  } | null>(null);

  const toggleCondition = (cond: string) => {
    if (selectedConditions.includes(cond)) {
      setSelectedConditions(selectedConditions.filter((c) => c !== cond));
    } else {
      setSelectedConditions([...selectedConditions, cond]);
    }
  };

  const toggleAllergy = (flag: string) => {
    if (selectedAllergies.includes(flag)) {
      setSelectedAllergies(selectedAllergies.filter((a) => a !== flag));
    } else {
      setSelectedAllergies([...selectedAllergies, flag]);
    }
  };

  const handlePhoneBlur = async () => {
    if (!phone) return;
    try {
      const match = await checkDuplicatePhoneAction(phone);
      if (match) {
        setDuplicateWarning(match);
      } else {
        setDuplicateWarning(null);
      }
    } catch { }
  };

  const submitPatient = async (destination: "profile" | "rx") => {
    if (!name || !phone) {
      toast.error("Please enter patient name and mobile number");
      return;
    }

    const normalizedPhone = normalizeBdPhone(phone);
    if (!normalizedPhone) {
      toast.error("Please enter a valid 11-digit Bangladeshi phone number (e.g. 017XXXXXXXX)");
      return;
    }

    setSubmitMode(destination);
    setIsSubmitting(true);
    try {
      const res = await registerPatientAction({
        cardNumber: cardNumber || undefined,
        name: name.trim(),
        phone: normalizedPhone,
        email: email.trim() || undefined,
        approxAge: approxAge ? parseInt(approxAge, 10) : undefined,
        gender,
        bloodGroup: bloodGroup || undefined,
        address: address.trim() || undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        medicalConditions: selectedConditions,
        allergyFlags: selectedAllergies,
        allergyNotes: allergyNotes.trim() || undefined,
        medicalNotes: medicalNotes.trim() || undefined,
        assignedDoctorId: assignedDoctorId || undefined,
      });
      toast.success("Patient registered successfully!");
      if (res?.emailDispatched) {
        toast.info("Welcome details and card registration email are being sent in the background.");
      }
      if (res?.patientId) {
        if (destination === "rx") {
          router.push(`/app/prescriptions/new?patientId=${res.patientId}`);
        } else {
          router.push(`/app/patients/${res.patientId}`);
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to register patient");
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPatient("profile");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/app/patients"
          className="p-2 rounded-xl bg-white border border-[#E4E4E7] text-[#6B7280] hover:text-[#1C1C1E] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold text-[#1C1C1E] tracking-tight">
            Register Patient
          </h1>
          <p className="text-sm text-[#6B7280]">
            Scan pre-printed card or auto-generate a new card number.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card Number & Identity */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E4E4E7]">
            <CreditCard className="w-4 h-4 text-[#2A5CAA]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
              1. Card Number &amp; Contact
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Card Number (Scan hardware barcode or leave blank to auto-generate)
              </label>
              <input
                type="text"
                data-scan-target="true"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="Scan or type 10–16 digit card barcode (e.g. 1000000001)..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#2A5CAA]/60 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E8EEF7]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Md. Rafiqul Islam"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Mobile Number (01XXXXXXXXX) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onBlur={handlePhoneBlur}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01712345678"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm font-mono focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            {/* Duplicate Phone Warning */}
            {duplicateWarning && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-[#FFF7EB] border border-[#FF9F0A]/30 text-xs flex items-center justify-between text-[#1C1C1E]">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#FF9F0A] shrink-0" />
                  <span>
                    This phone number is already registered to{" "}
                    <strong>{duplicateWarning.name}</strong> (Card:{" "}
                    {duplicateWarning.cardNumber}).
                  </span>
                </div>
                <Link
                  href={`/app/patients/${duplicateWarning.id}`}
                  className="text-xs font-bold text-[#2A5CAA] hover:underline flex items-center gap-1 shrink-0 ml-2"
                >
                  <span>Open Existing Patient</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com (for card & appointment emails)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-[#2A5CAA]" />
                <span>Assigned Attending Dentist</span>
              </label>
              <select
                value={assignedDoctorId}
                onChange={(e) => setAssignedDoctorId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none focus:border-[#2A5CAA]"
              >
                <option value="">Auto-assign or General Chamber</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                  Approx. Age
                </label>
                <input
                  type="number"
                  value={approxAge}
                  onChange={(e) => setApproxAge(e.target.value)}
                  placeholder="32"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                  Gender *
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
              >
                <option value="">Unknown / Not Tested</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C1C1E] mb-1">
                Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, Road, Area, City"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] bg-white text-sm focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Clinical Alerts (Allergies in Red, Conditions in Amber) */}
        <div className="glass-panel p-6 rounded-2xl border border-[#E4E4E7] space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E4E4E7]">
            <AlertCircle className="w-4 h-4 text-[#FF453A]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
              2. Clinical Alerts &amp; Safety
            </h2>
          </div>

          {/* Allergy Flags in Red */}
          <div>
            <label className="block text-xs font-bold text-[#FF453A] uppercase tracking-wider mb-2">
              Drug Allergy Flags (Triggers Automated Safety Block):
            </label>
            <div className="flex flex-wrap gap-2">
              {ALLERGY_FLAGS.map((flag) => {
                const active = selectedAllergies.includes(flag);
                return (
                  <button
                    key={flag}
                    type="button"
                    onClick={() => toggleAllergy(flag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${active
                        ? "bg-[#FF453A] text-white border-[#FF453A] shadow-xs"
                        : "bg-white text-[#1C1C1E] border-[#E4E4E7] hover:border-[#FF453A]/50"
                      }`}
                  >
                    {active && "✓ "}
                    {flag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Medical Conditions in Amber */}
          <div className="pt-2">
            <label className="block text-xs font-bold text-[#FF9F0A] uppercase tracking-wider mb-2">
              Medical Conditions (Displayed on Doctor Header):
            </label>
            <div className="flex flex-wrap gap-2">
              {MEDICAL_CONDITIONS.map((cond) => {
                const active = selectedConditions.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => toggleCondition(cond)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${active
                        ? "bg-[#FF9F0A] text-white border-[#FF9F0A] shadow-xs"
                        : "bg-white text-[#1C1C1E] border-[#E4E4E7] hover:border-[#FF9F0A]/50"
                      }`}
                  >
                    {active && "✓ "}
                    {cond}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Submit Buttons: Open Profile OR Immediately Write Digital Rx */}
        <div className="pt-2 pb-12 sm:pb-16 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-5 rounded-xl bg-white hover:bg-[#F4F4F5] text-[#1C1C1E] border border-[#CBD5E1] font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting && submitMode === "profile" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#2A5CAA]" />
                <span>Registering Patient...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4 text-[#2A5CAA]" />
                <span>Register &amp; Open Profile</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => submitPatient("rx")}
            className="w-full py-3.5 px-5 rounded-xl bg-[#2A5CAA] hover:bg-[#224b8c] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#2A5CAA]/25 transition disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting && submitMode === "rx" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Opening Digital Rx...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                <span>Register &amp; Write Digital Rx →</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
