import type { Metadata } from "next";
import DemoBookingClient from "@/components/landing/DemoBookingClient";
import MetaPixel from "@/components/landing/MetaPixel";

export const metadata: Metadata = {
  title: "Book a Free Live Demo — ফ্রি ডেমো বুকিং",
  description:
    "Book a free 15-minute live walkthrough of Oris EMR tailored to your medical specialty and chamber workflow.",
};

export default function DemoBookingPage() {
  return (
    <>
      <MetaPixel />
      <DemoBookingClient />
    </>
  );
}
