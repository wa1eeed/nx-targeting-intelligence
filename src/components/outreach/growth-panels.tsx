import Link from "next/link";
import { Flame, Phone, MessageCircle, FlaskConical, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { getHotCompanies, getAbResultsByStep, getDeliverability } from "@/lib/services/growth";
import { AbResultsLive } from "./ab-results";
import { INTEREST_LABEL, callLink, whatsappLink } from "@/lib/growth";
import { Badge } from "@/components/ui/badge";

/** Growth panels (2026-12-29): hot companies, A/B verdict, deliverability.
 *  One definition per number (@/lib/growth); every action is a real link. */

export async function HotCompaniesPanel() {
  const hot = await getHotCompanies(8).catch(() => []);
  return (
    <section aria-label="عملاء سخنين" className="mb-4 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <div className="mb-1 flex items-center gap-2">
        <Flame className="size-5 text-amber-700 dark:text-amber-300" aria-hidden />
        <h2 className="text-base font-extrabold">عملاء سخنين — تابِعهم قبل ما يبردون</h2>
        <Badge variant="muted" className="ms-auto tabular-nums">{hot.length}</Badge>
      </div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        الدرجة من النقر والرد والفتح وحداثة التفاعل. الساخن ينشئ لك مهمة متابعة تلقائياً، ولا نرسل له شيئاً من نفسنا.
      </p>
      {hot.length === 0 ? (
        <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed">
          ما فيه عميل ساخن الحين. أول ما ينقر عميل رابط التفاصيل أو يرد باهتمام، بيظهر هنا وبتنشأ لك مهمة متابعة.
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {hot.map((h) => (
            <li key={h.opportunityId} className="rounded-xl border border-border/70 p-3">
              <div className="flex items-start gap-2">
                <Link href={`/opportunities/${h.opportunityId}`} className="min-h-11 font-bold leading-snug hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded">
                  {h.companyName}
                </Link>
                <span className={`ms-auto shrink-0 rounded-full px-2 py-1 text-xs font-extrabold tabular-nums ${h.interest.level === "hot" ? "bg-amber-500/15 text-amber-800 dark:text-amber-200" : "bg-primary/10 text-primary"}`}>
                  {h.interest.score}/100 · {INTEREST_LABEL[h.interest.level]}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{h.interest.reasons.join("، ")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {callLink(h.phone) ? (
                  <a href={callLink(h.phone)!} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    <Phone className="size-4" aria-hidden /> اتصال
                  </a>
                ) : null}
                {whatsappLink(h.whatsapp) ? (
                  <a href={whatsappLink(h.whatsapp)!} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    <MessageCircle className="size-4" aria-hidden /> واتساب
                  </a>
                ) : null}
                <Link href={`/opportunities/${h.opportunityId}`} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                  افتح الفرصة
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function AbResultsPanel({ campaignId }: { campaignId: string }) {
  const r = await getAbResultsByStep(campaignId).catch(() => null);
  const steps: any[] = [...(r?.steps ?? [])];
  // Legacy/seed journeys may carry `ab` instead of `abTest` — surface those
  // enabled steps too (with an honest empty verdict) instead of hiding them.
  if (!steps.length) {
    const { prisma } = await import("@/lib/prisma");
    const { abVerdict } = await import("@/lib/growth");
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { journey: true } }).catch(() => null);
    const rawSteps = Array.isArray((campaign?.journey as any)?.steps) ? (campaign!.journey as any).steps : [];
    for (const st of rawSteps) {
      const ab = st?.abTest ?? st?.ab;
      if (ab?.enabled) {
        steps.push({
          stepId: st.id, stepName: st.name || st.id, abEnabled: true,
          splitPercentB: ab.splitPercentB ?? 50,
          verdict: abVerdict({ sent: 0, clicked: 0, replied: 0 }, { sent: 0, clicked: 0, replied: 0 }),
        });
      }
    }
  }
  return <AbResultsLive campaignId={campaignId} steps={steps} />;
}

export async function DeliverabilityPanel() {
  const d = await getDeliverability(30).catch(() => null);
  if (!d) return null;
  const { health, input } = d;
  const Icon = health.level === "danger" ? ShieldX : health.level === "watch" ? ShieldAlert : ShieldCheck;
  const tone = health.level === "danger" ? "text-destructive border-destructive/40 bg-destructive/[0.05]"
    : health.level === "watch" ? "text-amber-800 dark:text-amber-200 border-amber-500/40 bg-amber-500/[0.06]"
    : "text-emerald-800 dark:text-emerald-200 border-emerald-500/40 bg-emerald-500/[0.05]";
  const label = { good: "سلامة الإرسال طيبة", watch: "سلامة الإرسال تحتاج انتباه", danger: "سلامة الإرسال في خطر", no_data: "سلامة الإرسال — لا بيانات بعد" }[health.level];
  return (
    <section aria-label="مركز سلامة الإرسال" className={`rounded-2xl border p-4 ${tone}`}>
      <div className="flex items-center gap-2 font-extrabold"><Icon className="size-5" aria-hidden /> {label}
        <span className="ms-auto text-xs font-bold tabular-nums">آخر {d.days} يوم · {input.sent} مرسلة</span></div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        {[
          ["وصلت", input.delivered], ["ارتدت", `${input.bounced} (${health.bounceRate}%)`],
          ["شكاوى", `${input.complained} (${health.complaintRate}%)`], ["منع/إلغاء", input.unsubscribed],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-background/70 px-2 py-2">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="text-base font-extrabold tabular-nums text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      {health.notes.map((n) => <p key={n} className="mt-2 text-[13px] leading-relaxed" role="status">{n}</p>)}
      <p className="mt-2 text-xs leading-relaxed opacity-80">حدود الأمان: ارتداد فوق 2% انتباه وفوق 5% خطر، شكاوى فوق 0.1% انتباه وفوق 0.3% خطر. سجلات SPF وDKIM وDMARC وحالة توثيقها تحت في نطاقات Resend.</p>
    </section>
  );
}
