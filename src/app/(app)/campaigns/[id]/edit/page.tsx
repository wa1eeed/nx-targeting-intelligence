import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { CampaignForm } from "../../campaign-form";

export const dynamic = "force-dynamic";

export default async function EditCampaignPage({ params }: { params: { id: string } }) {
  const campaign = await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!campaign) notFound();
  return (
    <div>
      <PageHeader title="تعديل الحملة" description={campaign.name} />
      <CampaignForm campaign={campaign} />
    </div>
  );
}
