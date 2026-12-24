import { redirect } from "next/navigation";
// Merged into /followups — deep link lands on the schedule tab itself.
export default function ScheduleRedirect() {
  redirect("/followups?tab=schedule");
}
