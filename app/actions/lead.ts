"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { rateLimit } from "@/lib/cache";
import { getClientIp } from "@/lib/security";

const clip = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

export type DemoLeadStatus = "NEW" | "CONTACTED" | "CONVERTED" | "ARCHIVED";

export interface DemoLeadRecord {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  chamberName?: string | null;
  specialty?: string | null;
  chamberArea: string;
  preferredTime?: string | null;
  notes?: string | null;
  source: string;
  utmSource?: string | null;
  utmCampaign?: string | null;
  utmMedium?: string | null;
  createdAt: string;
  status: DemoLeadStatus;
}

export interface LeadSubmissionPayload {
  name: string;
  phone: string;
  email?: string;
  chamberName?: string;
  specialty?: string;
  chamberArea?: string;
  preferredTime?: string;
  notes?: string;
  source?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMedium?: string;
}

export interface LeadSubmissionResult {
  success: boolean;
  message: string;
}

export async function getDemoLeadsList(): Promise<DemoLeadRecord[]> {
  try {
    const [existingRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, "demo_lead_requests"))
      .limit(1);

    if (!existingRow?.value) return [];
    const parsed = JSON.parse(existingRow.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("[getDemoLeadsList] Failed to parse demo_lead_requests:", error);
    return [];
  }
}

/**
 * Capture public /booking demo requests from doctors and clinic owners.
 * Stores leads safely in system_settings under "demo_lead_requests" JSON array
 * and revalidates the Super Admin Dashboard immediately.
 */
export async function submitDemoLead(
  payload: LeadSubmissionPayload
): Promise<LeadSubmissionResult> {
  try {
    const trimmedName = clip(payload?.name, 100);
    const trimmedPhone = clip(payload?.phone, 20);
    const trimmedEmail = clip(payload?.email, 120);
    const trimmedChamberName = clip(payload?.chamberName, 140);
    const trimmedSpecialty = clip(payload?.specialty, 60);
    const trimmedArea = clip(payload?.chamberArea, 120);
    const trimmedPreferredTime = clip(payload?.preferredTime, 80);
    const trimmedNotes = clip(payload?.notes, 400);

    if (!trimmedPhone || !/^\+?[0-9 -]{8,20}$/.test(trimmedPhone)) {
      return {
        success: false,
        message: "অনুগ্রহ করে একটি সঠিক মোবাইল নম্বর লিখুন।",
      };
    }

    // Anti-spam: per IP and global caps (shared across instances via Redis)
    const ip = getClientIp(await headers());
    const okIp = await rateLimit(`lead-ip:${ip}`, 8, 60 * 60);
    const okGlobal = await rateLimit("lead-global", 150, 60 * 60);
    if (!okIp || !okGlobal) {
      return {
        success: false,
        message: "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
      };
    }

    const timestamp = new Date().toISOString();
    const newLead: DemoLeadRecord = {
      id: crypto.randomUUID(),
      name: trimmedName || "Doctor",
      phone: trimmedPhone,
      email: trimmedEmail || null,
      chamberName: trimmedChamberName || null,
      specialty: trimmedSpecialty || "general_practice",
      chamberArea: trimmedArea || "N/A",
      preferredTime: trimmedPreferredTime || null,
      notes: trimmedNotes || null,
      source: clip(payload?.source, 50) || "booking_page",
      utmSource: clip(payload?.utmSource, 100) || null,
      utmCampaign: clip(payload?.utmCampaign, 100) || null,
      utmMedium: clip(payload?.utmMedium, 100) || null,
      createdAt: timestamp,
      status: "NEW",
    };

    let leadsList = await getDemoLeadsList();

    // If same phone already has a NEW waiting request, update its details in-place rather than spamming duplicates
    const existingIdx = leadsList.findIndex(
      (l) => l.phone === trimmedPhone && l.status === "NEW"
    );
    if (existingIdx >= 0) {
      leadsList[existingIdx] = {
        ...leadsList[existingIdx],
        ...newLead,
        id: leadsList[existingIdx].id,
      };
    } else {
      leadsList.unshift(newLead);
    }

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

    revalidatePath("/platform");
    revalidatePath("/platform/leads");

    return {
      success: true,
      message: "ধন্যবাদ! আপনার ডেমো রিকোয়েস্ট সফলভাবে জমা হয়েছে। আমাদের টিম দ্রুত যোগাযোগ করবে।",
    };
  } catch (error) {
    console.error("[submitDemoLead] Error saving lead:", error);
    return {
      success: false,
      message:
        "দুঃখিত, তথ্যটি পাঠানো যায়নি। অনুগ্রহ করে সরাসরি WhatsApp-এ মেসেজ দিন।",
    };
  }
}
