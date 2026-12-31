import { redirect } from "next/navigation";

/** TikTok page deleted by owner decision 2026-12-31; old links go home. */
export default function SocialPage() {
  redirect("/");
}
