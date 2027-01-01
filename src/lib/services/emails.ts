import { effectiveEmailAssets, mergeMedia, mergeAttachments, type MediaItem, type AttachmentItem } from "@/lib/email-assets";
export { effectiveEmailAssets, mergeMedia, mergeAttachments, type MediaItem, type AttachmentItem };
import { prisma } from "@/lib/prisma";
import { DISPATCHED_STATUSES } from "./campaign-gates";
import { getEmailProvider } from "@/lib/email/provider";
import { getSchedulingConfig, getResendFrom, getResendReplyTo, getReplyDomain, getFounderForwardEmail, getEmailSignature, type EmailSignature } from "./settings";
import { replyToAddress, parseReplyAddress } from "@/lib/reply-token";
import { classifyReplyIntent } from "@/lib/growth";
import { classifyReply, stripQuotedReply, REPLY_CLASS_LABEL, humanReplyWhere, type ReplyClass } from "@/lib/reply-classify";
import { logActivity } from "./activity";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import { unsubscribeUrl, unsubscribePostUrl } from "@/lib/unsubscribe";
import { toSafeEmailHtml, htmlToPlainText, plainTextToHtml } from "@/lib/sanitize-html";
import { env } from "@/lib/env";
import { Prisma, type OperationSource } from "@prisma/client";
import { assertCampaignNotStopped, evaluateSendGate, resolveContentGenerated, evaluateCooldown, isHeld, canReleaseHold, holdReasonAr, riyadhDayStartUtc, shouldApplyDeliveryStatus, isJourneyStoppedHold, journeyStopHoldReason } from "./campaign-gates";
import { logOperation } from "./logger";
import { evaluateClaimEvidence } from "@/lib/claim-evidence";
import { assertProofreading } from "@/lib/proofreading";
import {
  resolveEffectiveScheduling,
  closedReason,
  retryDelayMinutes,
} from "./scheduling";
import {
  verifyRecipientBeforeSend,
  getBounceGuardState,
  maybeNotifyBounceGuard,
  classifyProviderError,
  validateEmailSyntax,
  type BounceGuardState,
} from "./email-gate";
import { NOT_TEST_EMAIL, ownerKnownEmails } from "./test-data";
import { PRE_CONTACTED_STATUSES } from "@/lib/campaign-metrics";
import { inboxStage, inboxStageCounts } from "@/lib/inbox-funnel";

export type Eligibility = {
  eligible: boolean;
  reasons: string[];
  /** Arabic label + next step for every gate reason (UI/MCP copy source). */
  explanations: Array<{ code: string; labelAr: string; nextStepAr: string }>;
  /** Present when the delivery stop rule was evaluated (automated sends). */
  bounceGuard?: BounceGuardState;
};

/** Is this email address allowed to be contacted right now? */
export async function checkEligibility(opts: {
  toEmail: string;
  contactId?: string | null;
  campaignId?: string | null;
  opportunityId?: string | null;
  companyId?: string | null;
  /** Automated dispatch (journey auto-send / worker queue / bulk / retry):
   *  additionally governed by the master switch + spacing. A manual owner
   *  send is never blocked by those two. */
  automated?: boolean;
  /** Structural-failure requeue: the original attempt never reached the
   *  recipient, so the 48h cooldown must not punish the resend. */
  exemptCooldown?: boolean;
  /** The message being sent, so its own history never blocks itself. */
  emailId?: string;
}): Promise<Eligibility> {
  const reasons: string[] = [];
  const explanations: Eligibility["explanations"] = [];
  const email = opts.toEmail.trim().toLowerCase();

  if (!validateEmailSyntax(email).ok) {
    const gate = await verifyRecipientBeforeSend(email);
    return { eligible: false, reasons: gate.reasons, explanations: gate.explanations };
  }

  // Pre-send recipient gate (2026-12-29): suppression (address + domain),
  // this address's bounce/complaint history, repeated-bounce domain block,
  // and confirmed-NXDOMAIN MX check. Blocks the dangerous address only —
  // owner limits/window/approval modes are unchanged below.
  const globalCfgForGate = await getSchedulingConfig();
  const gate = await verifyRecipientBeforeSend(email, {
    excludeEmailId: opts.emailId,
    settings: globalCfgForGate,
  });
  for (const code of gate.reasons) if (!reasons.includes(code)) reasons.push(code);
  explanations.push(...gate.explanations);

  // Manual outreach stop — on the opportunity or company-wide. One source of truth,
  // checked here so every send path (manual queue, journey, initial) is blocked.
  if (opts.opportunityId) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: opts.opportunityId },
      select: { outreachStoppedAt: true, companyId: true, company: { select: { outreachStoppedAt: true } } },
    });
    if (opp?.outreachStoppedAt || opp?.company?.outreachStoppedAt) reasons.push("outreach_stopped");
  } else if (opts.companyId) {
    const company = await prisma.company.findUnique({ where: { id: opts.companyId }, select: { outreachStoppedAt: true } });
    if (company?.outreachStoppedAt) reasons.push("outreach_stopped");
  }

  if (opts.contactId) {
    const contact = await prisma.contact.findUnique({ where: { id: opts.contactId } });
    if (contact && (contact.emailEligibility === "Ineligible" || contact.emailEligibility === "Unsubscribed")) {
      reasons.push(`contact_${contact.emailEligibility.toLowerCase()}`);
    }
  }

  // Effective scheduling (Wave 2): global defaults + campaign overrides.
  // Every value shown in Settings is enforced here at send time.
  const globalCfg = globalCfgForGate;
  let campaign: any = null;
  if (opts.campaignId) {
    campaign = await prisma.campaign.findUnique({ where: { id: opts.campaignId } });
  }
  const eff = resolveEffectiveScheduling(globalCfg, campaign?.schedulingOverrides);
  if (campaign) {
    // Either signal stops all sending: the sendingPaused switch OR a non-active
    // campaign status (Paused/Archived/Draft). Checked here, at send time, so a
    // message scheduled before the pause is still blocked.
    if (campaign.sendingPaused || campaign.status === "Paused" || campaign.status === "Archived" || campaign.status === "Draft") {
      reasons.push("campaign_paused");
    }
    if (campaign.mode === "ResearchOnly") reasons.push("campaign_research_only");
    const sentToday = await countSentToday(campaign.id);
    if (sentToday >= eff.campaignDailyLimit) reasons.push("campaign_daily_limit_reached");
    if (eff.campaignHourlyLimit > 0) {
      const sentHour = await countSentSince(new Date(Date.now() - 3600000), campaign.id);
      if (sentHour >= eff.campaignHourlyLimit) reasons.push("campaign_hourly_limit_reached");
    }
  }
  // Send days + window (Asia/Riyadh) apply to every send, campaign or not.
  const closed = closedReason(eff);
  if (closed) reasons.push(closed);

  // 48h cooldown: no second send to same company/opportunity/recipient.
  const lastSent = await prisma.emailMessage.findFirst({
    where: {
      direction: "Outbound", sentAt: { not: null },
      status: { in: [...DISPATCHED_STATUSES] },
      OR: [
        ...(opts.opportunityId ? [{ opportunityId: opts.opportunityId }] : []),
        ...(opts.companyId ? [{ companyId: opts.companyId }] : []),
        { toEmail: email },
      ],
    },
    orderBy: { sentAt: "desc" }, select: { sentAt: true },
  });
  if (!opts.exemptCooldown && !evaluateCooldown(lastSent?.sentAt, new Date(), eff.cooldownHours).ok) reasons.push("cooldown_48h");

  // Global daily + hourly caps
  const globalSent = await countSentToday();
  if (globalSent >= eff.globalDailyLimit) reasons.push("global_daily_limit_reached");
  if (eff.hourlyLimit > 0) {
    const globalHour = await countSentSince(new Date(Date.now() - 3600000));
    if (globalHour >= eff.hourlyLimit) reasons.push("hourly_limit_reached");
  }

  // Automated dispatch: master switch + spacing between automated sends.
  if (opts.automated) {
    if (!eff.masterAutoSend) reasons.push("auto_send_disabled");
    if (eff.spacingMinutes > 0) {
      const lastAny = await prisma.emailMessage.findFirst({
        where: { direction: "Outbound", sentAt: { not: null }, status: { in: [...DISPATCHED_STATUSES] } },
        orderBy: { sentAt: "desc" }, select: { sentAt: true },
      });
      if (lastAny?.sentAt && Date.now() - new Date(lastAny.sentAt).getTime() < eff.spacingMinutes * 60000) {
        reasons.push("send_spacing");
      }
    }
  }

  // One delivery stop rule, fully controlled from Settings → سلامة
  // الإرسال. It applies to AUTOMATED sending only; a deliberate manual
  // owner send is never stopped by it. When the owner chooses
  // «الرسائل الأولى لعناوين جديدة فقط», a follow-up to an address that
  // already received a message successfully keeps going, while a first
  // automated message to a never-delivered address waits. Complaints stop
  // all automated sending regardless of that scope.
  let bounceGuard: BounceGuardState | undefined;
  if (opts.automated) {
    bounceGuard = await getBounceGuardState(new Date(), eff).catch(() => undefined);
    if (bounceGuard?.blocked) {
      let stoppedByBounceRule = bounceGuard.bounceBlocked;
      if (stoppedByBounceRule && bounceGuard.scope === "new_addresses_only") {
        const previouslyDelivered = await prisma.emailMessage.findFirst({
          where: {
            direction: "Outbound",
            toEmail: email,
            status: { in: ["Delivered", "Opened", "Clicked"] },
            ...(opts.emailId ? { id: { not: opts.emailId } } : {}),
          },
          select: { id: true },
        }).catch(() => null);
        if (previouslyDelivered) stoppedByBounceRule = false;
      }
      if (stoppedByBounceRule || bounceGuard.complaintBlocked) {
        reasons.push("bounce_guard_stop");
        explanations.push({
          code: "bounce_guard_stop",
          labelAr: bounceGuard.reasonAr ?? "أوقفنا الإرسال التلقائي مؤقتاً لأن نسبة الرسائل المرتدة تجاوزت الحد اللي اخترته في الإعدادات",
          nextStepAr: bounceGuard.nextStepAr ?? "",
        });
        await maybeNotifyBounceGuard(bounceGuard).catch(() => false);
      }
    }
  }

  return { eligible: reasons.length === 0, reasons, explanations, bounceGuard };
}

