"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/session";
import { setSystemSetting, getSystemSetting } from "@/lib/settings";
import { extractYouTubeVideoId } from "@/lib/youtube";
import { getDemoLeadsList, type DemoLeadStatus } from "@/app/actions/lead";

export async function updateLandingVideoUrl(videoUrl: string) {
  await requireSuperAdmin();
  const videoId = extractYouTubeVideoId(videoUrl);
  if (!videoId) {
    throw new Error("Invalid YouTube video URL or ID");
  }
  const normalizedUrl = `https://www.youtube.com/watch?v=${videoId}`;
  await setSystemSetting("landing_youtube_url", normalizedUrl);
  revalidatePath("/");
  revalidatePath("/platform");
  return { success: true, videoUrl: normalizedUrl };
}

export async function fetchLandingVideoUrl() {
  return await getSystemSetting(
    "landing_youtube_url",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  );
}

export async function updateDemoLeadStatusAction(
  leadId: string,
  status: DemoLeadStatus
) {
  await requireSuperAdmin();
  const leads = await getDemoLeadsList();
  const updated = leads.map((item) =>
    item.id === leadId ? { ...item, status } : item
  );
  await setSystemSetting("demo_lead_requests", JSON.stringify(updated));
  revalidatePath("/platform");
  revalidatePath("/platform/leads");
  return { success: true };
}

export async function deleteDemoLeadAction(leadId: string) {
  await requireSuperAdmin();
  const leads = await getDemoLeadsList();
  const filtered = leads.filter((item) => item.id !== leadId);
  await setSystemSetting("demo_lead_requests", JSON.stringify(filtered));
  revalidatePath("/platform");
  revalidatePath("/platform/leads");
  return { success: true };
}
