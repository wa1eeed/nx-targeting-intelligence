import { PageHeader } from "@/components/page-header";
import { CampaignForm } from "../campaign-form";

export default function NewCampaignPage() {
  return (
    <div>
      <PageHeader title="حملة جديدة" description="املأ المعايير التي سيعمل Claude وفقها في كل جولة." />
      <CampaignForm />
    </div>
  );
}
