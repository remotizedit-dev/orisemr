"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Building2,
} from "lucide-react";
import { SPECIALTIES } from "@/lib/specialties";
import { submitDemoLead } from "@/app/actions/lead";

function WhatsAppIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.06 7.41C8.84 7.41 8.47 7.49 8.18 7.81C7.88 8.13 7.06 8.91 7.06 10.49C7.06 12.07 8.21 13.6 8.37 13.82C8.53 14.04 10.63 17.29 13.85 18.68C14.62 19.01 15.22 19.21 15.69 19.36C16.46 19.6 17.16 19.57 17.72 19.48C18.34 19.39 19.63 18.7 19.9 17.94C20.17 17.18 20.17 16.52 20.09 16.39C20.01 16.26 19.79 16.18 19.46 16.02C19.13 15.86 17.5 15.05 17.2 14.94C16.9 14.83 16.68 14.78 16.46 15.11C16.24 15.44 15.61 16.18 15.42 16.39C15.23 16.61 15.04 16.64 14.71 16.48C14.38 16.32 13.32 15.97 12.06 14.85C11.08 13.98 10.42 12.9 10.23 12.57C10.04 12.24 10.21 12.06 10.37 11.9C10.52 11.76 10.7 11.52 10.87 11.33C11.04 11.14 11.1 11 11.21 10.78C11.32 10.56 11.27 10.37 11.19 10.21C11.11 10.05 10.45 8.42 10.17 7.76C9.9 7.12 9.63 7.21 9.42 7.2C9.23 7.2 9.01 7.2 8.79 7.2L9.06 7.41Z" />
    </svg>
  );
}

