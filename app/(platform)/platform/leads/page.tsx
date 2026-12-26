import { getDemoLeadsList } from "@/app/actions/lead";
import DemoLeadsCard from "@/components/platform/DemoLeadsCard";

export default async function PlatformLeadsPage() {
  const leads = await getDemoLeadsList();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1C1C1E] tracking-tight">
          Demo Booking Requests
        </h1>
        <p className="text-sm text-[#6B7280]">
          All demo requests submitted by doctors and chambers through the public /booking page.
        </p>
      </div>

      <DemoLeadsCard initialLeads={leads} />
    </div>
  );
}