export async function countSentToday(campaignId?: string) {
  const start = riyadhDayStartUtc(); // Asia/Riyadh day, not server timezone
  return prisma.emailMessage.count({
    where: {
      direction: "Outbound",
      sentAt: { gte: start },
      status: { in: [...DISPATCHED_STATUSES] },
      // Test-company sends never eat the owner's real daily quota.
      AND: [NOT_TEST_EMAIL as any],
      ...(campaignId ? { campaignId } : {}),
    },
  });
}

export async function countSentSince(since: Date, campaignId?: string) {
  return prisma.emailMessage.count({
    where: {
      direction: "Outbound",
      sentAt: { gte: since },
      status: { in: [...DISPATCHED_STATUSES] },
      AND: [NOT_TEST_EMAIL as any],
      ...(campaignId ? { campaignId } : {}),
    },
  });
}


export type DraftInput = {
  toEmail: string;
  subject: string;
  body: string;
  language?: string;
  companyId?: string | null;
  contactId?: string | null;
  opportunityId?: string | null;
  campaignId?: string | null;
  targetingReason?: string;
  languageReason?: string;
  companyAnalysis?: string;
  formatRationale?: string;
  targetingAdvice?: string;
  media?: MediaItem[];
  attachments?: AttachmentItem[];
  inheritCampaignAssets?: boolean;
  journeyStepId?: string | null;
  abVariant?: string | null;
  fromEmail?: string;
  /** false = template placeholder, content not generated yet (send gate). */
  contentGenerated?: boolean;
};

export async function createEmailDraft(input: DraftInput, source: OperationSource = "mcp") {
  // Stop gate (owner 2026-12-26): a stopped campaign accepts NO new drafts
  // at all — journey drafts included. Draft preparation stops with the
  // campaign and resumes only when it resumes; open/click TRACKING of
  // already-sent mail continues (that is measurement, not preparation).
  // Orphan bypass guard: a draft tied to an opportunity inherits that
  // opportunity's campaign — omitting campaignId must not detach stopped
  // work into sendable no-campaign mail.
  let campaignId = input.campaignId ?? undefined;
  if (!campaignId && input.opportunityId) {
    const opp = await prisma.opportunity.findUnique({ where: { id: input.opportunityId }, select: { campaignId: true } }).catch(() => null);
    campaignId = opp?.campaignId ?? undefined;
  }
  if (campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { status: true, mode: true } });
    assertCampaignNotStopped(campaign?.status);
    if (campaign?.mode === "ResearchOnly") {
      throw new Error("campaign_research_only: هذي الحملة بحث بس، بدون رسائل — ما نكتب ولا نرسل.");
    }
  }
  // Proofreading gate (owner 2026-12-30): no tanween, no duplicated words or
  // stacked opening verbs («شفنا أعجبنا») in a human/MCP-written draft.
  // System journey drafts are still created so the step does not refire
  // forever; approveEmail below blocks them from ever being approved/sent
  // until the text is fixed.
  if (source !== "system") assertProofreading({ subject: input.subject, body: input.body });
  return prisma.emailMessage.create({
    data: {
      direction: "Outbound",
      status: "Draft",
      toEmail: input.toEmail.trim().toLowerCase(),
      subject: input.subject,
      body: input.body,
      language: input.language ?? "ar",
      companyId: input.companyId ?? undefined,
      contactId: input.contactId ?? undefined,
      opportunityId: input.opportunityId ?? undefined,
      campaignId,
      targetingReason: input.targetingReason,
      languageReason: input.languageReason,
      companyAnalysis: input.companyAnalysis,
      formatRationale: input.formatRationale,
      targetingAdvice: input.targetingAdvice,
      media: (input.media ?? []) as any,
      attachments: (input.attachments ?? []) as any,
      inheritCampaignAssets: input.inheritCampaignAssets ?? true,
      journeyStepId: input.journeyStepId ?? undefined,
      abVariant: input.abVariant ?? undefined,
      contentGenerated: resolveContentGenerated(input.body, input.contentGenerated),
      fromEmail: input.fromEmail ?? env.resendFrom ?? undefined,
    },
  });
}

/** Edit a draft/approved outbound email. Editing an approved email reverts it
 *  to Draft so it must be re-approved before sending. */
export async function updateEmailDraft(id: string, input: Partial<DraftInput>) {
  const email = await prisma.emailMessage.findUnique({ where: { id }, include: { campaign: { select: { status: true } } } });
  if (!email) throw new Error("email not found");
  if (email.direction !== "Outbound") throw new Error("only outbound emails can be edited");
  // Stop gate: no content generation/editing while the campaign is stopped.
  assertCampaignNotStopped(email.campaign?.status);
  if (!["Draft", "Approved"].includes(email.status)) {
    throw new Error("only draft or approved emails can be edited");
  }
  // Proofreading gate on the resulting text whenever subject/body change:
  // an edit that leaves tanween or a duplicated word in place is refused
  // with the offending word named. Media-only edits are not blocked.
  if (input.subject !== undefined || input.body !== undefined) {
    assertProofreading({ subject: input.subject ?? email.subject, body: input.body ?? email.body });
  }
  const data: Record<string, unknown> = {};
  const set = (k: string, v: unknown) => {
    if (v !== undefined) data[k] = v;
  };
  set("subject", input.subject);
  set("body", input.body);
  set("language", input.language);
  set("targetingReason", input.targetingReason);
  set("languageReason", input.languageReason);
  set("companyAnalysis", input.companyAnalysis);
  set("formatRationale", input.formatRationale);
  set("targetingAdvice", input.targetingAdvice);
  if (input.media) data.media = input.media as any;
  if (input.attachments) data.attachments = input.attachments as any;
  if (input.inheritCampaignAssets !== undefined) data.inheritCampaignAssets = input.inheritCampaignAssets;
  if (input.toEmail) data.toEmail = input.toEmail.trim().toLowerCase();
  // Re-resolve the generated flag whenever the body changes (or is asserted):
  // writing real content over a placeholder makes it generated; writing a
  // placeholder back makes it ungenerated again.
  if (input.body !== undefined || input.contentGenerated !== undefined) {
    data.contentGenerated = resolveContentGenerated(input.body ?? email.body, input.contentGenerated);
    // Editing content never un-holds a journey-stopped / review-held draft.
    if (data.contentGenerated && !isJourneyStoppedHold((email as any).sendHoldReason) && (email as any).sendHoldReason !== "human_review_overdue") {
      data.sendHoldReason = null;
    }
  }
  // Any content edit forces re-approval.
  if (email.status === "Approved") {
    data.status = "Draft";
    data.approvedAt = null;
    data.approvedBy = null;
  }
  return prisma.emailMessage.update({ where: { id }, data });
}

/** Build the final HTML: activity image(s) first as the message introduction,
 *  then the body, then any video links. Image captions are alt text only —
 *  never a visible description under the image (owner 2027-01-01). This one
 *  function feeds both the actual send and every «شكل الرسالة عند العميل»
 *  preview, so they stay identical. */
export function withMedia(body: string, media: unknown): string {
  const items = (Array.isArray(media) ? (media as MediaItem[]) : [])
    .filter((m) => typeof m.url === "string" && /^https:\/\//i.test(m.url));
  if (!items.length) return body;
  const escAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const images = items
    .filter((m) => m.type === "image")
    .map((m) => `<p style="margin:0 0 18px"><img src="${escAttr(m.url)}" alt="${escAttr(m.caption ?? "")}" style="max-width:100%;height:auto;border-radius:8px;display:block" /></p>`)
    .join("\n");
  const videos = items
    .filter((m) => m.type !== "image")
    .map((m) => `<p>▶ <a href="${escAttr(m.url)}">${escAttr(m.caption || "مشاهدة الفيديو")}</a></p>`)
    .join("\n");
  return [images, body, videos].filter(Boolean).join("\n");
}

/** Wrap the body (+media) in a clean, branded, RTL-aware HTML email shell so
 *  every message looks organized regardless of how the body was written. */
function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function linkHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}
/** Render the platform-managed signature block (if enabled and has content). */
function signatureHtml(sig?: EmailSignature): string {
  if (!sig || !sig.enabled) return "";
  const lines: string[] = [];
  if (sig.closing) lines.push(esc(sig.closing));
  if (sig.team) lines.push(`<strong style="color:#111827">${esc(sig.team)}</strong>`);
  const contact: string[] = [];
  if (sig.phone) contact.push(`${esc(sig.contactLabel || "للتواصل")}: <span dir="ltr">${esc(sig.phone)}</span>`);
  if (sig.brand) contact.push(esc(sig.brand));
  const idLine: string[] = [];
  if (sig.email) idLine.push(esc(sig.email));
  if (sig.website) idLine.push(`<a href="${linkHref(sig.website)}" style="color:#4f46e5;text-decoration:none">${esc(sig.website)}</a>`);
  if (idLine.length) contact.push(`<span dir="ltr">${idLine.join(" | ")}</span>`);
  const body = [lines.join("<br/>"), contact.join("<br/>")].filter(Boolean).join("<br/><br/>");
  if (!body) return "";
  return `<div style="margin-top:22px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:14px;color:#475569;line-height:1.9">${body}</div>`;
}

/** Turn a body into clean, safe HTML: plain text becomes paragraphs, and an
 *  already-HTML body is passed through an allowlist sanitizer. This is the single
 *  choke point used by both the actual send and every in-app preview, so no raw
 *  tags or unsafe markup ever reach the recipient or the screen. */
export function normalizeBodyHtml(body: string): string {
  return toSafeEmailHtml(body);
}

