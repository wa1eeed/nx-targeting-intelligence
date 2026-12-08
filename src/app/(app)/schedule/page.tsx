import { redirect } from "next/navigation";
// Merged into /followups (المتابعات والجدولة).
export default function ScheduleRedirect() {
  redirect("/followups");
}
