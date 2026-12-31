import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { CampaignWizard } from "./campaign-wizard";
import { getSchedulingConfig, getSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  const [scheduling, settings] = await Promise.all([getSchedulingConfig(), getSettings()]);
  const { getAiProviderStates } = await import("@/lib/services/ai-access");
  const aiStates = await getAiProviderStates().catch(() => null);
  const aiEnabled = !!aiStates && Object.values(aiStates).some((x) => x.enabled);
  const offerings = (Array.isArray(settings.offerings) ? settings.offerings : [])
    .filter((o: any) => o?.name)
    .map((o: any) => ({ name: String(o.name), description: String(o.description ?? "") }));
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/campaigns" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />عودة إلى الحملات
      </Link>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="حملة جديدة"
        description="خمس خطوات قصيرة من المنصة نفسها: وش تبيع، لمن، الرسالة، الحدود، وبعدها تراجع وتطلق."
      />
      <CampaignWizard scheduling={scheduling} offerings={offerings} companyName={cp.legalName ?? ""} aiEnabled={aiEnabled} />
    </div>
  );
}
