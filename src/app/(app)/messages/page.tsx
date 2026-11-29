import { Mail, Inbox, ShieldOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EmailStatusBadge } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { getEmailProvider } from "@/lib/email/provider";
import { prisma } from "@/lib/prisma";
import { MessageActions } from "./message-actions";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const [outbound, inbound, suppressions] = await Promise.all([
    prisma.emailMessage.findMany({
      where: { direction: "Outbound" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { company: true, campaign: true },
    }),
    prisma.emailMessage.findMany({
      where: { direction: "Inbound" },
      orderBy: { receivedAt: "desc" },
      take: 50,
      include: { company: true },
    }),
    prisma.suppression.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const providerReady = getEmailProvider().configured;

  return (
    <div>
      <PageHeader
        icon={<Mail className="size-5" />}
        title="المراسلات"
        description="ستظهر هنا الرسائل التي أعدّها Claude للمراجعة والإرسال عند تحقق شروط الأهلية. لا تُرسل أي رسالة قبل اعتمادها."
      />

      {!providerReady ? (
        <Card className="mb-5 border-amber-500/40">
          <CardContent className="pt-5 text-sm text-amber-600 dark:text-amber-400">
            مزوّد البريد (Resend) غير مهيأ. يمكن إنشاء المسودات واعتمادها، لكن الإرسال معطّل حتى تضيف
            <code className="mx-1 font-mono">RESEND_API_KEY</code> في الإعدادات.
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />الرسائل الصادرة</CardTitle>
            </CardHeader>
            <CardContent>
              {outbound.length ? (
                <div className="divide-y divide-border">
                  {outbound.map((e) => (
                    <div key={e.id} className="py-3 -mx-2 px-2 rounded-lg hover:bg-accent/50 transition-colors flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{e.subject}</div>
                        <div className="text-[11px] text-muted-foreground" dir="ltr">{e.toEmail} · {formatDateTime(e.createdAt)}</div>
                        {e.company ? <div className="text-[11px] text-muted-foreground">{e.company.nameAr || e.company.nameEn}{e.campaign ? ` · ${e.campaign.name}` : ""}</div> : null}
                        {e.targetingReason ? <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{e.targetingReason}</div> : null}
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <EmailStatusBadge status={e.status} />
                        <MessageActions id={e.id} status={e.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Mail className="size-6" />}
                  title="لا توجد رسائل صادرة"
                  description="يعدّ Claude المسودات المخصصة بعد تأهيل الفرص. تظهر هنا للمراجعة والاعتماد."
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Inbox className="size-4 text-primary" />الردود الواردة</CardTitle>
            </CardHeader>
            <CardContent>
              {inbound.length ? (
                <div className="divide-y divide-border">
                  {inbound.map((e) => (
                    <div key={e.id} className="py-3">
                      <div className="text-sm font-medium truncate">{e.subject}</div>
                      <div className="text-[11px] text-muted-foreground" dir="ltr">{e.fromEmail} · {formatDateTime(e.receivedAt)}</div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{e.body?.replace(/<[^>]+>/g, " ").slice(0, 200)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  تُسجَّل الردود هنا تلقائياً عند تهيئة البريد الوارد (Resend Inbound) وتوجيه Webhook إلى
                  <code className="mx-1 font-mono">/api/webhooks/resend</code>.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldOff className="size-4 text-primary" />قائمة المنع</CardTitle>
            </CardHeader>
            <CardContent>
              {suppressions.length ? (
                <ul className="space-y-2">
                  {suppressions.map((s) => (
                    <li key={s.id} className="text-sm flex items-center justify-between gap-2">
                      <span dir="ltr" className="truncate">{s.email}</span>
                      <span className="text-[11px] text-muted-foreground shrink-0">{s.reason || "يدوي"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  لا عناوين ممنوعة. تُضاف العناوين تلقائياً عند الارتداد أو الشكوى، وتُستثنى من أي إرسال.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
