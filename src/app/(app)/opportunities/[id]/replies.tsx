import { CornerUpLeft, Reply, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toSafeEmailHtml } from "@/lib/sanitize-html";
import { REPLY_CLASS_LABEL } from "@/lib/reply-classify";
import { formatDateTime } from "@/lib/utils";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";

type Email = {
  id: string;
  direction: string;
  subject: string | null;
  body: string | null;
  fromEmail: string | null;
  receivedAt: Date | string | null;
  createdAt: Date | string;
  raw?: unknown;
};

const CLASS_VARIANT: Record<string, any> = { interested: "success", requested_stop: "danger", auto_reply: "muted", other: "warning" };

/**
 * Customer replies on the opportunity page — so the reply (content + classification + a
 * one-click reply) is read and acted on where you manage the opportunity, without opening
 * the inbox. Reuses the sanitiser, the classification label and the draft editor.
 */
export function OpportunityReplies({ emails, companyId, opportunityId }: { emails: Email[]; companyId?: string | null; opportunityId: string }) {
  const replies = emails.filter((e) => e.direction === "Inbound").sort((a, b) => new Date(b.receivedAt ?? b.createdAt).getTime() - new Date(a.receivedAt ?? a.createdAt).getTime());
  if (!replies.length) return null;

  return (
    <Card className="rounded-[22px] shadow-sm border-emerald-500/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CornerUpLeft className="size-4 text-emerald-700 dark:text-emerald-300" />
          ردود العميل
          <Badge variant="success">{replies.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {replies.map((e) => {
          const cls = (e.raw && typeof e.raw === "object" ? (e.raw as Record<string, unknown>)._classification : undefined) as string | undefined;
          return (
            <div key={e.id} className="rounded-[22px] border bg-emerald-500/[0.04] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  <span dir="ltr" className="truncate">{e.fromEmail}</span>
                  <span>·</span>
                  <span>{formatDateTime(e.receivedAt ?? e.createdAt)}</span>
                </div>
                {cls ? <Badge variant={CLASS_VARIANT[cls] ?? "warning"}>{REPLY_CLASS_LABEL[cls as keyof typeof REPLY_CLASS_LABEL] ?? cls}</Badge> : null}
              </div>
              <div
                dir="auto"
                className="max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_img]:my-2 [&_img]:max-h-48 [&_img]:rounded-lg"
                dangerouslySetInnerHTML={{ __html: toSafeEmailHtml(e.body || "") || "<span style='color:#999'>لا محتوى</span>" }}
              />
              <div className="mt-2.5">
                <DraftEditor
                  mode="create"
                  initial={{ toEmail: e.fromEmail ?? undefined, companyId: companyId ?? undefined, opportunityId, subject: `Re: ${e.subject ?? ""}`.trim() }}
                  trigger={<Button size="sm"><Reply className="size-4" />ردّ</Button>}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
