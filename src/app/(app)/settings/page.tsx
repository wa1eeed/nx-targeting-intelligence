import { Plug, Mail, ShieldCheck, Settings as SettingsIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { getSettings } from "@/lib/services/settings";
import { getEmailProvider } from "@/lib/email/provider";
import { env } from "@/lib/env";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  const providerReady = getEmailProvider().configured;
  const mcpUrl = `${env.appUrl.replace(/\/$/, "")}/api/mcp`;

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
              <CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />ربط MCP</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground mb-1">نقطة النهاية (Remote MCP)</div>
                <code className="block font-mono text-xs bg-muted rounded-md p-2 break-all" dir="ltr">{mcpUrl}</code>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">المصادقة</div>
                <code className="block font-mono text-xs bg-muted rounded-md p-2" dir="ltr">Authorization: Bearer &lt;MCP_TOKEN&gt;</code>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">حالة الرمز:</span>
                {env.mcpToken ? <Badge variant="success">مُعد</Badge> : <Badge variant="danger">غير مُعد</Badge>}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                أضف هذه النقطة كـ Custom Connector في Claude، مع الرمز في المتغير <code className="font-mono">MCP_TOKEN</code>.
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
