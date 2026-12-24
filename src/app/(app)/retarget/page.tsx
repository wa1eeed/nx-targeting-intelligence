import { redirect } from "next/navigation";
// Merged into /followups — deep link lands on the retarget tab itself.
export default function RetargetRedirect() {
  redirect("/followups?tab=retarget");
}
