import Link from "next/link";
import { Flame, Phone, MessageCircle, Target, Search, Building2, CalendarClock, Sparkles } from "lucide-react";
import { searchHotCompanies } from "@/lib/services/growth";
import { INTEREST_LABEL, callLink, whatsappLink } from "@/lib/growth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";


/** Hot board (followups): ranked hot/warm companies with every score factor
 *  explained, the last event dated + what it means, and a suggested next
 *  step. Call/WhatsApp are owner-manual links only — nothing auto-sends. */

type LastEvent = { label: string; meaning: string; at: Date };

async function lastEvents(opportunityIds: string[]): Promise<Map<string, LastEvent>> {
  const out = new Map<string, LastEvent>();
  if (!opportunityIds.length) return out;
  const emails = await prisma.emailMessage.findMany({
    where: { opportunityId: { in: opportunityIds } },
    select: { opportunityId: true, direction: true, status: true, openedAt: true, clickedAt: true, receivedAt: true, subject: true },
    orderBy: { createdAt: "desc" }, take: 600,
  }).catch(() => [] as any[]);
  for (const e of emails as any[]) {
    if (!e.opportunityId) continue;
    const candidates: LastEvent[] = [];
    if (e.direction === "Inbound" && e.receivedAt)
      candidates.push({ label: "ردّ على رسالتنا", meaning: "المتابعة الآلية واقفة عن شركته كلها — الرد عليك أنت", at: new Date(e.receivedAt) });
    if (e.clickedAt)
      candidates.push({ label: "نقر رابط التفاصيل", meaning: "شاف العرض بنفسه — أقوى إشارة اهتمام قبل الرد", at: new Date(e.clickedAt) });
    if (e.openedAt)
      candidates.push({ label: "فتح الرسالة", meaning: "وصلته وقراها، بس ما نقر للحين", at: new Date(e.openedAt) });
    for (const c of candidates) {
      const prev = out.get(e.opportunityId);
      if (!prev || c.at > prev.at) out.set(e.opportunityId, c);
    }
  }
  return out;
}

function fmtEvent(d: Date): string {
  const when = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(d);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  const rel = days <= 0 ? "اليوم" : days === 1 ? "أمس" : days === 2 ? "قبل يومين" : `قبل ${days} أيام`;
  return `${when} (${rel})`;
}

function suggestedStep(factors: { key: string }[], level: string): string {
  const keys = new Set(factors.map((f) => f.key));
  if (keys.has("interested_reply")) return "اتصل اليوم واعرض مكالمة عرض قصيرة — هو أبدى اهتماماً بنفسه.";
  if (keys.has("reply")) return "ردّ عليه اليوم وحرّك الفرصة لمرحلة الاجتماع.";
  if (keys.has("clicks")) return "واتساب يدوي قصير يذكّره بالتفاصيل اللي شافها، أو اتصال إن الرقم عندك.";
  if (level === "hot") return "تابعه اليوم قبل ما يبرد: اتصال أو واتساب يدوي.";
  return "راقبه، وخلّ المسار يكمل — لا تضغط عليه الحين.";
}

