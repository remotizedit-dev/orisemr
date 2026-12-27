import Link from "next/link";
import { requireClinicStaff } from "@/lib/session";
import { ScanListener } from "@/components/scan/ScanListener";
import { ScanModal } from "@/components/scan/ScanModal";
import { CommandPalette } from "@/components/palette/CommandPalette";
import SignOutButton from "@/components/auth/SignOutButton";
import { SearchTrigger } from "@/components/palette/SearchTrigger";
import { TenantDesktopSidebar } from "@/components/layout/TenantDesktopSidebar";
import { TenantMobileNav } from "@/components/layout/TenantMobileNav";
import { SidebarHeaderTrigger } from "@/components/layout/SidebarHeaderTrigger";
import { GlobalActionDock } from "@/components/layout/GlobalActionDock";
import { FirstLoginPasswordModal } from "@/components/auth/FirstLoginPasswordModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { SupportModal } from "@/components/support/SupportModal";
import { getFileUrl } from "@/lib/s3";
import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const { tenant } = await requireClinicStaff();
    return {
      title: {
        template: `%s · ${tenant.name}`,
        default: `${tenant.name} · Oris EMR`,
      },
    };
  } catch {
    return {
      title: "Oris EMR — Clinical Chamber Management",
    };
  }
}

