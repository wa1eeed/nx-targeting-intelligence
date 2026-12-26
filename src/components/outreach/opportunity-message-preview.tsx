import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import type { EmailSignature } from "@/lib/services/settings";

/**
 * «معاينة آخر رسالة / القادمة» on follow-up & retarget cards (owner
 * 2026-12-27): deciding a follow-up without seeing what was last sent — or
 * what is queued next — forced opening the opportunity. Renders the exact
 * recipient view via the same MessagePreview + renderEmailHtml the messages
 * page uses; no second preview implementation.
 */
export function OpportunityMessagePreview({
  last, next, signature,
}: {
  last?: any | null;
  next?: any | null;
  signature: EmailSignature;
}) {
  const items = [
    ...(last ? [{ e: last, label: "معاينة آخر رسالة" }] : []),
    ...(next && next.id !== last?.id ? [{ e: next, label: "معاينة القادمة" }] : []),
  ];
  if (!items.length) return null;
  return (
    <span className="inline-flex flex-wrap items-center">
      {items.map(({ e, label }) => {
        const assets = effectiveEmailAssets(e);
        const ctx = mergeContextFromEmail(e, { brand: signature.brand, sender: signature.team });
        return (
          <MessagePreview
            key={`${label}-${e.id}`}
            label={label}
            subject={applyMergeTags(e.subject, ctx)}
            html={renderEmailHtml(applyMergeTags(e.body, ctx), assets.media, { language: e.language, signature })}
            toEmail={e.toEmail}
            fromEmail={e.fromEmail}
            language={e.language}
            attachments={assets.attachments}
          />
        );
      })}
    </span>
  );
}
