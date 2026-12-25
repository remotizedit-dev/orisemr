import { requireClinicStaff } from "@/lib/session";
import { fetchTodayQueueItems } from "@/lib/queue/today";
import { QueueTvDisplay } from "@/components/queue/QueueTvDisplay";

export default async function StaffQueueDisplayPage() {
  const { tenant } = await requireClinicStaff();
  const items = await fetchTodayQueueItems(tenant.id);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#F8FAFC]">
      <QueueTvDisplay
        initialItems={items}
        tenantName={tenant.name}
        brandColor={tenant.brandColor}
        tenantSlug={tenant.slug}
        isPublic={false}
        specialty={tenant.specialty}
        enableChairManagement={tenant.enableChairManagement}
      />
    </div>
  );
}
