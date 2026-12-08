import { redirect } from "next/navigation";
// Merged into /insights (التحليلات والقمع).
export default function AnalyticsRedirect() {
  redirect("/insights");
}
