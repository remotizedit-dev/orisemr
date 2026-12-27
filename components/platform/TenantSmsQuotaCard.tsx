"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Wallet,
} from "lucide-react";
import {
  topUpTenantSmsQuotaAction,
  updateTenantSmsQuotaAction,
} from "@/app/(platform)/platform/tenants/actions";

interface SmsLogItem {
  id: string;
  category: string;
  recipientPhone: string;
  status: string;
  providerMessage?: string | null;
  createdAt: Date | string;
}

interface TenantSmsQuotaCardProps {
  tenantId: string;
  initialSmsEnabled: boolean;
  initialQuotaLimit: number;
  initialSentCount: number;
  gatewayMasterBalanceBdt?: number | null;
  gatewayError?: string;
  recentLogs?: SmsLogItem[];
}

export function TenantSmsQuotaCard({
  tenantId,
  initialSmsEnabled,
  initialQuotaLimit,
  initialSentCount,
  gatewayMasterBalanceBdt,
  gatewayError,
  recentLogs = [],
}: TenantSmsQuotaCardProps) {
  const router = useRouter();
  const [smsEnabled, setSmsEnabled] = useState(initialSmsEnabled);
  const [quotaLimit, setQuotaLimit] = useState<number>(initialQuotaLimit);
  const [sentCount, setSentCount] = useState<number>(initialSentCount);
  const [resetUsed, setResetUsed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isToppingUp, setIsToppingUp] = useState<number | null>(null);

  const remaining = Math.max(0, quotaLimit - sentCount);
  const isOutOfBalance = smsEnabled && sentCount >= quotaLimit;
  const usagePercent =
    quotaLimit > 0 ? Math.min(100, Math.round((sentCount / quotaLimit) * 100)) : 100;

  const handleSaveQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await updateTenantSmsQuotaAction({
        tenantId,
        smsEnabled,
        smsQuotaLimit: quotaLimit,
        resetUsedCounter: resetUsed,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to update SMS counter.");
        return;
      }

      setSmsEnabled(Boolean(res.smsEnabled));
      setQuotaLimit(res.smsQuotaLimit ?? quotaLimit);
      setSentCount(res.smsSentCount ?? sentCount);
      setResetUsed(false);
      toast.success(
        `SMS counter updated: ${res.smsSentCount ?? 0} / ${
          res.smsQuotaLimit ?? quotaLimit
        } used.`
      );
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update SMS quota.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleTopUp = async (amount: number) => {
    setIsToppingUp(amount);
    try {
      const res = await topUpTenantSmsQuotaAction(tenantId, amount);
      if (!res.success) {
        toast.error(res.error || "Could not add SMS credits.");
        return;
      }
      setSmsEnabled(true);
      setQuotaLimit(res.smsQuotaLimit ?? quotaLimit + amount);
      setSentCount(res.smsSentCount ?? sentCount);
      toast.success(`Added +${amount} SMS credits to this chamber!`);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to top up SMS credits.");
    } finally {
      setIsToppingUp(null);
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-[#E4E4E7] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1C1E] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#2A5CAA]" />
          <span>SMS Counter &amp; Balance</span>
        </h2>

        {!smsEnabled ? (
          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
            SMS Off
          </span>
        ) : isOutOfBalance ? (
          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#FFEBEA] text-[#FF453A] border border-[#FF453A]/30 uppercase flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Out of Balance</span>
          </span>
        ) : (
          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#E8F8EE] text-[#248A3D] uppercase flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>{remaining} Left</span>
          </span>
        )}
      </div>

      {/* BulkSMSBD Master Portal Balance Strip */}
      <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-[#475569] font-semibold">
          <Wallet className="w-3.5 h-3.5 text-[#2A5CAA]" />
          <span>BulkSMSBD Portal Balance:</span>
        </div>
        {gatewayMasterBalanceBdt !== null && gatewayMasterBalanceBdt !== undefined ? (
          <span className="font-mono font-black text-[#1C1C1E]">
            ৳{gatewayMasterBalanceBdt.toFixed(2)}
          </span>
        ) : (
          <span className="text-[11px] text-amber-700 font-medium" title={gatewayError}>
            {gatewayError ? "Unavailable" : "Not configured"}
          </span>
        )}
      </div>

      {/* Clinic Usage Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-[#6B7280] font-semibold">Chamber Usage:</span>
          <span className="font-mono font-black text-[#1C1C1E]">
            {sentCount} / {quotaLimit} SMS
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#F4F4F5] overflow-hidden border border-[#E4E4E7]">
          <div
            className={`h-full transition-all ${
              isOutOfBalance
                ? "bg-[#FF453A]"
                : usagePercent >= 80
                ? "bg-[#FF9F0A]"
                : "bg-[#30D158]"
            }`}
            style={{ width: `${quotaLimit === 0 ? 100 : usagePercent}%` }}
          />
        </div>
        <p className="text-[11px] text-[#6B7280]">
          {isOutOfBalance
            ? `All ${quotaLimit} allocated SMS credits are exhausted. New Appointment, Rx, and Invoice SMS will return "Out of SMS balance" until recharged.`
            : `${remaining} SMS credits available for Appointment, Rx & Invoice alerts.`}
        </p>
      </div>

      {/* 1-Click Quick Top-Up Buttons */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-[#6B7280] block">
          Quick Recharge (+Credits):
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {[50, 100, 250, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={isToppingUp !== null || isSaving}
              onClick={() => handleTopUp(amt)}
              className="py-1.5 px-2 rounded-xl bg-[#EBF2FC] hover:bg-[#2A5CAA] text-[#2A5CAA] hover:text-white border border-[#2A5CAA]/20 text-xs font-mono font-extrabold flex items-center justify-center gap-0.5 transition cursor-pointer disabled:opacity-50"
            >
              {isToppingUp === amt ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <>
                  <Plus className="w-3 h-3" />
                  <span>{amt}</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Exact Counter Limit & Reset Form */}
      <form onSubmit={handleSaveQuota} className="space-y-3 pt-2 border-t border-[#E4E4E7]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#1C1C1E]">
            Enable SMS for this Tenant
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={smsEnabled}
            onClick={() => setSmsEnabled((prev) => !prev)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              smsEnabled ? "bg-[#2A5CAA]" : "bg-[#D4D4D8]"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-2xs ${
                smsEnabled ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#4B5563] mb-1">
            Set Total SMS Limit (e.g. 50):
          </label>
          <input
            type="number"
            min={0}
            value={quotaLimit}
            onChange={(e) =>
              setQuotaLimit(Math.max(0, parseInt(e.target.value || "0", 10) || 0))
            }
            className="w-full px-3 py-2 rounded-xl border border-[#E4E4E7] bg-white text-xs font-mono font-bold focus:outline-none focus:border-[#2A5CAA]"
          />
        </div>

        {sentCount > 0 && (
          <label className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] cursor-pointer">
            <input
              type="checkbox"
              checked={resetUsed}
              onChange={(e) => setResetUsed(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-[#2A5CAA]"
            />
            <span className="flex items-center gap-1">
              <RotateCcw className="w-3 h-3 text-[#2A5CAA]" />
              <span>Reset used counter ({sentCount}) back to 0</span>
            </span>
          </label>
        )}

        <button
          type="submit"
          disabled={isSaving || isToppingUp !== null}
          className="w-full py-2.5 px-4 rounded-xl bg-[#2A5CAA] hover:bg-[#1E4282] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-xs"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Saving SMS Counter...</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Save SMS Counter</span>
            </>
          )}
        </button>
      </form>

      {/* Recent SMS Activity */}
      {recentLogs.length > 0 && (
        <div className="pt-2 border-t border-[#E4E4E7] space-y-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280] block">
            Recent SMS Activity
          </span>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold capitalize text-[#1C1C1E]">
                      {log.category}
                    </span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {log.recipientPhone}
                    </span>
                  </div>
                  {log.providerMessage && log.status !== "sent" && (
                    <p className="text-[10px] text-red-600 truncate">
                      {log.providerMessage}
                    </p>
                  )}
                </div>
                <span
                  className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                    log.status === "sent"
                      ? "bg-emerald-50 text-emerald-700"
                      : log.status === "out_of_balance"
                      ? "bg-red-50 text-red-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {log.status === "out_of_balance" ? "No Balance" : log.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