export function renderEmailHtml(
  body: string,
  media: unknown,
  opts?: { language?: string; signature?: EmailSignature; unsubscribeUrl?: string },
): string {
  const inner = withMedia(normalizeBodyHtml(body), media);
  const isEn = opts?.language === "en";
  const dir = isEn ? "ltr" : "rtl";
  const align = isEn ? "left" : "right";
  const brand = opts?.signature?.brand || "";
  const unsub = opts?.unsubscribeUrl
    ? `<div style="max-width:600px;margin:10px auto 0;padding:0 16px;font-family:'Tajawal',Arial,Helvetica,sans-serif;font-size:11px;color:#9aa0a6;text-align:center;direction:${dir};">${
        isEn
          ? `You received this because we reached out about a business opportunity. If you'd rather not hear from us, <a href="${opts.unsubscribeUrl}" style="color:#9aa0a6;text-decoration:underline;">unsubscribe</a>.`
          : `وصلتك هذه الرسالة لأننا تواصلنا معك بخصوص فرصة عمل. إن لم تعد ترغب باستقبال رسائلنا، <a href="${opts.unsubscribeUrl}" style="color:#9aa0a6;text-decoration:underline;">إلغاء الاشتراك</a>.`
      }</div>`
    : "";
  return `<!DOCTYPE html><html dir="${dir}" lang="${isEn ? "en" : "ar"}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f4f5f7;">
  <div style="max-width:600px;margin:0 auto;padding:24px 16px;font-family:'Tajawal',Arial,Helvetica,sans-serif;color:#1f2933;direction:${dir};text-align:${align};">
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
      <div style="height:4px;background:linear-gradient(90deg,#4f46e5,#06b6d4);"></div>
      ${brand ? `<div style="padding:26px 28px 6px;font-size:18px;font-weight:700;color:#111827;">${esc(brand)}</div>` : ""}
      <div style="padding:4px 28px 28px;font-size:15px;line-height:1.9;">${inner}${signatureHtml(opts?.signature)}</div>
    </div>
  </div>
  ${unsub}
