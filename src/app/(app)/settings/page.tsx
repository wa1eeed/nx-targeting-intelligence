import { Plug, Mail, ShieldCheck, Settings as SettingsIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { getSettings } from "@/lib/services/settings";
import { getEmailProvider } from "@/lib/email/provider";
import { env } from "@/lib/env";
import { SettingsForm } from "./settings-form";
import { CopyField } from "@/components/ui/copy-field";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  const providerReady = getEmailProvider().configured;
  const base = env.appUrl.replace(/\/$/, "");
  const connectorUrl = env.mcpToken ? `${base}/api/mcp/${env.mcpToken}` : `${base}/api/mcp/<MCP_TOKEN>`;

  return (
    <div>
      <PageHeader
        icon={<SettingsIcon className="size-5" />}
        title="الإعدادات والمعرفة التجارية"
        description="المصدر الذي يقرأ منه Claude معلومات NX وسياساتها وحدودها. حدّثها لتوجيه عمله."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <SettingsForm settings={settings} />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />ربط Claude (MCP)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-muted-foreground">رابط الموصّل (انسخه كما هو)</span>
                  {env.mcpToken ? <Badge variant="success">جاهز</Badge> : <Badge variant="danger">الرمز غير مُعد</Badge>}
                </div>
                <CopyField value={connectorUrl} />
              </div>

              <div>
                <div className="text-xs font-medium mb-1.5">خطوات الربط في Claude</div>
                <ol className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-decimal pr-4">
                  <li>في Claude: <span className="text-foreground">Settings → Connectors → Add custom connector</span>.</li>
                  <li>الاسم: <span className="text-foreground">NX Targeting</span>، والرابط: الصق الرابط أعلاه كاملاً.</li>
                  <li><span className="text-foreground">بدون</span> إضافة أي Header و<span className="text-foreground">بدون</span> OAuth.</li>
                  <li>اضغط Add. إن ظهر «Couldn't determine sign-in» فاضغط <span className="text-foreground">Continue anyway</span>.</li>
                  <li>لا تضغط زر Connect الأسود — يُفترض أن يظهر متّصلاً مباشرة.</li>
                </ol>
              </div>

              <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border pt-3">
                الرمز مضمّن في الرابط، فعامله كسرّ. لمختبِر MCP أو curl يمكن استخدام
                <code className="font-mono mx-1">{base}/api/mcp</code> مع ترويسة
                <code className="font-mono mx-1" dir="ltr">Authorization: Bearer &lt;token&gt;</code>.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />Resend</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">الحالة:</span>
                {providerReady ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">غير مهيأ</Badge>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">المُرسِل:</span>
                <span dir="ltr" className="text-xs">{env.resendFrom || "—"}</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                يُضبط عبر <code className="font-mono">RESEND_API_KEY</code> و <code className="font-mono">RESEND_FROM</code>.
                وجّه Webhook التسليم إلى <code className="font-mono">/api/webhooks/resend</code>.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />ضوابط الأمان</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-disc pr-4">
                <li>لا يملك Claude وصولاً مباشراً لقاعدة البيانات.</li>
                <li>الإرسال يتطلب اعتماداً ويتحقق من الأهلية والحدود.</li>
                <li>لا يمكن تجاوز ضوابط الإرسال عبر MCP.</li>
                <li>كل عمليات MCP تُسجَّل تلقائياً.</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
