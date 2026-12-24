import { redirect } from "next/navigation";
// Merged into /insights — deep link lands on the performance tab itself.
export default function AnalyticsRedirect() {
  redirect("/insights?tab=performance");
}