export default function DemoBookingClient() {
  const [lang, setLang] = useState<"bn" | "en">("bn");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [chamberName, setChamberName] = useState("");
  const [specialty, setSpecialty] = useState("general_practice");
  const [chamberArea, setChamberArea] = useState("");
  const [preferredTime, setPreferredTime] = useState("Anytime");
  const [notes, setNotes] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const [utmParams, setUtmParams] = useState<{
    source?: string;
    campaign?: string;
    medium?: string;
  }>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      setUtmParams({
        source: sp.get("utm_source") || undefined,
        campaign: sp.get("utm_campaign") || undefined,
        medium: sp.get("utm_medium") || undefined,
      });
    }
  }, []);

  const handleWhatsAppDirect = () => {
    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      try {
        window.fbq("track", "Contact", {
          content_name: "Oris EMR Booking Page WhatsApp",
        });
      } catch {
        // Safe ignore
      }
    }
    const msg = encodeURIComponent("Oris EMR ফ্রি লাইভ ডেমো দেখতে চাই।");
    window.open(`https://wa.me/8801920709034?text=${msg}`, "_blank");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!name.trim()) {
      setErrorMsg(
        lang === "bn"
          ? "অনুগ্রহ করে আপনার নাম লিখুন।"
          : "Please enter your name."
      );
      return;
    }

    if (!phone.trim() || phone.trim().length < 8) {
      setErrorMsg(
        lang === "bn"
          ? "অনুগ্রহ করে একটি সঠিক মোবাইল নম্বর লিখুন।"
          : "Please enter a valid phone number."
      );
      return;
    }

    startTransition(async () => {
      const res = await submitDemoLead({
        name,
        phone,
        email,
        chamberName,
        specialty,
        chamberArea,
        preferredTime,
        notes,
        source: "booking_page",
        utmSource: utmParams.source,
        utmCampaign: utmParams.campaign,
        utmMedium: utmParams.medium,
      });

      if (res.success) {
        setSubmitted(true);
        if (typeof window !== "undefined" && typeof window.fbq === "function") {
          try {
            window.fbq("track", "Lead", {
              content_name: "Oris EMR Demo Booking Form",
              content_category: specialty,
            });
          } catch {
            // Safe ignore
          }
        }
      } else {
        setErrorMsg(res.message);
      }
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFFFF] via-[#F8FAFC] to-[#EFF6FF]/50 text-[#1C1C1E] flex flex-col justify-between font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E4E4E7] px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 hover:opacity-90 transition"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2A5CAA] to-[#1C3E75] flex items-center justify-center text-white shadow-sm">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold tracking-tight text-[#1C1C1E]">
                  Oris <span className="text-[#2A5CAA]">EMR</span>
                </span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#E8EEF7] text-[#2A5CAA] border border-[#2A5CAA]/20">
                  PRO
                </span>
              </div>
              <span className="block text-[10px] text-[#6B7280] font-medium">
                Complete Doctor &amp; Clinic EMR
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4B5563] hover:text-[#1C1C1E] hover:bg-[#F1F5F9] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === "bn" ? "হোমপেজ" : "Back to Home"}</span>
            </Link>

            <button
              type="button"
              onClick={() => setLang(lang === "bn" ? "en" : "bn")}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-[#4B5563] hover:bg-[#F1F5F9] transition cursor-pointer"
            >
              {lang === "bn" ? "ENG" : "বাংলা"}
            </button>

            <button
              type="button"
              onClick={handleWhatsAppDirect}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs shadow-sm transition cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4 fill-white" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-10 sm:py-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Demo Benefits & Offer */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EEF7] border border-[#2A5CAA]/20 text-[#2A5CAA] text-xs font-bold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === "bn"
                    ? "১৫ মিনিটে লাইভ ডেমো ও সেটআপ"
                    : "15-Minute Free Live Walkthrough"}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#1C1C1E] tracking-tight leading-tight">
                {lang === "bn"
                  ? "আপনার চেম্বারের জন্য ফ্রি লাইভ ডেমো বুক করুন"
                  : "Book a Free Live Demo for Your Chamber"}
              </h1>

              <p className="mt-3 text-sm sm:text-base text-[#4B5563] leading-relaxed">
                {lang === "bn"
                  ? "ফর্মটি পূরণ করলে আমাদের অনবোর্ডিং টিম আপনার সুবিধাজনক সময়ে কল করে আপনার স্পেশালিটি অনুযায়ী সম্পূর্ণ সফটওয়্যারটি দেখিয়ে দেবে।"
                  : "Fill out your details and our onboarding team will call at your preferred time to demonstrate Oris EMR tailored to your medical specialty."}
              </p>
            </div>

            {/* Special Offer Highlight */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FEF3C7] via-[#FFFBEB] to-[#FEF3C7] border border-amber-300/80 text-amber-950 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-1">
                {lang === "bn" ? "স্পেশাল অনবোর্ডিং অফার" : "Special Onboarding Offer"}
              </div>
              <div className="text-base font-black">
                {lang === "bn"
                  ? "৩ মাস ফ্রি! মাত্র ২,০০০ টাকায় ৪ মাস।"
                  : "3 Months Free! Get 4 Months for BDT 2,000."}
              </div>
              <div className="text-xs text-amber-800 mt-0.5">
                {lang === "bn"
                  ? "৪ মাস পর মাসিক ২,০০০ টাকা। কোনো লুকানো চার্জ বা চুক্তির বাধ্যবাধকতা নেই।"
                  : "BDT 2,000/month after month 4. Zero installation fee, cancel anytime."}
              </div>
            </div>

            {/* What you'll see in the demo */}
            <div className="bg-white rounded-2xl border border-[#E4E4E7] p-5 space-y-3.5 shadow-2xs">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1C1C1E]">
                {lang === "bn"
                  ? "লাইভ ডেমোতে যা যা দেখবেন:"
                  : "What You Will See in the Demo:"}
              </h2>

              <div className="space-y-3 text-xs sm:text-sm text-[#374151]">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {lang === "bn"
                      ? "আপনার স্পেশালিটি অনুযায়ী রেডিমেড ওষুধ, টেস্ট ও ১ মিনিটে বাংলা প্রেসক্রিপশন"
                      : "Pre-loaded specialty medicines, lab tests, and 1-minute Bangla prescriptions"}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {lang === "bn"
                      ? "১-ক্লিকে ফলো-আপ রিলোড, বারকোড পেশেন্ট কার্ড ও ওয়েটিং রুম টিভি সিরিয়াল কলিং"
                      : "1-click follow-up Rx reload, patient barcode cards, and waiting room TV queue"}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    {lang === "bn"
                      ? "ক্যাশ ও বিকাশ পেমেন্ট হিসাব এবং প্রতি রোগীর স্বচ্ছ পেমেন্ট লেজার"
                      : "Whole-BDT Cash/bKash billing and transparent per-patient payment ledger"}
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Contact Box */}
            <div className="p-4 rounded-2xl bg-white border border-[#E4E4E7] space-y-2 text-xs text-[#4B5563]">
              <div className="font-bold text-[#1C1C1E]">
                {lang === "bn" ? "সরাসরি কথা বলতে চান?" : "Prefer to reach out directly?"}
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <a
                  href="tel:+8801920709034"
                  className="inline-flex items-center gap-1.5 font-bold text-[#2A5CAA] hover:underline"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>+8801920709034</span>
                </a>
                <a
                  href="mailto:sales@orisemr.com"
                  className="inline-flex items-center gap-1.5 font-medium text-[#4B5563] hover:text-[#1C1C1E]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>sales@orisemr.com</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Demo Booking Form */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-[#E4E4E7] shadow-xl p-6 sm:p-8">
              <AnimatePresence mode="wait">
                {submitted ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="py-8 text-center space-y-4"
                  >
                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <h2 className="text-2xl font-black text-[#1C1C1E]">
                      {lang === "bn"
                        ? "আপনার ডেমো বুকিং সম্পন্ন হয়েছে!"
                        : "Demo Request Received!"}
                    </h2>
                    <p className="text-sm text-[#4B5563] max-w-md mx-auto leading-relaxed">
                      {lang === "bn"
                        ? `ধন্যবাদ ${name}! আমাদের টিম শীঘ্রই ${phone} নম্বরে আপনার সাথে যোগাযোগ করে লাইভ ডেমো দেখাবে।`
                        : `Thank you, ${name}! Our onboarding specialist will contact you at ${phone} shortly to schedule your live demo.`}
                    </p>

                    <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleWhatsAppDirect}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-sm shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <WhatsAppIcon className="w-4 h-4 fill-white" />
                        <span>
                          {lang === "bn"
                            ? "এখনই WhatsApp-এ চ্যাট করুন"
                            : "Chat on WhatsApp Now"}
                        </span>
                      </button>

                      <Link
                        href="/"
                        className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#1C1C1E] font-bold text-sm transition text-center"
                      >
                        {lang === "bn" ? "হোমপেজে ফিরে যান" : "Return to Homepage"}
                      </Link>
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onSubmit={handleSubmit}
                    className="space-y-4"
                  >
                    <div className="pb-3 border-b border-[#F4F4F5] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CalendarCheck className="w-5 h-5 text-[#2A5CAA]" />
                        <h2 className="text-lg font-extrabold text-[#1C1C1E]">
                          {lang === "bn"
                            ? "ডেমো রিকোয়েস্ট ফর্ম"
                            : "Demo Request Form"}
                        </h2>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        {lang === "bn" ? "১০০% ফ্রি ডেমো" : "100% Free Demo"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Doctor / Contact Name */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "ডাক্তার / আবেদনকারীর নাম *"
                            : "Doctor / Full Name *"}
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={
                              lang === "bn" ? "যেমন: ড. তানভীর আহমেদ" : "e.g. Dr. Tanvir Ahmed"
                            }
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                          />
                        </div>
                      </div>

                      {/* Phone Number */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "মোবাইল / WhatsApp নম্বর *"
                            : "Mobile / WhatsApp Number *"}
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                          />
                        </div>
                      </div>

                      {/* Chamber / Clinic Name */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "চেম্বার বা ক্লিনিকের নাম"
                            : "Chamber / Clinic Name"}
                        </label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={chamberName}
                            onChange={(e) => setChamberName(e.target.value)}
                            placeholder={
                              lang === "bn"
                                ? "যেমন: সিটি কেয়ার মেডিকেল চেম্বার"
                                : "e.g. City Care Medical Chamber"
                            }
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                          />
                        </div>
                      </div>

                      {/* Medical Specialty */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "মেডিকেল বিভাগ / স্পেশালিটি *"
                            : "Medical Specialty *"}
                        </label>
                        <select
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white font-medium focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                        >
                          {SPECIALTIES.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.badgeIcon} {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Chamber Area / City */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "চেম্বারের এলাকা / জেলা"
                            : "Chamber Location / City"}
                        </label>
                        <div className="relative">
                          <MapPin className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={chamberArea}
                            onChange={(e) => setChamberArea(e.target.value)}
                            placeholder={
                              lang === "bn" ? "যেমন: ধানমন্ডি, ঢাকা" : "e.g. Dhanmondi, Dhaka"
                            }
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                          />
                        </div>
                      </div>

                      {/* Optional Email */}
                      <div>
                        <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                          {lang === "bn"
                            ? "ইমেইল (ঐচ্ছিক)"
                            : "Email Address (Optional)"}
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="doctor@chamber.com"
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Preferred Call / Demo Time */}
                    <div>
                      <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                        {lang === "bn"
                          ? "ডেমো দেখার সুবিধাজনক সময়"
                          : "Preferred Time for Demo Call"}
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          {
                            val: "Morning (10 AM - 2 PM)",
                            bn: "সকাল (১০টা - ২টা)",
                            en: "Morning (10-2)",
                          },
                          {
                            val: "Evening (5 PM - 10 PM)",
                            bn: "বিকাল/রাত (৫টা - ১০টা)",
                            en: "Evening (5-10)",
                          },
                          {
                            val: "Anytime",
                            bn: "যেকোনো সময়",
                            en: "Anytime",
                          },
                        ].map((slot) => (
                          <button
                            key={slot.val}
                            type="button"
                            onClick={() => setPreferredTime(slot.val)}
                            className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                              preferredTime === slot.val
                                ? "bg-[#EBF2FC] border-[#2A5CAA] text-[#2A5CAA]"
                                : "bg-white border-[#E4E4E7] text-[#4B5563] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>{lang === "bn" ? slot.bn : slot.en}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Notes */}
                    <div>
                      <label className="block text-xs font-bold text-[#1C1C1E] mb-1.5">
                        {lang === "bn"
                          ? "অতিরিক্ত তথ্য বা প্রশ্ন (ঐচ্ছিক)"
                          : "Additional Notes (Optional)"}
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={
                          lang === "bn"
                            ? "যেমন: চেম্বারে ২ জন ডাক্তার ও ১ জন রিসেপশনিস্ট আছেন..."
                            : "e.g. Multi-doctor chamber with 1 reception desk..."
                        }
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#2A5CAA] focus:ring-2 focus:ring-[#2A5CAA]/15"
                      />
                    </div>

                    {errorMsg && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-600">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full py-3.5 rounded-xl bg-[#2A5CAA] hover:bg-[#224b8c] text-white font-bold text-sm shadow-lg shadow-[#2A5CAA]/25 transition cursor-pointer disabled:opacity-50"
                    >
                      {isPending
                        ? lang === "bn"
                          ? "সাবমিট হচ্ছে..."
                          : "Submitting Request..."
                        : lang === "bn"
                          ? "ফ্রি লাইভ ডেমো বুক করুন →"
                          : "Confirm Free Demo Booking →"}
                    </button>

                    <p className="text-[11px] text-center text-[#6B7280] flex items-center justify-center gap-1.5 pt-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        {lang === "bn"
                          ? "আপনার তথ্য সম্পূর্ণ গোপন ও নিরাপদ থাকবে।"
                          : "Your contact details remain 100% private and spam-free."}
                      </span>
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E4E4E7] bg-white py-6 px-4 sm:px-6 text-center text-xs text-[#6B7280]">
        &copy; {new Date().getFullYear()} Oris EMR &bull; +8801920709034 &bull; sales@orisemr.com
      </footer>
    </div>
  );
}