</body></html>`;
}

/** Map stored attachments [{filename,url}] to the provider's shape. */
function toProviderAttachments(raw: unknown) {
  const items = Array.isArray(raw) ? (raw as AttachmentItem[]) : [];
  return items
    .filter((a) => a && a.url && a.filename)
    .map((a) => ({ filename: a.filename, path: a.url }));
}

/**
 * Approve a draft. From the UI the manager may always approve. From MCP,
 * approval is only allowed when the linked campaign is in RestrictedAutoSend
 * mode — otherwise approval stays a human action (ManualApproval / ResearchOnly).
 */
export async function approveEmail(id: string, by: string, source: OperationSource) {
  const email = await prisma.emailMessage.findUnique({ where: { id }, include: { campaign: true, company: true, opportunity: { select: { evidence: true } } } });
  if (!email) throw new Error("email not found");
  if (email.direction !== "Outbound") throw new Error("only outbound emails can be approved");
  // Re-approving Sent/Bounced/Queued mail would re-arm it for a second send.
  if (email.status !== "Draft") {
    throw new Error(`not_approvable: الرسالة بحالة ${email.status} — الاعتماد للمسودات فقط.`);
  }
  if (email.campaign?.mode === "ResearchOnly") {
    throw new Error("campaign_research_only: هذي الحملة بحث بس، بدون رسائل — ما فيها اعتماد ولا إرسال.");
  }

  // Stop + send gates: a stopped campaign approves nothing, and ungenerated
  // template content can never be approved.
  assertCampaignNotStopped(email.campaign?.status);
  if (email.campaign?.sendingPaused) {
    throw new Error("campaign_paused: إرسال الحملة متوقف مؤقتاً — الاعتماد مجمّد حتى الاستئناف.");
  }
  if (!email.contentGenerated) {
    throw new Error("content_not_generated: محتوى الرسالة غير مولّد بعد (قالب مؤقت) — ولّد المحتوى الحقيقي أولاً ثم اعتمد.");
  }
  if (isHeld(email as any)) {
    throw new Error(`held: ${holdReasonAr((email as any).sendHoldReason)} — حرّر الحجز من الطابور أولاً إن كان قرارك الإرسال.`);
  }
  // Recipient gate at approval too (2026-12-29): a bounced/complained/
  // suppressed/NXDOMAIN address is refused here with the Arabic reason,
  // not discovered later at dispatch. Send time re-checks regardless.
  const gateAtApproval = await verifyRecipientBeforeSend(email.toEmail, { excludeEmailId: email.id });
  if (!gateAtApproval.ok) {
    const first = gateAtApproval.explanations[0];
    await prisma.emailMessage.update({
      where: { id: email.id },
      data: { sendHoldReason: gateAtApproval.reasons[0], holdUntil: null } as any,
    }).catch(() => {});
    throw new Error(`${gateAtApproval.reasons[0]}: ${first?.labelAr} — ${first?.nextStepAr}`);
  }
  // Claim-evidence gate (2026-12-27): no approval for a factual claim about
  // the company (above all "no website") without dated evidence, and never
  // when the record itself contradicts the claim. Bulk approve inherits this.
  // Proofreading gate at approval too (owner 2026-12-30): covers drafts
  // created before the gate existed and system journey drafts. Bulk approve
  // and journey auto-send inherit it via approveEmail.
  assertProofreading({ subject: email.subject, body: email.body });
  const claimGate = evaluateClaimEvidence({
    subject: email.subject, body: email.body,
    targetingReason: email.targetingReason, companyAnalysis: email.companyAnalysis,
    company: email.company, opportunityEvidence: email.opportunity?.evidence,
  });
  if (!claimGate.ok) throw new Error(claimGate.reasons.join(" "));
  if (source === "mcp") {
    const mode = email.campaign?.mode;
    if (mode !== "RestrictedAutoSend") {
      throw new Error("mcp_approval_not_allowed: campaign is not in RestrictedAutoSend mode");
    }
  }

  return prisma.emailMessage.update({
    where: { id },
    data: { status: "Approved", approvedAt: new Date(), approvedBy: by, sendHoldReason: null, holdUntil: null } as any,
  });
}

/** Release a held draft back to the decision queue (owner action, Wave 0).
 *  Only closing_held / human_review_overdue are releasable; the message
 *  returns to Draft unapproved, so release never sends anything by itself. */
export async function releaseEmailHold(id: string, by: string) {
  const email = await prisma.emailMessage.findUnique({ where: { id }, include: { campaign: { select: { status: true, sendingPaused: true } } } });
  if (email?.campaign && (email.campaign.sendingPaused || email.campaign.status !== "Active")) {
    throw new Error("campaign_paused: الحملة موقوفة — كل شيء مجمّد حتى الاستئناف.");
  }
  if (!email) throw new Error("email not found");
  if (!canReleaseHold(email as any)) {
    throw new Error(`not_releasable: ${holdReasonAr((email as any).sendHoldReason)}`);
  }
  const updated = await prisma.emailMessage.update({
    where: { id },
    data: { status: "Draft", approvedAt: null, approvedBy: null, sendHoldReason: null, holdUntil: null } as any,
  });
  await logOperation({
    tool: "email.release_hold",
    source: "ui",
    summary: `تحرير حجز رسالة إلى ${email.toEmail} (${holdReasonAr((email as any).sendHoldReason)}) بواسطة ${by} — عادت مسودة بانتظار قرار`,
    detail: { emailId: id, releasedReason: (email as any).sendHoldReason, by },
  }).catch(() => {});
  return updated;
}

/** Reject a pending draft from the queue (owner decision): deletes the
 *  Draft/Approved message with an audit entry. Sent/failed history is never
 *  deletable through this path. */
export async function rejectEmailDraft(id: string, by: string) {
  const email = await prisma.emailMessage.findUnique({ where: { id }, include: { campaign: { select: { status: true, sendingPaused: true } } } });
  if (email?.campaign && (email.campaign.sendingPaused || email.campaign.status !== "Active")) {
    throw new Error("campaign_paused: الحملة موقوفة — كل شيء مجمّد حتى الاستئناف.");
  }
  if (!email) throw new Error("email not found");
  if (!["Draft", "Approved"].includes(email.status)) throw new Error("only pending drafts can be rejected");
  await prisma.emailMessage.delete({ where: { id } });
  await logOperation({
    tool: "email.reject_draft", source: "ui",
    summary: `رفض مسودة إلى ${email.toEmail} (${email.subject}) بواسطة ${by}`,
    detail: { emailId: id, toEmail: email.toEmail, subject: email.subject, by },
  }).catch(() => {});
  return { ok: true as const };
}

/** Defer a pending draft: held until now+days, back to unapproved Draft.
 *  Releasable early from the held lane. Never sends anything. */
export async function deferEmailDraft(id: string, by: string, days = 3) {
  const email = await prisma.emailMessage.findUnique({ where: { id }, include: { campaign: { select: { status: true, sendingPaused: true } } } });
  if (email?.campaign && (email.campaign.sendingPaused || email.campaign.status !== "Active")) {
    throw new Error("campaign_paused: الحملة موقوفة — كل شيء مجمّد حتى الاستئناف.");
  }
  if (!email) throw new Error("email not found");
  if (!["Draft", "Approved"].includes(email.status)) throw new Error("only pending drafts can be deferred");
  const holdUntil = new Date(Date.now() + Math.max(1, days) * 86400000);
  const updated = await prisma.emailMessage.update({
    where: { id },
    data: { status: "Draft", approvedAt: null, approvedBy: null, sendHoldReason: "deferred_by_owner", holdUntil } as any,
  });
  await logOperation({
    tool: "email.defer_draft", source: "ui",
    summary: `تأجيل مسودة إلى ${email.toEmail} حتى ${holdUntil.toISOString()} بواسطة ${by}`,
    detail: { emailId: id, holdUntil: holdUntil.toISOString(), by },
  }).catch(() => {});
  return updated;
}


/** Stage truth (2027-01-01): «تم التواصل» advances on ACTUAL dispatch.
 *  Hundreds of mails had gone out while 268 opps still sat at Qualified
 *  and 27 at Contacted, corrupting the funnel and the reply-rate
 *  denominator. Only pre-contacted stages move; later stages (and
 *  OnHold/Won/Lost) never regress. Idempotent: safe on retry/alreadySent. */
export async function advanceOpportunityToContacted(opportunityId: string | null | undefined): Promise<boolean> {
  if (!opportunityId) return false;
  const res = await prisma.opportunity.updateMany({
    where: { id: opportunityId, status: { in: [...PRE_CONTACTED_STATUSES] as any } },
    data: { status: "Contacted" },
  }).catch(() => ({ count: 0 }));
  if (res.count > 0) {
    await logActivity({
      type: "status_change",
      summary: "تم التواصل — طلعت أول رسالة فعلياً",
      opportunityId, source: "system",
      meta: { to: "Contacted", reason: "first_dispatch" },
    }).catch(() => {});
  }
  return res.count > 0;
}

/**
 * Send an approved email. Enforces: must be Approved, must pass eligibility,
 * idempotency key prevents duplicate sends. MCP can never bypass these checks.
 */
export async function sendApprovedEmail(opts: { id: string; idempotencyKey?: string; automated?: boolean; manual?: boolean }) {
  const email = await prisma.emailMessage.findUnique({
    where: { id: opts.id },
    include: { campaign: true, company: true, contact: true, opportunity: true },
  });
  if (!email) throw new Error("email not found");
  if (email.direction !== "Outbound") throw new Error("not an outbound email");

  // Idempotency: if already sent, return existing result.
  if (["Sent", "Delivered", "Opened", "Clicked", "Queued"].includes(email.status)) {
    if (email.sentAt) await advanceOpportunityToContacted(email.opportunityId);
    return { ok: true as const, alreadySent: true, providerMessageId: email.providerMessageId };
  }
  // Send gate (campaign-gates A): approved + generated + campaign active +
  // not suppressed, all re-checked at send time. A held message stays in the
  // queue with its reason recorded and an audit entry — it is never sent.
  const suppressedRow = await prisma.suppression.findUnique({
    where: { email: email.toEmail.trim().toLowerCase() },
    select: { id: true },
  });
  if (isHeld(email as any) && !(opts.manual && (email as any).sendHoldReason === "temporary_failure")) {
    return { ok: false as const, error: (email as any).sendHoldReason ?? "held_until", reasons: [(email as any).sendHoldReason ?? "held_until"] };
  }
  const gate = evaluateSendGate({
    status: email.status === "Failed" && email.approvedAt ? "Approved" : email.status, // Failed retry path
    contentGenerated: email.contentGenerated,
    campaignStatus: email.campaign?.status,
    campaignSendingPaused: email.campaign?.sendingPaused,
    suppressed: !!suppressedRow,
  });
  if (!gate.ok) {
    const reason = gate.reasons[0];
    // campaign_paused is campaign state, not a message hold: persisting it
    // as sendHoldReason dropped the message out of the ready lane, the
    // unified queue AND the frozen counter. Frozen visibility derives from
    // the campaign itself; resume needs no per-message unhold.
    if (reason !== "campaign_paused") {
      await prisma.emailMessage.update({ where: { id: email.id }, data: { sendHoldReason: reason } }).catch(() => {});
    }
    await logOperation({
      tool: "email.send_gate",
      source: "system",
      status: "error",
      summary: `حُجز إرسال رسالة ${email.id} إلى ${email.toEmail}: ${gate.reasons.join(", ")}`,
      detail: { emailId: email.id, campaignId: email.campaignId, reasons: gate.reasons },
    });
    return { ok: false as const, error: reason, reasons: gate.reasons };
  }

  // Claim-evidence gate re-checked at send time: evidence recorded after
  // approval can contradict the claim (or approval predates the gate).
  const claimGate = evaluateClaimEvidence({
    subject: email.subject, body: email.body,
    targetingReason: email.targetingReason, companyAnalysis: email.companyAnalysis,
    company: email.company, opportunityEvidence: email.opportunity?.evidence,
  });
  if (!claimGate.ok) {
    await logOperation({
      tool: "email.claim_evidence_gate", source: "system", status: "error",
      summary: `حُجز إرسال رسالة ${email.id} إلى ${email.toEmail}: ادعاء بلا دليل كافٍ`,
      detail: { emailId: email.id, campaignId: email.campaignId, reasons: claimGate.reasons, claims: claimGate.claims },
    }).catch(() => {});
    return { ok: false as const, error: "claim_evidence_missing", reasons: claimGate.reasons };
  }

  const elig = await checkEligibility({
    toEmail: email.toEmail,
    contactId: email.contactId,
    campaignId: email.campaignId,
    opportunityId: email.opportunityId,
    companyId: email.companyId,
    automated: opts.automated,
    emailId: email.id,
    // A requeued structural failure never reached the recipient: no
    // cooldown, and (sentAt is still null) it never counted against the
    // daily cap or a journey step.
    exemptCooldown: (email as any).requeueCount > 0 && (email as any).failureKind === "structural" && !email.sentAt,
  });
  if (!elig.eligible) {
    // Record the exact hold reason on the message for address-level gate
    // blocks, so the queue card says WHY in Arabic instead of a generic
    // "ineligible". Campaign/window/cap reasons are state, not a hold.
    const GATE_HOLDS = ["invalid_email", "suppressed", "suppressed_domain", "recipient_bounced_before", "recipient_complained_before", "domain_bounce_blocked", "domain_nxdomain"];
    const hold = elig.reasons.find((r) => GATE_HOLDS.includes(r));
    if (hold) {
      await prisma.emailMessage.update({
        where: { id: email.id },
        data: { sendHoldReason: hold, holdUntil: null } as any,
      }).catch(() => {});
      await logOperation({
        tool: "email.recipient_gate", source: "system", status: "error",
        summary: `بوابة البريد منعت الإرسال إلى ${email.toEmail}: ${elig.explanations.find((x) => x.code === hold)?.labelAr ?? hold}`,
        detail: { emailId: email.id, campaignId: email.campaignId, reasons: elig.reasons, explanations: elig.explanations },
      }).catch(() => {});
    }
    return { ok: false as const, error: "ineligible", reasons: elig.reasons, explanations: elig.explanations, bounceGuard: elig.bounceGuard };
  }

  // De-dup: never send the exact same message (same recipient + subject + body)
  // twice. A different follow-up to the same recipient is allowed.
  const duplicate = await prisma.emailMessage.findFirst({
    where: {
      id: { not: email.id },
      direction: "Outbound",
      toEmail: email.toEmail,
      subject: email.subject,
      body: email.body,
      status: { in: ["Queued", "Sent", "Delivered", "Opened", "Clicked"] },
    },
  });
  if (duplicate) {
    return { ok: false as const, error: "duplicate_message" };
  }

  const from = email.fromEmail || (await getResendFrom());
  if (!from) return { ok: false as const, error: "no_from_address", failureKind: "structural" as const, failureCode: "invalid_from_address" };
  // Per-message Reply-To on the inbound subdomain (reply.nx.sa) when configured, so a
  // reply resolves straight to this message/opportunity; else the global Reply-To.
  const replyDomain = await getReplyDomain();
  let replyTo = replyDomain ? replyToAddress(email.id, replyDomain) : await getResendReplyTo();
  // Show a friendly display name on the token reply address, so the customer sees
  // e.g. "NX Solutions" in their reply's To field instead of the raw token.
  if (replyDomain && replyTo && !/</.test(replyTo)) {
    const fromName = (/^\s*"?([^"<]+?)"?\s*</.exec(from)?.[1] || "").trim();
    if (fromName) replyTo = `${fromName} <${replyTo}>`;
  }
  const signature = await getEmailSignature();

  const idempotencyKey = opts.idempotencyKey || `email_${email.id}`;

  const provider = getEmailProvider();
  if (!provider.configured) {
    return { ok: false as const, error: "provider_not_configured", failureKind: "structural" as const, failureCode: "invalid_api_key" };
  }

  // Merge the campaign's default assets (brochure, catalogue, …) into this
  // message unless the draft opted out. Draft-specific assets come first.
  const { media: finalMedia, attachments: finalAttachments } = effectiveEmailAssets(email as any);

  // Resolve merge tags ({{company}}, {{contact}}, …) at send time, against the
  // linked company/contact/opportunity. The stored draft keeps its raw tags.
  const ctx = mergeContextFromEmail(email as any, { brand: signature?.brand, sender: signature?.team });
  const finalSubject = applyMergeTags(email.subject, ctx);
  const finalBody = applyMergeTags(email.body, ctx);

  // Atomic claim: only the caller that flips Approved/Failed→Queued sends;
  // a concurrent tick/webhook/manual send loses and returns alreadySent.
  const claim = await prisma.emailMessage.updateMany({
    where: { id: email.id, status: { in: ["Approved", "Failed"] } },
    data: { status: "Queued", idempotencyKey },
  });
  if (claim.count === 0) {
    return { ok: true as const, alreadySent: true, providerMessageId: email.providerMessageId };
  }

  const res = await provider.send({
    to: email.toEmail,
    from,
    subject: finalSubject,
    html: renderEmailHtml(finalBody, finalMedia, { language: email.language, signature, unsubscribeUrl: unsubscribeUrl(email.toEmail) }),
    // Plain-text alternative part extracted from the clean HTML body — better
    // deliverability and a readable fallback in text-only clients.
    text: htmlToPlainText(toSafeEmailHtml(finalBody)),
    idempotencyKey,
    attachments: toProviderAttachments(finalAttachments),
    replyTo: replyTo || undefined,
    headers: {
      "List-Unsubscribe": `<${unsubscribePostUrl(email.toEmail)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });

  if (!res.ok) {
    // Classify BEFORE deciding retry (2026-12-29): a structural failure
    // (unverified domain, bad key, provider account) will fail identically
    // on every retry — burning attempts and hiding the real cause. It is
    // parked as structural_failure for explicit requeue once fixed, and
    // never consumed a send (sentAt stays null). Transient failures keep
    // the bounded auto-retry. A recipient-invalid verdict suppresses the
    // address. Bounced/complained are webhook outcomes, never retried here.
    const failure = classifyProviderError(res.error);
    const cfg = await getSchedulingConfig();
    const events = Array.isArray(email.deliveryEvents) ? [...(email.deliveryEvents as unknown[])] : [];
    const attempt = events.filter((e: any) => e?.type === "send_failed").length + 1;
    events.push({
      type: "send_failed", attempt, at: new Date().toISOString(), error: res.error,
      failureKind: failure.kind, failureCode: failure.code,
    });
    const willRetry = failure.kind === "transient" && attempt <= cfg.retryMax;
    await prisma.emailMessage.update({
      where: { id: email.id },
      data: {
        status: "Failed",
        deliveryEvents: events as any,
        failureKind: failure.kind,
        failureCode: failure.code,
        failureAt: new Date(),
        // The FIRST provider error is preserved verbatim across requeues.
        originalFailure: (email as any).originalFailure ?? res.error,
        sendHoldReason: failure.kind === "structural"
          ? "structural_failure"
          : failure.kind === "recipient"
            ? "recipient_invalid"
            : willRetry ? "temporary_failure" : null,
        holdUntil: willRetry ? new Date(Date.now() + retryDelayMinutes(attempt, cfg.retryBackoffMinutes) * 60000) : null,
      } as any,
    });
    if (failure.kind === "recipient") {
      await addSuppression(email.toEmail, `المزود رفض العنوان كغير صالح: ${res.error}`).catch(() => {});
    }
    if (failure.kind === "structural") {
      const { createNotification } = await import("./notifications-center");
      await createNotification({
        kind: "deliverability",
        title: `فشل بنيوي عند مزود البريد: ${failure.labelAr}`,
        body: `رسالة إلى ${email.toEmail} ما طلعت أصلاً. الخطوة التالية: ${failure.nextStepAr}`,
        href: "/messages",
        dedupeKey: `structural-failure:${failure.code}:${new Date().toISOString().slice(0, 10)}`,
      }).catch(() => {});
    }
    return { ok: false as const, error: res.error, willRetry, attempt, failureKind: failure.kind, failureCode: failure.code, failureLabelAr: failure.labelAr, nextStepAr: failure.nextStepAr };
  }

  await prisma.emailMessage.update({
    where: { id: email.id },
    data: { status: "Sent", sentAt: new Date(), providerMessageId: res.providerMessageId, sendHoldReason: null, holdUntil: null } as any,
  });
  await advanceOpportunityToContacted(email.opportunityId);
  return { ok: true as const, providerMessageId: res.providerMessageId };
}

