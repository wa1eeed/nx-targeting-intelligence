import { redirect } from "next/navigation";
// Merged into /insights — deep link lands on the funnel tab itself.
export default function FunnelRedirect() {
  redirect("/insights?tab=funnel");
}
