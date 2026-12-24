import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { CampaignForm } from "../campaign-form";
import { getSchedulingConfig } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  const scheduling = await getSchedulingConfig();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/campaigns" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />عودة إلى الحملات
      </Link>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="حملة جديدة"
        description="املأ المعايير التي سيعمل Claude وفقها في كل جولة — ما تبيعه، من تستهدف، ومؤشرات الاحتياج."
      />
      <CampaignForm scheduling={scheduling} />
    </div>
  );
}
