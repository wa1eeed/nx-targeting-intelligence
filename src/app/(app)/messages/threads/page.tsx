import Link from "next/link";
import { ArrowRight, MessagesSquare, Building2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EmailStatusBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { prisma } from "@/lib/prisma";
import { latestLabel } from "@/lib/metrics";

export const dynamic = "force-dynamic";

type Msg = {
  id: string;
  direction: string;
  subject: string;
  body: string;
  status: string;
  at: Date;
  companyId: string | null;
  companyName: string | null;
};

export default async function ThreadsPage() {
  const [rows, totalMessages] = await Promise.all([
    prisma.emailMessage.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { company: true } }),
    prisma.emailMessage.count(),
  ]);

  // Group into conversations keyed by company, else by the external address.
  const threads = new Map<string, { key: string; title: string; companyId: string | null; msgs: Msg[] }>();
  for (const e of rows) {
    const external = e.direction === "Inbound" ? e.fromEmail ?? e.toEmail : e.toEmail;
    const key = e.companyId ? `c:${e.companyId}` : `e:${external}`;
    const title = e.company?.nameAr || e.company?.nameEn || external || "—";
    if (!threads.has(key)) threads.set(key, { key, title, companyId: e.companyId, msgs: [] });
    threads.get(key)!.msgs.push({
      id: e.id,
      direction: e.direction,
      subject: e.subject,
      body: e.body ?? "",
      status: e.status,
      at: (e.receivedAt ?? e.sentAt ?? e.createdAt) as Date,
      companyId: e.companyId,
      companyName: e.company?.nameAr || e.company?.nameEn || null,
    });
  }
  const list = [...threads.values()]
    .map((t) => ({ ...t, msgs: t.msgs.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()) }))
    .sort((a, b) => new Date(b.msgs[b.msgs.length - 1].at).getTime() - new Date(a.msgs[a.msgs.length - 1].at).getTime());

  return (
    <div>
      <Link href="/messages" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />عودة إلى المراسلات
      </Link>

      <PageHeader
        icon={<MessagesSquare className="size-5" />}
        title="المحادثات"
        description={`كل تبادل رسائل مع شركة في خيط واحد — الصادر والوارد مرتّبين زمنياً. مبنية على ${latestLabel(300, totalMessages)} رسالة.`}
      />

      {list.length ? (
        <div className="space-y-4">
          {list.map((t) => (
            <Card key={t.key} className="animate-in">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between gap-2 mb-3.5 pb-3 border-b border-border/60">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10"><Building2 className="size-4" /></span>
                    {t.companyId ? (
                      <Link href={`/targeting/${t.companyId}`} className="text-sm font-bold hover:text-primary truncate">{t.title}</Link>
                    ) : (
                      <span dir="ltr" className="text-sm font-bold truncate">{t.title}</span>
                    )}
                    <Badge variant="muted">{t.msgs.length} رسالة</Badge>
                  </div>
                  <Timestamp value={t.msgs[t.msgs.length - 1].at} className="text-[11px] text-muted-foreground shrink-0" />
                </div>

                <div className="space-y-2.5">
                  {t.msgs.map((m) => {
                    const inbound = m.direction === "Inbound";
                    const text = m.body.replace(/<[^>]+>/g, " ").trim();
                    return (
                      <div key={m.id} className={inbound ? "flex justify-start" : "flex justify-end"}>
                        <div className={`max-w-[85%] px-3.5 py-2.5 border shadow-xs ${inbound ? "bg-emerald-500/[0.05] border-emerald-500/20 rounded-2xl rounded-bl-md" : "bg-primary/[0.06] border-primary/15 rounded-2xl rounded-br-md"}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${inbound ? "text-emerald-600 dark:text-emerald-400" : "text-primary"}`}>{inbound ? "وارد ←" : "→ صادر"}</span>
                            {!inbound ? <EmailStatusBadge status={m.status} /> : null}
                            <Timestamp value={m.at} className="text-[10px] text-muted-foreground" />
                          </div>
                          <div className="text-sm font-semibold">{m.subject}</div>
                          {text ? <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">{text.slice(0, 220)}</p> : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={<MessagesSquare className="size-6" />} title="لا محادثات بعد" description="ستتجمّع الرسائل الصادرة والواردة هنا كخيوط محادثة لكل شركة." />
      )}
    </div>
  );
}
