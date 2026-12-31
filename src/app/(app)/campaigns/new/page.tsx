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
      <Link href="/campaigns" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />عودة إلى الحملات
      </Link>
      <PageHeader
        icon={<Megaphone className="size-5" />}
        title="حملة جديدة"
        description="قل وش تبيع، ولمن، ووش العلامات اللي تدل إن العميل المحتمل يحتاجك."
      />
      <CampaignForm scheduling={scheduling} />
    </div>
  );
}