export async function HotBoard({ q = "", level = "", min = "" }: { q?: string; level?: string; min?: string }) {
  const lvl = level === "hot" || level === "warm" ? level : undefined;
  const minScore = Math.max(25, Math.min(100, Number(min) || 25));
  const hot = await searchHotCompanies({ q, level: lvl, minScore, limit: 24 }).catch(() => []);
  const events = await lastEvents(hot.map((h) => h.opportunityId));
  const hotCount = hot.filter((h) => h.interest.level === "hot").length;
  const filtered = !!(q || lvl || minScore > 25);

  return (
    <section aria-label="عملاء سخنين" className="mb-4 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Flame className="size-5 text-amber-700 dark:text-amber-300" aria-hidden />
        <h2 className="text-base font-extrabold">عملاء سخنين — تابِعهم قبل ما يبردون</h2>
        <Badge variant="muted" className="ms-auto tabular-nums">{hot.length} معروض · {hotCount} ساخن</Badge>
      </div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        مرتبين بالدرجة من الأعلى. الدرجة من الرد والنقر والفتح وحداثة التفاعل، وكل عامل مفسّر بنقاطه تحت كل شركة.
        الساخن تنشأ له مهمة متابعة تلقائياً، ولا نرسل له شيئاً من نفسنا — الاتصال والواتساب منك أنت.
      </p>

      <form method="get" role="search" className="mb-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value="queue" />
        <div className="min-w-0 flex-1 sm:min-w-[12rem]">
          <Field label="ابحث باسم الشركة" htmlFor="hot-q">
            <Input id="hot-q" name="hotQ" defaultValue={q} placeholder="اسم الشركة…" className="min-h-11" />
          </Field>
        </div>
        <Field label="المستوى" htmlFor="hot-level">
          <Select id="hot-level" name="hotLevel" defaultValue={level} className="min-h-11 w-full sm:w-40">
            <option value="">ساخن ومهتم</option>
            <option value="hot">ساخن فقط (50+)</option>
            <option value="warm">مهتم شوي (25–49)</option>
          </Select>
        </Field>
        <Field label="أقل درجة" htmlFor="hot-min">
          <Select id="hot-min" name="hotMin" defaultValue={String(minScore)} className="min-h-11 w-full sm:w-32">
            {[25, 40, 50, 65, 80].map((n) => <option key={n} value={n}>{n}+</option>)}
          </Select>
        </Field>
        <Button type="submit" variant="outline" className="min-h-11"><Search className="size-4" aria-hidden />صفِّ</Button>
        {filtered ? <Button asChild variant="ghost" className="min-h-11"><Link href="/followups">مسح</Link></Button> : null}
      </form>

      {hot.length === 0 ? (
        <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed" role="status">
          {filtered
            ? "ما فيه شركة تطابق تصفيتك. جرّب تخفف أقل درجة أو تمسح البحث."
            : "ما فيه عميل ساخن الحين. أول ما ينقر عميل رابط التفاصيل أو يرد باهتمام، بيظهر هنا مرتباً وبتنشأ لك مهمة متابعة."}
        </p>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {hot.map((h) => {
            const ev = events.get(h.opportunityId);
            const waText = `حياكم الله، معكم NX Solutions. لاحظنا اطلاعكم على تفاصيل نظامنا، ويسعدنا مكالمة قصيرة نعرضه فيها على نشاطكم. وش الوقت المناسب لكم؟`;
            return (
              <li key={h.opportunityId} className="rounded-xl border border-border/70 p-3">
                <div className="flex items-start gap-2">
                  <Link href={`/targeting/${h.companyId}`} className="min-h-11 rounded font-bold leading-snug hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    {h.companyName}
                  </Link>
                  <span className={`ms-auto shrink-0 rounded-full px-2 py-1 text-xs font-extrabold tabular-nums ${h.interest.level === "hot" ? "bg-amber-500/15 text-amber-800 dark:text-amber-200" : "bg-primary/10 text-primary"}`}>
                    {h.interest.score}/100 · {INTEREST_LABEL[h.interest.level]}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`درجة الاهتمام ${h.interest.score} من 100`}>
                  <div className={`h-full rounded-full ${h.interest.level === "hot" ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${h.interest.score}%` }} />
                </div>
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="عوامل الدرجة">
                  {h.interest.factors.map((f) => (
                    <li key={f.key} className="rounded-full bg-muted/60 px-2 py-1 text-xs font-semibold">
                      {f.label} <span className={`tabular-nums ${f.points < 0 ? "text-destructive" : "text-primary"}`}>{f.points > 0 ? `+${f.points}` : f.points}</span>
                    </li>
                  ))}
                </ul>
                {ev ? (
                  <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-muted-foreground">
                    <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>آخر حدث: <b className="text-foreground">{ev.label}</b> — {fmtEvent(ev.at)}. {ev.meaning}.</span>
                  </p>
                ) : null}
                <p className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-relaxed">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span><b>الخطوة المقترحة:</b> {suggestedStep(h.interest.factors, h.interest.level)}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {callLink(h.phone) ? (
                    <a href={callLink(h.phone)!} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                      <Phone className="size-4" aria-hidden /> اتصال
                    </a>
                  ) : <span className="inline-flex min-h-11 items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">ما فيه رقم اتصال</span>}
                  {whatsappLink(h.whatsapp, waText) ? (
                    <a href={whatsappLink(h.whatsapp, waText)!} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                      <MessageCircle className="size-4" aria-hidden /> واتساب يدوي
                    </a>
                  ) : null}
                  <Link href={`/opportunities/${h.opportunityId}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    <Target className="size-4" aria-hidden /> افتح الفرصة
                  </Link>
                  <Link href={`/targeting/${h.companyId}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    <Building2 className="size-4" aria-hidden /> الشركة
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