/**
 * Send a TEST copy of a draft to an arbitrary address (the manager's own
 * inbox) so they can see exactly what the customer will receive — same body,
 * signature, inline media and attachments (including inherited campaign
 * assets). It does NOT touch the draft, create a pipeline record, check
 * eligibility, or require approval. Subject is prefixed with [اختبار].
 */
export async function sendTestEmail(opts: { id: string; toEmail: string }) {
  const to = opts.toEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    return { ok: false as const, error: "invalid_email" };
  }
  const email = await prisma.emailMessage.findUnique({
    where: { id: opts.id },
    include: { campaign: true, company: true, contact: true, opportunity: true },
  });
  if (!email) return { ok: false as const, error: "not_found" };
  if (email.direction !== "Outbound") return { ok: false as const, error: "not_outbound" };
  if (email.campaign && (email.campaign.sendingPaused || email.campaign.status !== "Active" || email.campaign.mode === "ResearchOnly")) {
    return { ok: false as const, error: "campaign_paused" };
  }

  const provider = getEmailProvider();
  if (!provider.configured) return { ok: false as const, error: "provider_not_configured" };
  const from = email.fromEmail || (await getResendFrom());
  if (!from) return { ok: false as const, error: "no_from_address" };
  const signature = await getEmailSignature();

  const { media: finalMedia, attachments: finalAttachments } = effectiveEmailAssets(email as any);

  const ctx = mergeContextFromEmail(email as any, { brand: signature?.brand, sender: signature?.team });
  const res = await provider.send({
    to,
    from,
    subject: `[اختبار] ${applyMergeTags(email.subject, ctx)}`,
    html: renderEmailHtml(applyMergeTags(email.body, ctx), finalMedia, { language: email.language, signature, unsubscribeUrl: unsubscribeUrl(to) }),
    attachments: toProviderAttachments(finalAttachments),
    replyTo: (await getResendReplyTo()) || undefined,
  });
  if (!res.ok) return { ok: false as const, error: res.error };
  return { ok: true as const, to };
}

export async function getEmailHistory(opts: {
  companyId?: string;
  campaignId?: string;
  direction?: string;
  status?: string;
  take?: number;
  skip?: number;
  /** Test-company mail excluded by default; explicit companyId shows it. */
  includeTest?: boolean;
}) {
  const where: Prisma.EmailMessageWhereInput = {};
  if (!opts.includeTest && !opts.companyId) where.AND = [NOT_TEST_EMAIL as any];
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.campaignId) where.campaignId = opts.campaignId;
  if (opts.direction) where.direction = opts.direction as any;
  if (opts.status) where.status = opts.status as any;
  const take = Math.min(opts.take ?? 50, 100);
  const [items, total] = await Promise.all([
    prisma.emailMessage.findMany({
      where,
      take,
      skip: opts.skip ?? 0,
      orderBy: { createdAt: "desc" },
      include: { company: true, contact: true, campaign: true },
    }),
    prisma.emailMessage.count({ where }),
  ]);
  return { items, total };
}

/**
 * Sending health: delivery / open / bounce / complaint rates plus the suppression
 * size, so the manager can watch sender reputation. Bounce and complaint rates
 * are the ones that get a domain throttled or blocked, so they carry thresholds.
 */
export async function getSendingHealth() {
  const [rows, suppressions] = await Promise.all([
    prisma.emailMessage.groupBy({
      by: ["status"],
      where: { direction: "Outbound", AND: [NOT_TEST_EMAIL as any] },
      _count: { _all: true },
    }),
    prisma.suppression.count(),
  ]);
  const by = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  const sent = by("Sent") + by("Delivered") + by("Opened") + by("Clicked") + by("Bounced") + by("Complained");
  const delivered = by("Delivered") + by("Opened") + by("Clicked");
  const opened = by("Opened") + by("Clicked");
  const clicked = by("Clicked");
  const bounced = by("Bounced");
  const complained = by("Complained");
  const pct = (n: number) => (sent > 0 ? Math.round((n / sent) * 1000) / 10 : 0);
  return {
    sent,
    delivered,
    opened,
    clicked,
    bounced,
    complained,
    suppressions,
    deliveryRate: pct(delivered),
    openRate: pct(opened),
    clickRate: pct(clicked),
    bounceRate: pct(bounced),
    complaintRate: pct(complained),
    // Reputation thresholds (industry norms): bounce > 2% warn / > 5% critical,
    // complaint > 0.1% warn / > 0.3% critical.
    bounceLevel: pct(bounced) >= 5 ? "critical" : pct(bounced) >= 2 ? "warn" : "ok",
    complaintLevel: pct(complained) >= 0.3 ? "critical" : pct(complained) >= 0.1 ? "warn" : "ok",
  };
}

/** Hold every pending draft/approved for an address (reply/bounce/complaint/
 *  unsubscribe): approved revert to Draft so nothing can be sent manually/bulk. */
export async function holdPendingForRecipient(email: string, reason?: string) {
  const e = email.trim().toLowerCase();
  const r = await prisma.emailMessage.updateMany({
    where: { direction: "Outbound", toEmail: e, status: { in: ["Draft", "Approved"] } },
    data: { status: "Draft", approvedAt: null, approvedBy: null, sendHoldReason: journeyStopHoldReason(reason) } as any,
  }).catch(() => ({ count: 0 }));
  return r.count;
}

export async function addSuppression(email: string, reason?: string) {
  const e = email.trim().toLowerCase();
  // Bounce/complaint/unsubscribe: hold all pending + stop journeys for address.
  await holdPendingForRecipient(e, reason).catch(() => 0);
  const opps = await prisma.opportunity.findMany({
    where: { company: { OR: [{ email: e }, { salesEmail: e }, { adminEmail: e }, { procurementEmail: e }] } },
    select: { id: true },
  }).catch(() => []);
  if (opps.length) {
    const { stopJourney } = await import("./journey");
    for (const o of opps) await stopJourney(o.id, reason ?? "إلغاء اشتراك/منع").catch(() => {});
  }
  return prisma.suppression.upsert({
    where: { email: e },
    update: { reason },
    create: { email: e, reason },
  });
}

/** Suppress a whole domain (every address on it) — for a domain that must
 *  never be mailed again. Stored as the pattern "*@domain" + domain column;
 *  the pre-send gate checks both. */
export async function addDomainSuppression(domain: string, reason?: string) {
  const d = domain.trim().toLowerCase().replace(/^@/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) throw new Error("invalid_domain: نطاق غير صالح");
  return prisma.suppression.upsert({
    where: { email: `*@${d}` },
    update: { reason, domain: d } as any,
    create: { email: `*@${d}`, reason, domain: d } as any,
  });
}

/** Remove an address from the do-not-contact list — e.g. to undo a false opt-out. */
export async function removeSuppression(email: string) {
  const e = email.trim().toLowerCase();
  await prisma.suppression.deleteMany({ where: { email: e } });
  return { ok: true as const };
}

