import { getSystemSetting } from "@/lib/settings";
import LandingPageClient from "@/components/landing/LandingPageClient";
import MetaPixel from "@/components/landing/MetaPixel";

export const metadata = {
  title: "Oris EMR — ফ্রি ডেমো ও অফার | Doctor & Medical Chamber Software",
  description:
    "রোগী বসে আছে, আর আপনি প্রেসক্রিপশন লিখছেন? সব বিশেষজ্ঞ ডাক্তার ও চেম্বারের জন্য বাংলায় ডিজিটাল প্রেসক্রিপশন, ১ ক্লিকে ফলো-আপ ও টিভি সিরিয়াল কলিং। ৪ মাস মাত্র ২,০০০ টাকা।",
};

export default async function DemoPage() {
  const landingVideoUrl = await getSystemSetting(
    "landing_youtube_url",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  );

  return (
    <>
      <MetaPixel />
      <LandingPageClient initialVideoUrl={landingVideoUrl} />
    </>
  );
}
