import { redirect } from "next/navigation";

/** Wave 6: conversations merged into the inbox — one home for replies.
 *  No data is deleted; every message still lives on its company/opportunity
 *  and inbound replies are triaged in /inbox. Old links land there. */
export default function ThreadsPage() {
  redirect("/inbox");
}