/** Record an inbound email (a reply). Matches to company/opportunity by sender. */
export async function recordInbound(input: {
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  receivingId?: string;
  receivedAt?: Date;
  raw?: unknown;
}) {
  const from = input.fromEmail.trim().toLowerCase();

  // Resend's inbound webhook is metadata-only. Fetch the real content (HTML with
  // inline data-URI images, plain text, and attachment descriptors) so the reply
  // is stored and shown exactly as the customer wrote it — text, links, images,
  // and attachments.
  let subject = input.subject || "";
  let bodyHtml = (input.body || "").trim(); // webhook fallback (flat payloads)
  let bodyText = "";
  let inboundAttachments: Array<{ filename: string; size?: number; contentType?: string; attachmentId: string; receivingId: string }> = [];
  let receivedRaw: unknown = input.raw;
  if (input.receivingId) {
    const { fetchReceivedEmail } = await import("@/lib/resend-inbound");
    const full = await fetchReceivedEmail(input.receivingId);
    if (full) {
      const html = (full.html || "").trim();
      const text = (full.text || "").trim();
      bodyHtml = html || (text ? plainTextToHtml(text) : bodyHtml);
      bodyText = text || (html ? htmlToPlainText(html) : "");
      if (full.subject) subject = full.subject;
      inboundAttachments = (full.attachments || [])
        // Inline images are already embedded in the HTML as data URIs; list only
        // real file attachments the founder may want to download.
        .filter((a) => (a.content_disposition || "").toLowerCase() !== "inline" && !a.content_id)
        .map((a) => ({ filename: a.filename, size: a.size, contentType: a.content_type, attachmentId: a.id, receivingId: input.receivingId! }));
      receivedRaw = { webhook: input.raw, received: full };
    }
  }
  const body = bodyHtml;
  const textForClass = bodyText || htmlToPlainText(bodyHtml) || "";

  const company = await prisma.company.findFirst({
    where: {
      OR: [{ email: from }, { salesEmail: from }, { adminEmail: from }, { procurementEmail: from }],
    },
  });
  const contact = await prisma.contact.findFirst({ where: { email: from } });

  // Resolve the exact outbound message: first via the signed Reply-To token on the
  // address the reply was sent to, then fall back to the latest outbound to this sender.
  let parent = null as Awaited<ReturnType<typeof prisma.emailMessage.findUnique>> | null;
  const tokenId = parseReplyAddress(input.toEmail);
  if (tokenId) parent = await prisma.emailMessage.findUnique({ where: { id: tokenId } });
  if (!parent) {
    parent = await prisma.emailMessage.findFirst({
      where: { direction: "Outbound", toEmail: from },
      orderBy: { sentAt: "desc" },
    });
  }

  // Owner's own known address replying = test data (2026-12-29): tag the
  // matched company so it leaves stats/hot/queues. Never re-tags a company
  // the owner manually cleared, and never deletes anything.
  if (company && !(company as any).isTest && !String((company as any).isTestReason ?? "").startsWith("manual_clear")) {
    const owners = await ownerKnownEmails().catch(() => [] as string[]);
    if (owners.includes(from)) {
      await prisma.company.update({
        where: { id: company.id },
        data: { isTest: true, isTestReason: "auto:owner_reply", isTestMarkedAt: new Date() } as any,
      }).catch(() => {});
    }
  }

  const replyClass: ReplyClass = classifyReply({ subject, body: textForClass, raw: receivedRaw });

  const msg = await prisma.emailMessage.create({
    data: {
      direction: "Inbound",
      status: "Received",
      fromEmail: from,
      toEmail: input.toEmail,
      subject,
      body,
      attachments: inboundAttachments as any,
      receivedAt: input.receivedAt ?? new Date(),
      replyIntent: classifyReplyIntent(textForClass),
      replyIntentSource: "rule",
      raw: { ...(receivedRaw && typeof receivedRaw === "object" ? (receivedRaw as object) : {}), _classification: replyClass } as any,
      companyId: company?.id,
      contactId: contact?.id,
      opportunityId: parent?.opportunityId ?? undefined,
      campaignId: parent?.campaignId ?? undefined,
      inReplyToId: parent?.id,
    },
  });

  if (parent?.opportunityId) {
    const { stopJourney } = await import("./journey");
    const opp = await prisma.opportunity.findUnique({ where: { id: parent.opportunityId } });
    if (replyClass === "auto_reply") {
      // Auto-reply (out of office): do NOT stop the journey or advance the
      // stage. Owner setting: continue as-is, or defer pending steps.
      const cfg = await getSchedulingConfig().catch(() => null);
      if (cfg?.autoReplyBehavior === "defer") {
        const pending = await prisma.journeyAction.findMany({
          where: { opportunityId: parent.opportunityId, status: "pending" },
          select: { id: true, dueAt: true },
        }).catch(() => []);
        for (const a of pending) {
          await prisma.journeyAction.update({
            where: { id: a.id },
            data: { dueAt: new Date(new Date(a.dueAt).getTime() + cfg.autoReplyDeferDays * 86400000) },
          }).catch(() => {});
        }
      }
    } else {
      // Any human reply — including one the classifier flags as a possible opt-out —
      // stops the automated follow-ups and moves the opportunity to "Replied" for the
      // founder. We deliberately do NOT auto-suppress or auto-close on a text-classified
      // opt-out: a real opt-out is an explicit action — the unsubscribe link (One-Click /
      // /unsubscribe) or a spam complaint — never guessed from reply text (that produced
      // false positives, e.g. our own "إلغاء الاشتراك" footer quoted back in a reply).
      if (opp && ["New", "Qualified", "Contacted"].includes(opp.status)) {
        const nextAction = replyClass === "requested_stop" ? "مراجعة — قد يطلب إيقاف المراسلة" : "يحتاج ردك";
        await prisma.opportunity.update({ where: { id: opp.id }, data: { status: "Replied", nextAction } }).catch(() => {});
      }
      // One human reply stops automated chasing of the WHOLE company
      // (all its opportunities/contacts), not just this opportunity.
      const { stopCompanyJourneys } = await import("./journey");
      const stopped = opp?.companyId
        ? await stopCompanyJourneys(opp.companyId, "ردّ العميل").catch(() => 0)
        : 0;
      if (!stopped) await stopJourney(parent.opportunityId, "ردّ العميل").catch(() => {});
      // Reply exits nurture immediately and cancels chasing channel tasks.
      const { exitNurtureForEmail, exitNurtureForCompany } = await import("./subscribers");
      await exitNurtureForEmail(from, "replied").catch(() => 0);
      if (opp?.companyId) {
        await exitNurtureForCompany(opp.companyId, "replied").catch(() => 0);
        const { cancelChannelTasksFor } = await import("./channel-tasks");
        await cancelChannelTasksFor({ companyId: opp.companyId, reason: "ردّ العميل" }).catch(() => 0);
      }
    }
    await logActivity({
      type: "email",
      summary: `ردّ وارد (${REPLY_CLASS_LABEL[replyClass]}): ${subject || "(بلا موضوع)"}`,
      opportunityId: parent.opportunityId,
      companyId: company?.id,
      source: "system",
    }).catch(() => {});
  }

  // Forward a copy to the founder so nothing is missed.
  await forwardReplyToFounder({
    from,
    subject,
    body,
    company: company?.nameAr || company?.nameEn || null,
    opportunityId: parent?.opportunityId ?? null,
    replyClass,
  }).catch(() => {});

  return msg;
}

/** Forward an inbound reply to the founder's configured address, with a link to the
 *  opportunity. Best-effort — never blocks recording the reply. */
async function forwardReplyToFounder(opts: {
  from: string;
  subject: string;
  body: string;
  company: string | null;
  opportunityId: string | null;
  replyClass: ReplyClass;
}): Promise<void> {
  const to = await getFounderForwardEmail();
  if (!to) return;
  const provider = getEmailProvider();
  if (!provider.configured) return;
  const sendFrom = await getResendFrom();
  if (!sendFrom) return;
  const base = env.appUrl.replace(/\/$/, "");
  const link = opts.opportunityId ? `${base}/opportunities/${opts.opportunityId}` : `${base}/messages`;
  const who = opts.company || opts.from;
  const bodyHtml = toSafeEmailHtml(opts.body || "");
  const html = `<div dir="rtl" style="font-family:Tajawal,Arial,sans-serif;color:#1f2933">
    <p style="margin:0 0 6px"><strong>ردّ وارد من ${esc(who)}</strong> — ${esc(REPLY_CLASS_LABEL[opts.replyClass])}</p>
    <p style="margin:0 0 12px;color:#64748b" dir="ltr">${esc(opts.from)}</p>
    <div style="border-right:3px solid #4f46e5;padding:4px 12px;color:#334155">${bodyHtml}</div>
    <p style="margin:14px 0 0"><a href="${link}" style="color:#4f46e5">فتح الفرصة في المنصة ←</a></p>
  </div>`;
  await provider
    .send({
      to,
      from: sendFrom,
      subject: `↩️ رد (${REPLY_CLASS_LABEL[opts.replyClass]}) من ${who}: ${opts.subject || "(بلا موضوع)"}`,
      html,
      text: htmlToPlainText(bodyHtml),
      replyTo: opts.from,
    })
    .catch(() => {});
}

export async function getInboundEmails(take = 50) {
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Inbound" },
    orderBy: { receivedAt: "desc" },
    take: Math.min(take, 100),
    include: { company: true, contact: true },
  });
  // A clean projection for Claude to re-classify: the customer's NEW text (quote stripped),
  // the current label, and whether it still needs a smart review.
  return rows.map((m) => {
    const raw = (m.raw && typeof m.raw === "object" ? (m.raw as any) : {});
    const cls = (raw._classification ?? null) as string | null;
    const source = (raw._classificationSource ?? "rule") as string;
    return {
      id: m.id,
      subject: m.subject,
      fromEmail: m.fromEmail,
      receivedAt: m.receivedAt,
      opportunityId: m.opportunityId,
      campaignId: m.campaignId,
      company: m.company?.nameAr || m.company?.nameEn || null,
      classification: cls,
      classificationSource: source,
      needsReview: source !== "claude" && (cls === "other" || cls === "requested_stop" || !cls),
      bodyPreview: stripQuotedReply(htmlToPlainText(m.body || "")).slice(0, 1200),
    };
  });
}

/** Claude (via MCP) sets an accurate classification after reading a reply, plus an
 *  optional note (reasoning / suggested next action) and a suggested reply draft. It
 *  never sends or suppresses. One exception: reclassifying to auto_reply undoes a
 *  false human-reply stop (stage/journey/holds) when no other human reply exists. */
