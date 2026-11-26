"use server";

import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { rateLimit } from "@/lib/cache";
import { getClientIp } from "@/lib/security";

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export interface LeadSubmissionPayload {
  name: string;
  phone: string;
  chamberArea?: string;
  source?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMedium?: string;
}

export interface LeadSubmissionResult {
  success: boolean;
  message: string;
}

/**
 * Capture public landing page leads (Doctors / Chambers requesting a demo).
 * Stores leads safely in system_settings under "lead_requests" JSON array.
 */
export async function submitDemoLead(
  payload: LeadSubmissionPayload
): Promise<LeadSubmissionResult> {
  try {
    const trimmedName = clip(payload?.name, 100);
    const trimmedPhone = clip(payload?.phone, 20);
    const trimmedArea = clip(payload?.chamberArea, 120);

    if (!trimmedPhone || !/^\+?[0-9 -]{8,20}$/.test(trimmedPhone)) {
      return {
        success: false,
        message: "অনুগ্রহ করে একটি সঠিক মোবাইল নম্বর লিখুন।",
      };
    }

    // Anti-spam: per IP and global caps (shared across instances via Redis)
    const ip = getClientIp(await headers());
    const okIp = await rateLimit(`lead-ip:${ip}`, 5, 60 * 60);
    const okGlobal = await rateLimit("lead-global", 100, 60 * 60);
    if (!okIp || !okGlobal) {
      return { success: false, message: "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।" };
    }

    const timestamp = new Date().toISOString();
    const newLead = {
      id: crypto.randomUUID(),
      name: trimmedName || "Doctor",
      phone: trimmedPhone,
      chamberArea: trimmedArea || "N/A",
      source: clip(payload?.source, 50) || "landing_lead_form",
      utmSource: clip(payload?.utmSource, 100) || null,
      utmCampaign: clip(payload?.utmCampaign, 100) || null,
      utmMedium: clip(payload?.utmMedium, 100) || null,
      createdAt: timestamp,
      status: "NEW",
    };

    // Retrieve existing leads list
    const [existingRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, "demo_lead_requests"))
      .limit(1);

    let leadsList: Array<typeof newLead> = [];
    if (existingRow?.value) {
      try {
        leadsList = JSON.parse(existingRow.value);
        if (!Array.isArray(leadsList)) leadsList = [];
      } catch {
        leadsList = [];
      }
    }

    // Same phone already waiting: do not let repeats push older leads out of the list
    if (leadsList.some((l) => l.phone === trimmedPhone && l.status === "NEW")) {
      return { success: true, message: "ধন্যবাদ! আমাদের টিম দ্রুত আপনার সাথে যোগাযোগ করবে।" };
    }
    leadsList.unshift(newLead);

    // Keep the most recent 1000 leads
    if (leadsList.length > 1000) {
      leadsList = leadsList.slice(0, 1000);
    }

    await db
      .insert(systemSettings)
      .values({
        key: "demo_lead_requests",
        value: JSON.stringify(leadsList),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: JSON.stringify(leadsList),
          updatedAt: new Date(),
        },
      });

    console.log("[submitDemoLead] Received new demo request");

    return {
      success: true,
      message: "ধন্যবাদ! আমাদের টিম দ্রুত আপনার সাথে যোগাযোগ করবে।",
    };
  } catch (error) {
    console.error("[submitDemoLead] Error saving lead:", error);
    return {
      success: false,
      message: "দুঃখিত, তথ্যটি পাঠানো যায়নি। অনুগ্রহ করে সরাসরি WhatsApp-এ মেসেজ দিন।",
    };
  }
}

