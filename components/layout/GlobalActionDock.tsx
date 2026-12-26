"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { UserPlus, Calendar, FileText } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { QuickRegisterPatientModal } from "@/components/patients/QuickRegisterPatientModal";
import { QuickAppointmentModal } from "@/components/appointments/QuickAppointmentModal";
import { toast } from "sonner";
import type { TenantModulesMap } from "@/lib/modules";

interface GlobalActionDockProps {
  enabledModules?: TenantModulesMap;
  canPrescribe?: boolean;
}

export function GlobalActionDock({
  enabledModules,
  canPrescribe = true,
}: GlobalActionDockProps) {
  const pathname = usePathname();
  const router = useRouter();
  const showAppointments = !enabledModules || enabledModules.appointments;
  const [isHovered, setIsHovered] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isAppointmentOpen, setIsAppointmentOpen] = useState(false);
  const [activePatient, setActivePatient] = useState<{
    id: string;
    name: string;
    phone: string;
    cardNumber: string;
    email?: string | null;
  } | null>(null);

  // Global Keyboard Shortcuts (Alt+P for Patient, Alt+A for Appointment)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if (e.altKey && (e.key === "p" || e.key === "P")) {
        e.preventDefault();
        setIsRegisterOpen(true);
      } else if (
        showAppointments &&
        e.altKey &&
        (e.key === "a" || e.key === "A")
      ) {
        e.preventDefault();
        setIsAppointmentOpen(true);
      } else if (
        !showAppointments &&
        canPrescribe &&
        e.altKey &&
        (e.key === "r" || e.key === "R")
      ) {
        e.preventDefault();
        router.push("/app/prescriptions/new");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAppointments, canPrescribe, router]);

  const handlePatientRegistered = (newPatient: {
    id: string;
    name: string;
    phone: string;
    cardNumber: string;
    email?: string | null;
  }) => {
    setActivePatient(newPatient);
    setIsRegisterOpen(false);

    if (showAppointments) {
      toast.success(`Patient ${newPatient.name} registered!`, {
        action: {
          label: "Book Appointment Now",
          onClick: () => {
            setIsAppointmentOpen(true);
          },
        },
      });
    } else if (canPrescribe) {
      toast.success(`Patient ${newPatient.name} registered!`, {
        action: {
          label: "Write Digital Rx Now",
          onClick: () => {
            router.push(`/app/prescriptions/new?patientId=${newPatient.id}`);
          },
        },
      });
    } else {
      toast.success(`Patient ${newPatient.name} registered!`, {
        action: {
          label: "Open Patient Profile",
          onClick: () => {
            router.push(`/app/patients/${newPatient.id}`);
          },
        },
      });
    }
  };

  // Issue 10: Do not display floating shortcut dock on dedicated full-page creation workflows
  // where it can obscure primary submit actions (e.g. 'Register Patient' button at 1920x1080)
  const isFormPage =
    pathname?.startsWith("/app/patients/new") ||
    pathname?.startsWith("/app/appointments/new") ||
    pathname?.startsWith("/app/prescriptions/new") ||
    pathname?.startsWith("/app/billing/new") ||
    pathname?.includes("/display");

  return (
    <>
      {/* Floating Action Docker Bar with Smooth Expansion Animation */}
      {!isFormPage && (
        <motion.div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          initial={false}
          animate={{
            opacity: isHovered ? 1 : 0.6,
            scale: isHovered ? 1.02 : 0.95,
            y: isHovered ? -2 : 0,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 transition-shadow duration-300 pointer-events-none"
        >
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="flex items-center gap-1.5 p-1.5 sm:p-2 bg-white/90 dark:bg-black/90 backdrop-blur-xl border border-white/60 dark:border-white/10 shadow-xl hover:shadow-2xl rounded-full ring-1 ring-black/10 pointer-events-auto cursor-pointer"
          >
          {/* 1. New Patient Button */}
          <motion.button
            layout
            type="button"
            onClick={() => {
              setActivePatient(null);
              setIsRegisterOpen(true);
            }}
            className={`py-2 rounded-full text-xs font-black text-white bg-gradient-to-r from-[#2A5CAA] to-[#1E4282] hover:from-[#1E4282] hover:to-[#173366] shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 group ${
              isHovered ? "px-3.5 sm:px-4" : "px-3"
            }`}
            title="Register a new patient instantly (Shortcut: Alt+P)"
          >
            <UserPlus className="w-4 h-4 transition-transform group-hover:scale-110 shrink-0" />
            <AnimatePresence>
              {isHovered && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.18, ease: "easeInOut" }}
                  className="whitespace-nowrap overflow-hidden flex items-center gap-1.5"
                >
                  <span>New Patient</span>
                  <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[9px] font-mono font-bold bg-white/20 rounded text-white/90">
                    Alt+P
                  </kbd>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          {/* 2. Secondary Quick Action: New Appointment (if enabled) OR Write Digital Rx */}
          {showAppointments ? (
            <>
              <div className="w-[1px] h-4 bg-[#E4E4E7] dark:bg-white/20 mx-0.5" />
              <motion.button
                layout
                type="button"
                onClick={() => {
                  setActivePatient(null);
                  setIsAppointmentOpen(true);
                }}
                className={`py-2 rounded-full text-xs font-black text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 group ${
                  isHovered ? "px-3.5 sm:px-4" : "px-3"
                }`}
                title="Book an appointment instantly (Shortcut: Alt+A)"
              >
                <Calendar className="w-4 h-4 transition-transform group-hover:scale-110 shrink-0" />
                <AnimatePresence>
                  {isHovered && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: "auto" }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.18, ease: "easeInOut" }}
                      className="whitespace-nowrap overflow-hidden flex items-center gap-1.5"
                    >
                      <span>New Appointment</span>
                      <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[9px] font-mono font-bold bg-white/20 rounded text-white/90">
                        Alt+A
                      </kbd>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </>
          ) : canPrescribe ? (
            <>
              <div className="w-[1px] h-4 bg-[#E4E4E7] dark:bg-white/20 mx-0.5" />
              <motion.button
                layout
                type="button"
                onClick={() => router.push("/app/prescriptions/new")}
                className={`py-2 rounded-full text-xs font-black text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 group ${
                  isHovered ? "px-3.5 sm:px-4" : "px-3"
                }`}
                title="Write a new Digital Prescription (Shortcut: Alt+R)"
              >
                <FileText className="w-4 h-4 transition-transform group-hover:scale-110 shrink-0" />
                <AnimatePresence>
                  {isHovered && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: "auto" }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.18, ease: "easeInOut" }}
                      className="whitespace-nowrap overflow-hidden flex items-center gap-1.5"
                    >
                      <span>Write Digital Rx</span>
                      <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[9px] font-mono font-bold bg-white/20 rounded text-white/90">
                        Alt+R
                      </kbd>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </>
          ) : null}
        </motion.div>
      </motion.div>
    )}

      {/* Quick Register Patient Modal */}
      <QuickRegisterPatientModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onSuccess={handlePatientRegistered}
      />

      {/* Quick Appointment Booking Modal */}
      {showAppointments && (
        <QuickAppointmentModal
          isOpen={isAppointmentOpen}
          onClose={() => {
            setIsAppointmentOpen(false);
            setActivePatient(null);
          }}
          preselectedPatient={activePatient}
        />
      )}
    </>
  );
}