export async function setReplyClassification(
  emailId: string,
  classification: ReplyClass,
  opts?: { note?: string; suggestedReply?: string; source?: "rule" | "claude" | "owner" },
) {
  const m = await prisma.emailMessage.findUnique({ where: { id: emailId } });
  if (!m || m.direction !== "Inbound") return { ok: false as const, error: "not_found" };
  const raw = m.raw && typeof m.raw === "object" ? (m.raw as any) : {};
  const nextRaw = {
    ...raw,
    _classification: classification,
    _classificationSource: opts?.source ?? "claude",
    _claudeNote: opts?.note ?? raw._claudeNote,
    _suggestedReply: opts?.suggestedReply ?? raw._suggestedReply,
  };
  await prisma.emailMessage.update({ where: { id: emailId }, data: { raw: nextRaw as any } });
  // Correction path (2027-01-01): reclassifying a mis-detected auto-reply
  // must undo what the false human reply did — stage «رد وارد», stopped
  // journey, reply holds — when no other human reply exists for the
  // opportunity/company. Nothing is sent or re-approved: drafts stay
  // drafts, and a stopped campaign still blocks all sending.
  let restored: { opportunityId: string; status: string; journeyStatus: string } | null = null;
  if (classification === "auto_reply" && m.opportunityId) {
    const opp = await prisma.opportunity.findUnique({ where: { id: m.opportunityId } }).catch(() => null);
    if (opp) {
      const otherHuman = await prisma.emailMessage.count({
        where: {
          direction: "Inbound", id: { not: emailId }, AND: [humanReplyWhere(Prisma.AnyNull)],
          OR: [{ opportunityId: opp.id }, ...(opp.companyId ? [{ companyId: opp.companyId }] : [])],
        } as any,
      }).catch(() => 1);
      if (!otherHuman && !opp.outreachStoppedAt) {
        const sent = await prisma.emailMessage.count({
          where: { opportunityId: opp.id, direction: "Outbound", sentAt: { not: null } },
        }).catch(() => 0);
        const status = opp.status === "Replied" ? (sent ? "Contacted" : "Qualified") : opp.status;
        const journeyStatus = opp.journeyStatus === "stopped" && !["Won", "Lost"].includes(opp.status) ? "active" : opp.journeyStatus;
        await prisma.opportunity.update({
          where: { id: opp.id },
          data: { status, journeyStatus, ...(opp.status === "Replied" ? { nextAction: null } : {}) } as any,
        }).catch(() => {});
        // Company-wide journeys stopped by the same false reply.
        if (opp.companyId) {
          await prisma.opportunity.updateMany({
            where: { companyId: opp.companyId, journeyStatus: "stopped", status: { notIn: ["Won", "Lost", "Replied"] }, outreachStoppedAt: null },
            data: { journeyStatus: "active" },
          }).catch(() => ({ count: 0 }));
        }
        // Clear reply-stop holds on drafts (stay Draft — never re-approved).
        await prisma.emailMessage.updateMany({
          where: { opportunityId: opp.id, direction: "Outbound", status: "Draft", sendHoldReason: { contains: "رد" } } as any,
          data: { sendHoldReason: null } as any,
        }).catch(() => ({ count: 0 }));
        restored = { opportunityId: opp.id, status, journeyStatus };
      }
    }
  }
  await logActivity({
    type: "email",
    summary: `تصنيف ذكي للردّ (${REPLY_CLASS_LABEL[classification]})${opts?.note ? `: ${opts.note.slice(0, 80)}` : ""}`,
    opportunityId: m.opportunityId ?? undefined,
    companyId: m.companyId ?? undefined,
    source: opts?.source === "owner" ? "ui" : "mcp",
  }).catch(() => {});
  return { ok: true as const, id: emailId, classification, restored };
}

/** The inbox: inbound replies with full context — the customer (company + contact),
 *  the outbound message they replied to, the linked opportunity + campaign, and the
 *  rules-based classification. Powers the Inbox page and badge. */
export async function getInbox(take = 80) {
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Inbound" },
    orderBy: { receivedAt: "desc" },
    take: Math.min(take, 120),
    include: {
      company: true,
      contact: true,
      opportunity: { include: { campaign: true } },
      inReplyTo: { select: { id: true, subject: true, sentAt: true, createdAt: true } },
    },
  });
  return rows.map((m) => ({
    ...m,
    classification: ((m.raw as any)?._classification ?? null) as string | null,
  }));
}

export async function getInboxCount() {
  return prisma.emailMessage.count({ where: { direction: "Inbound" } });
}

/** Reply counts per classification (via the stored `raw._classification` JSON path),
 *  for the inbox filter chips — correct across the whole inbox, not just one page. */
export async function getInboxClassCounts(): Promise<Record<string, number>> {
  // Class/open/done counts describe the INBOX box only; archive/trash get
  // their own counts so tabs and chips never disagree with their lists.
  const base: Prisma.EmailMessageWhereInput = { direction: "Inbound", AND: [inboxBoxWhere("inbox")] } as any;
  const classes = ["interested", "other", "requested_stop", "auto_reply"] as const;
  const [all, archiveCount, trashCount, done, ...rest] = await Promise.all([
    prisma.emailMessage.count({ where: base }),
    prisma.emailMessage.count({ where: { direction: "Inbound", AND: [inboxBoxWhere("archive")] } as any }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Inbound", AND: [inboxBoxWhere("trash")] } as any }).catch(() => 0),
    prisma.emailMessage.count({ where: { ...base, raw: { path: ["_doneAt"], not: null as any } } }).catch(() => 0),
    ...classes.map((c) => prisma.emailMessage.count({ where: c === "other"
      ? { ...base, AND: [{ OR: [{ raw: { path: ["_classification"], equals: "other" } }, { raw: { path: ["_classification"], equals: Prisma.AnyNull } }] }] } as any
      : { ...base, raw: { path: ["_classification"], equals: c } } })),
    // Open (not-done) per class: triage tiles link to state=open lists, so
    // their numbers must count that exact scope, not all-time class totals.
    ...classes.map((c) => prisma.emailMessage.count({
      where: { ...base, AND: [
        c === "other"
          ? { OR: [{ raw: { path: ["_classification"], equals: "other" } }, { raw: { path: ["_classification"], equals: Prisma.AnyNull } }] }
          : { raw: { path: ["_classification"], equals: c } },
        { raw: { path: ["_doneAt"], equals: Prisma.AnyNull } },
      ] } as any,
    }).catch(() => 0)),
  ]);
  const out: Record<string, number> = { all, done, archive: archiveCount, trash: trashCount, open: Math.max(0, all - done) };
  classes.forEach((c, i) => (out[c] = rest[i]));
  classes.forEach((c, i) => (out[`open_${c}`] = rest[classes.length + i]));
  return out;
}

/** CRM funnel counts for ردود العملاء: inbound replies in the box grouped by
 *  their opportunity's stage segment (inbox-funnel.ts — one definition with
 *  the stage filter and card badges). */
export async function getInboxStageCounts(box: InboxBox = "inbox"): Promise<Record<string, number>> {
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Inbound", AND: [inboxBoxWhere(box)] } as any,
    select: { opportunity: { select: { status: true } } },
  }).catch(() => [] as any[]);
  return inboxStageCounts(rows.map((r: any) => r.opportunity?.status ?? null));
}

/** Wave 6 inbox triage state, stored in raw JSON beside the classification:
 *  _doneAt/_doneBy. Marking done never deletes or suppresses anything. */
export async function setInboxDone(emailId: string, done: boolean, by?: string | null) {
  const m = await prisma.emailMessage.findUnique({ where: { id: emailId } });
  if (!m || m.direction !== "Inbound") return { ok: false as const };
  const raw = m.raw && typeof m.raw === "object" ? (m.raw as any) : {};
  const nextRaw = { ...raw, _doneAt: done ? new Date().toISOString() : null, _doneBy: done ? (by ?? "owner") : null };
  await prisma.emailMessage.update({ where: { id: emailId }, data: { raw: nextRaw as any } });
  return { ok: true as const, done };
}

/**
 * Inbox boxes (owner 2026-12-27): صندوق الوارد / الأرشيف / السلة, stored in
 * raw JSON (_archivedAt/_trashedAt) beside triage state — no migration.
 * A reply is in exactly one box: trashed wins over archived wins over inbox.
 * Permanent deletion is possible ONLY from trash, one or all, and is the
 * only destructive step; archiving/trashing/restoring never delete, send,
 * suppress, or change opportunity status.
 */
export type InboxBox = "inbox" | "archive" | "trash";
export function inboxBoxWhere(box: InboxBox): Prisma.EmailMessageWhereInput {
  const archived = { raw: { path: ["_archivedAt"], not: null as any } };
  const trashed = { raw: { path: ["_trashedAt"], not: null as any } };
  if (box === "trash") return trashed as any;
  if (box === "archive") return { AND: [archived, { raw: { path: ["_trashedAt"], equals: Prisma.AnyNull } }] } as any;
  // Inbox = not archived and not trashed. JSON-path NOT on a missing key is
  // SQL NULL (not true) in Postgres, which hid real replies whose raw had
  // no _archivedAt key; AnyNull matches missing key, JSON null and DB null.
  return {
    AND: [
      { raw: { path: ["_archivedAt"], equals: Prisma.AnyNull } },
      { raw: { path: ["_trashedAt"], equals: Prisma.AnyNull } },
    ],
  } as any;
}

async function patchInboxRaw(emailId: string, patch: Record<string, unknown>) {
  const m = await prisma.emailMessage.findUnique({ where: { id: emailId } });
  if (!m || m.direction !== "Inbound") return { ok: false as const };
  const raw = m.raw && typeof m.raw === "object" ? (m.raw as any) : {};
  await prisma.emailMessage.update({ where: { id: emailId }, data: { raw: { ...raw, ...patch } as any } });
  return { ok: true as const };
}
export const archiveInbox = (id: string, by?: string | null) =>
  patchInboxRaw(id, { _archivedAt: new Date().toISOString(), _archivedBy: by ?? "owner", _trashedAt: null });
export const restoreInboxFromArchive = (id: string) =>
  patchInboxRaw(id, { _archivedAt: null, _trashedAt: null });
export const trashInbox = (id: string, by?: string | null) =>
  patchInboxRaw(id, { _trashedAt: new Date().toISOString(), _trashedBy: by ?? "owner" });
export const restoreInboxFromTrash = (id: string) =>
  patchInboxRaw(id, { _trashedAt: null, _archivedAt: null });

/** Permanent delete: trash only. Refuses inbox/archive rows outright. */
export async function deleteInboxPermanently(emailId: string) {
  const m = await prisma.emailMessage.findUnique({ where: { id: emailId } });
  if (!m || m.direction !== "Inbound") return { ok: false as const, error: "not_found" };
  if (!(m.raw as any)?._trashedAt) return { ok: false as const, error: "not_in_trash" };
  await prisma.emailMessage.delete({ where: { id: emailId } });
  return { ok: true as const };
}

/** Empty trash: permanently deletes every trashed reply, nothing else. */
export async function emptyInboxTrash() {
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Inbound", AND: [inboxBoxWhere("trash")] } as any,
    select: { id: true },
  });
  if (!rows.length) return { ok: true as const, deleted: 0 };
  const res = await prisma.emailMessage.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  return { ok: true as const, deleted: res.count };
}

/** One page of inbound replies, optionally filtered by classification (server-side via
 *  the JSON path), newest first. */
