import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { CampaignForm } from "../../campaign-form";
import { getSchedulingConfig } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function EditCampaignPage({ params }: { params: { id: string } }) {
  const [campaign, scheduling] = await Promise.all([prisma.campaign.findUnique({ where: { id: params.id } }), getSchedulingConfig()]);
  if (!campaign) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/campaigns/${campaign.id}`} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />عودة إلى الحملة
      </Link>
      <PageHeader icon={<Pencil className="size-5" />} title="تعديل الحملة" description={campaign.name} />
      <CampaignForm campaign={campaign} scheduling={scheduling} />
    </div>
  );
}