export default async function TenantAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, tenant, enabledModules } = await requireClinicStaff();
  const mustChangePassword = Boolean((user.preferences as Record<string, unknown>)?.mustChangePassword);
  const tenantLogoUrl = tenant.logoKey ? getFileUrl(tenant.logoKey) : null;
  const canPrescribe = Boolean(
    (user.isDoctor ||
      user.role === "DOCTOR" ||
      user.role === "TENANT_ADMIN" ||
      user.role === "SUPER_ADMIN") &&
      user.role !== "RECEPTIONIST"
  );

  return (
    <div className="min-h-screen bg-[#F4F4F5] flex">
      {/* First-login mandatory password change modal */}
      <FirstLoginPasswordModal mustChange={mustChangePassword} userName={user.name} />

      {/* Global Barcode Hardware Scanner Listener */}
      {enabledModules.camera_scan && (
        <ScanListener tenantId={tenant.id} tenantShortCode={tenant.shortCode} />
      )}
      <CommandPalette
        tenantId={tenant.id}
        tenantShortCode={tenant.shortCode}
        enabledModules={enabledModules}
      />

      {/* Interactive Auto-Hide & Hover Desktop Sidebar */}
      <TenantDesktopSidebar
        user={user}
        tenant={tenant}
        tenantLogoUrl={tenantLogoUrl}
        enabledModules={enabledModules}
      />

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Brand Accent Bar */}
        <div
          className="h-1 w-full shrink-0 transition-colors"
          style={{ backgroundColor: tenant.brandColor || "#2A5CAA" }}
          title={`Clinic Accent: ${tenant.brandColor || "#2A5CAA"}`}
        />

        {/* Top Liquid Glass Header */}
        <header className="sticky top-0 z-30 glass-panel border-b border-[#E4E4E7] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sm:gap-4">
          {/* Mobile Drawer Trigger & Desktop Sidebar Trigger & Search Bar */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-1 max-w-lg min-w-0">
            <SidebarHeaderTrigger />
            <TenantMobileNav
              userRole={user.role}
              userName={user.name}
              userEmail={user.email}
              isDoctor={Boolean(user.isDoctor)}
              tenantName={tenant.name}
              tenantShortCode={tenant.shortCode}
              brandColor={tenant.brandColor || "#2A5CAA"}
              tenantSlug={tenant.slug}
              tenantLogoUrl={tenantLogoUrl}
              enabledModules={enabledModules}
            />
            <div className="flex-1 min-w-0">
              <SearchTrigger />
            </div>
          </div>

          {/* Right Header: Scan Modal, Notifications, Public Link, User Pill & Prominent Log Out */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <SupportModal
              userName={user.name}
              userEmail={user.email}
              tenantName={tenant.name}
              triggerButton={true}
            />
            {enabledModules.camera_scan && (
              <ScanModal
                tenantId={tenant.id}
                tenantShortCode={tenant.shortCode}
                triggerButton={true}
              />
            )}
            <NotificationBell />
            {tenant.smsEnabled && tenant.smsQuotaLimit > 0 && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-extrabold border ${
                  tenant.smsSentCount >= tenant.smsQuotaLimit
                    ? "bg-[#FFEBEA] text-[#DC2626] border-[#FCA5A5]"
                    : "bg-[#F8FAFC] text-[#1E293B] border-[#E2E8F0]"
                }`}
                title={
                  tenant.smsSentCount >= tenant.smsQuotaLimit
                    ? `Out of SMS balance (${tenant.smsSentCount}/${tenant.smsQuotaLimit} used). Contact platform admin to recharge.`
                    : `Remaining SMS credits: ${Math.max(
                        0,
                        tenant.smsQuotaLimit - tenant.smsSentCount
                      )} of ${tenant.smsQuotaLimit}`
                }
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tenant.smsSentCount >= tenant.smsQuotaLimit
                    ? `SMS: Out of Balance (0/${tenant.smsQuotaLimit})`
                    : `SMS: ${Math.max(
                        0,
                        tenant.smsQuotaLimit - tenant.smsSentCount
                      )}/${tenant.smsQuotaLimit}`}
                </span>
              </span>
            )}
            {enabledModules.public_booking && enabledModules.appointments && (
              <Link
                href={`/book/${tenant.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-bold text-[#2A5CAA] bg-[#E8EEF7] hover:bg-[#2A5CAA] hover:text-white px-3.5 py-2 rounded-xl transition shadow-2xs hidden lg:inline-flex items-center gap-1.5"
              >
                <span>Public Booking Page</span>
                <span>↗</span>
              </Link>
            )}

            {/* User Profile Pill & Prominent Header Log Out Button */}
            <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-[#E4E4E7]">
              {/* User Avatar & Name (visible on sm+) */}
              <div className="hidden sm:flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EBF2FC] text-[#2A5CAA] font-bold text-xs flex items-center justify-center shrink-0 border border-[#2A5CAA]/20">
                  {user.name ? user.name.slice(0, 1).toUpperCase() : "U"}
                </div>
                <div className="hidden xl:flex flex-col text-left leading-tight">
                  <span className="text-xs font-bold text-[#1C1C1E] truncate max-w-[130px]">
                    {user.name}
                  </span>
                  <span className="text-[10px] text-[#4B5563] uppercase font-semibold">
                    {user.role === "TENANT_ADMIN" ? "Admin" : user.role}{" "}
                    {user.isDoctor &&
                      `• ${tenant.specialty === "dental" ? "Dentist" : "Doctor"}`}
                  </span>
                </div>
              </div>

              {/* Dedicated, Prominent Log Out Button */}
              <SignOutButton
                showText={true}
                text="Log Out"
                className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-[#DC2626] bg-[#FEE2E2]/60 hover:bg-[#DC2626] hover:text-white border border-[#FCA5A5]/70 hover:border-[#DC2626] rounded-xl transition-all shadow-2xs cursor-pointer active:scale-95"
                title="Log Out of Clinic EMR"
              />
            </div>
          </div>
        </header>

        {/* Workspace Canvas with bottom clearance for floating action dock (Issue 10) */}
        <main className="flex-1 px-3 sm:px-5 lg:px-6 pt-4 pb-28 sm:pb-32 w-full">{children}</main>
      </div>

      {/* Global Floating Action Docker (New Patient & Book Appointment / Write Rx) */}
      <GlobalActionDock
        enabledModules={enabledModules}
        canPrescribe={canPrescribe}
      />
    </div>
  );
}