export async function getInboxPage(opts: { take: number; skip: number; classification?: string; q?: string; state?: string; box?: InboxBox; intent?: string; stage?: string }) {
  const where: Prisma.EmailMessageWhereInput = { direction: "Inbound" };
  const and: Prisma.EmailMessageWhereInput[] = [inboxBoxWhere(opts.box ?? "inbox")];
  // CRM funnel stage (owner 2027-01-01): filter by the linked opportunity's
  // stage — the same segment definition the funnel bar counts.
  const stageSeg = inboxStage(opts.stage);
  if (stageSeg) {
    and.push(stageSeg.statuses === null
      ? { opportunityId: null }
      : { opportunity: { status: { in: [...stageSeg.statuses] as any } } });
  }
  if (opts.classification && opts.classification !== "all") {
    // Unclassified replies display as «يحتاج مراجعة», so other must include
    // missing classification in filter AND counts (audit 2026-12-27).
    and.push(opts.classification === "other"
      ? { OR: [{ raw: { path: ["_classification"], equals: "other" } }, { raw: { path: ["_classification"], equals: Prisma.AnyNull } }] } as any
      : { raw: { path: ["_classification"], equals: opts.classification } });
  }
  if (opts.intent && opts.intent !== "all") and.push({ replyIntent: opts.intent } as any);
  if (opts.state === "done") and.push({ raw: { path: ["_doneAt"], not: null as any } });
  if (opts.state === "open") and.push({ raw: { path: ["_doneAt"], equals: Prisma.AnyNull } });
  const q = (opts.q ?? "").trim();
  if (q) {
    and.push({
      OR: [
        { subject: { contains: q, mode: "insensitive" } },
        { body: { contains: q, mode: "insensitive" } },
        { fromEmail: { contains: q, mode: "insensitive" } },
        { company: { OR: [{ nameAr: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }] } },
      ],
    });
  }
  if (and.length) where.AND = and;
  const [rows, total] = await Promise.all([
    prisma.emailMessage.findMany({
      where,
      // Open replies oldest first (owner touch 2026-12-31): the one
      // waiting longest is the one to answer first. Archive/done stay
      // newest first as history.
      orderBy: { receivedAt: opts.state === "open" ? "asc" : "desc" },
      take: opts.take,
      skip: opts.skip,
      include: {
        company: true,
        contact: true,
        opportunity: { include: { campaign: true } },
        inReplyTo: { select: { id: true, subject: true, sentAt: true, createdAt: true } },
      },
    }),
    prisma.emailMessage.count({ where }),
  ]);
  return {
    items: rows.map((m) => {
      const raw = (m.raw as any) || {};
      return {
        ...m,
        classification: (raw._classification ?? null) as string | null,
        classificationSource: (raw._classificationSource ?? "rule") as string,
        claudeNote: (raw._claudeNote ?? null) as string | null,
        suggestedReply: (raw._suggestedReply ?? null) as string | null,
        doneAt: (raw._doneAt ?? null) as string | null,
        archivedAt: (raw._archivedAt ?? null) as string | null,
        trashedAt: (raw._trashedAt ?? null) as string | null,
      };
    }),
    total,
  };
}

export async function getInboxItem(id: string) {
  const m = await prisma.emailMessage.findFirst({
    where: { id, direction: "Inbound" },
    include: { company: true, contact: true, opportunity: { include: { campaign: true } },
      inReplyTo: { select: { id: true, subject: true, sentAt: true, createdAt: true } } },
  });
  if (!m) return null;
  const raw = (m.raw as any) || {};
  return { ...m, classification: (raw._classification ?? null) as string | null,
    classificationSource: (raw._classificationSource ?? "rule") as string,
    claudeNote: (raw._claudeNote ?? null) as string | null,
    suggestedReply: (raw._suggestedReply ?? null) as string | null,
    doneAt: (raw._doneAt ?? null) as string | null,
    archivedAt: (raw._archivedAt ?? null) as string | null,
    trashedAt: (raw._trashedAt ?? null) as string | null };
}

/** Apply a Resend delivery webhook event to the matching message. */
export async function applyDeliveryEvent(event: {
  type: string;
  providerMessageId?: string;
  data?: unknown;
}) {
  if (!event.providerMessageId) return { ok: false, reason: "no_message_id" };
  const email = await prisma.emailMessage.findUnique({
    where: { providerMessageId: event.providerMessageId },
  });
  if (!email) return { ok: false, reason: "not_found" };

  const map: Record<string, string> = {
    "email.sent": "Sent",
    "email.delivered": "Delivered",
    "email.delivery_delayed": "Queued",
    "email.opened": "Opened",
    "email.clicked": "Clicked",
    "email.bounced": "Bounced",
    "email.complained": "Complained",
  };
  const newStatus = map[event.type];
  const events = Array.isArray(email.deliveryEvents) ? (email.deliveryEvents as unknown[]) : [];
  events.push({ type: event.type, at: new Date().toISOString() });

  const applyStatus = newStatus && shouldApplyDeliveryStatus(email.status, newStatus);
  await prisma.emailMessage.update({
    where: { id: email.id },
    data: {
      ...(applyStatus ? { status: newStatus as any } : {}),
      ...(event.type === "email.opened" && !(email as any).openedAt ? { openedAt: new Date() } : {}),
      ...(event.type === "email.clicked" && !(email as any).clickedAt ? { clickedAt: new Date() } : {}),
      ...(event.type === "email.bounced" && !(email as any).bouncedAt ? { bouncedAt: new Date() } : {}),
      deliveryEvents: events as any,
    } as any,
  });

  // A bounce or complaint auto-suppresses the address and stops the journey.
  if (event.type === "email.bounced" || event.type === "email.complained") {
    await addSuppression(email.toEmail, event.type);
    if (email.opportunityId) {
      const { stopJourney } = await import("./journey");
      await stopJourney(email.opportunityId, event.type === "email.bounced" ? "ارتداد" : "شكوى").catch(() => {});
    }
  }

  // Open/click can fire an immediate marketing-journey step.
  if (event.type === "email.opened" || event.type === "email.clicked") {
    const { evaluateEventTrigger } = await import("./journey");
    await evaluateEventTrigger({
      opportunityId: email.opportunityId,
      eventType: event.type === "email.opened" ? "opened" : "clicked",
    }).catch(() => {});
    // Hot-company alert: one idempotent follow-up task, never an auto-send.
    const { maybeCreateHotTask } = await import("./growth");
    await maybeCreateHotTask(email.opportunityId).catch(() => false);
  }
  return { ok: true };
}


// ------------------------------------------------- reply intent + inbox v2
import { REPLY_INTENT_LABEL, type ReplyIntent } from "@/lib/growth";

/** Owner correction of reply intent. Label only — never sends or suppresses. */
export async function setReplyIntent(emailId: string, intent: ReplyIntent, by?: string) {
  if (!(intent in REPLY_INTENT_LABEL)) return { ok: false as const, error: "نية غير معروفة" };
  const m = await prisma.emailMessage.findUnique({ where: { id: emailId }, select: { id: true, direction: true, opportunityId: true, companyId: true } });
  if (!m || m.direction !== "Inbound") return { ok: false as const, error: "الرد غير موجود" };
  await prisma.emailMessage.update({ where: { id: emailId }, data: { replyIntent: intent, replyIntentSource: "owner" } as any });
  await logActivity({
    type: "email", summary: `صُححت نية الرد: ${REPLY_INTENT_LABEL[intent]}${by ? ` (${by})` : ""}`,
    opportunityId: m.opportunityId ?? undefined, companyId: m.companyId ?? undefined, source: "ui",
  }).catch(() => {});
  return { ok: true as const, intent, label: REPLY_INTENT_LABEL[intent] };
}

/** Inbox search with intent/classification/state/box filters + counts. */
export async function searchInbox(opts: {
  q?: string; intent?: string; classification?: string; state?: string; box?: InboxBox;
  take?: number; skip?: number;
} = {}) {
  const page = await getInboxPage({
    take: Math.min(opts.take ?? 50, 120), skip: opts.skip ?? 0,
    classification: opts.classification, q: opts.q, state: opts.state, box: opts.box, intent: opts.intent,
  });
  let items = page.items.map((m: any) => ({
    ...m,
    replyIntent: m.replyIntent ?? classifyReplyIntent(`${m.subject ?? ""}\n${htmlToPlainText(m.body || "")}`),
    replyIntentLabel: REPLY_INTENT_LABEL[(m.replyIntent ?? "unknown") as ReplyIntent] ?? REPLY_INTENT_LABEL.unknown,
  }));
  const [intentCounts, classCounts] = await Promise.all([
    prisma.emailMessage.groupBy({
      by: ["replyIntent"] as any,
      where: { direction: "Inbound", AND: [inboxBoxWhere(opts.box ?? "inbox")] } as any,
      _count: true,
    }).catch(() => []),
    getInboxClassCounts().catch(() => ({})),
  ]);
  return {
    items, total: page.total,
    intentCounts: Object.fromEntries((intentCounts as any[]).map((c) => [c.replyIntent ?? "unknown", c._count])),
    classCounts,
  };
}

/** Link a reply to the next owner task (call/WhatsApp/review) with due date. */
export async function linkReplyToNextTask(emailId: string, input: {
  channel?: string; title?: string; instructions?: string; dueAt?: Date;
} = {}) {
  const m = await prisma.emailMessage.findUnique({
    where: { id: emailId },
    include: { company: { select: { nameAr: true, nameEn: true, whatsapp: true, mobile: true, phone: true } } },
  });
  if (!m || m.direction !== "Inbound") return { ok: false as const, error: "الرد غير موجود" };
  const intent = ((m as any).replyIntent ?? classifyReplyIntent(m.body || "")) as ReplyIntent;
  const channel = input.channel ?? (intent === "meeting" ? "call" : "reply_followup");
  const name = m.company?.nameAr || m.company?.nameEn || m.fromEmail || "عميل";
  const { createChannelTask } = await import("./channel-tasks");
  const res = await createChannelTask({
    channel,
    title: input.title ?? `متابعة رد ${name}: ${REPLY_INTENT_LABEL[intent] ?? intent}`,
    instructions: input.instructions ?? `ردّ ${name} (${REPLY_INTENT_LABEL[intent] ?? intent}): «${stripQuotedReply(htmlToPlainText(m.body || "")).slice(0, 300)}» — تابعه اليوم.`,
    dueAt: input.dueAt ?? new Date(),
    companyId: m.companyId, opportunityId: m.opportunityId,
    dedupeKey: `reply-task:${emailId}:${channel}`,
  });
  return { ok: true as const, created: res.created, task: res.task, intent };
}
