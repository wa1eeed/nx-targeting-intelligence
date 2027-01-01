import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AI_PROVIDERS, API_KEY_PERMISSIONS, API_RATE_LIMIT, type AiProviderState, type AiProviderKey } from "@/lib/ai-providers";
import { saveAiProviderAction, testAiProviderAction, createApiKeyAction, revokeApiKeyAction } from "@/lib/actions/settings";
import { formatDateTime } from "@/lib/utils";

/**
 * AI provider APIs + public API keys (SaaS phase 1). Optional layer:
 * disabled by default, no key required, platform works without any of it.
 */
export function AiProvidersPanel({ states }: { states: Record<AiProviderKey, AiProviderState> }) {
  return (
    <div className="space-y-5">
      <p className="rounded-[16px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
        طبقة اختيارية: اربط مفتاح مزود ذكاء اصطناعي من حسابك عشان المنصة تستخدمه داخلها.
        <b className="text-foreground"> المنصة تشتغل كاملة بدون أي مفتاح</b>، والمفاتيح تنحفظ مشفرة وما تظهر مرة ثانية.
      </p>
      {AI_PROVIDERS.map((p) => {
        const s = states[p.key];
        return (
          <Card key={p.key} className="rounded-[22px] shadow-sm">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {p.label}
                <Badge variant={s.enabled ? "success" : "muted"}>{s.enabled ? "مفعّل" : "معطّل"}</Badge>
                {s.hasKey ? <Badge variant="info">المفتاح محفوظ مشفراً</Badge> : <Badge variant="muted">ما فيه مفتاح</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form action={saveAiProviderAction} className="grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="provider" value={p.key} />
                <Field label="المفتاح" hint={p.keyHint + ". اتركه فاضي عشان يبقى المحفوظ."}>
                  <Input name="apiKey" type="password" dir="ltr" autoComplete="off" placeholder={s.hasKey ? "••••••••" : ""} />
                </Field>
                <Field label="النموذج">
                  <Select name="model" defaultValue={s.model}>
                    {p.models.map((m) => <option key={m} value={m}>{m}</option>)}
                  </Select>
                </Field>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
                  <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="size-5 accent-[hsl(var(--primary))]" />
                  تفعيل هالمزود داخل المنصة
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" className="min-h-11">حفظ</Button>
                </div>
              </form>
              <form action={testAiProviderAction} className="mt-3">
                <input type="hidden" name="provider" value={p.key} />
                <Button type="submit" variant="outline" className="min-h-11">اختبر الاتصال</Button>
              </form>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

type PublicKey = {
  id: string; name: string; prefix: string;
  permissions: string[]; createdAt: string; revokedAt?: string | null;
};

export function ApiKeysPanel({ keys }: { keys: PublicKey[] }) {
  return (
    <div className="space-y-5">
      <p className="rounded-[16px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
        مفاتيح لأنظمتك الثانية توصل للمنصة برمجياً. كل مفتاح بصلاحياته: قراءة، كتابة، إرسال.
        الحد: <b className="text-foreground">{API_RATE_LIMIT.label}</b>. المفتاح يظهر مرة وحدة عند إنشائه، وينحفظ عندنا بصمته بس.
      </p>
      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>مفتاح جديد</CardTitle></CardHeader>
        <CardContent>
          <form action={createApiKeyAction} className="space-y-4">
            <Field label="اسم المفتاح" hint="مثال: نظام المحاسبة، موقعنا">
              <Input name="name" required />
            </Field>
            <div className="grid gap-2 sm:grid-cols-3">
              {API_KEY_PERMISSIONS.map((p) => (
                <label key={p.key} className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[16px] border border-border p-3 text-sm">
                  <input type="checkbox" name={`perm_${p.key}`} defaultChecked={p.key === "read"} className="mt-0.5 size-5 accent-[hsl(var(--primary))]" />
                  <span><b className="block">{p.label}</b><span className="text-[13px] text-muted-foreground">{p.desc}</span></span>
                </label>
              ))}
            </div>
            <Button type="submit" className="min-h-11">أنشئ المفتاح</Button>
          </form>
        </CardContent>
      </Card>
      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>مفاتيحك</CardTitle></CardHeader>
        <CardContent>
          {keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">ما فيه مفاتيح للحين. أنشئ أول مفتاح إذا عندك نظام ثاني يبغى يوصل للمنصة.</p>
          ) : (
            <ul className="divide-y divide-border">
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <b className="block">{k.name}</b>
                    <span className="text-[13px] text-muted-foreground" dir="ltr">{k.prefix}…</span>
                    <span className="block text-[13px] text-muted-foreground">
                      {k.permissions.map((p) => API_KEY_PERMISSIONS.find((x) => x.key === p)?.label ?? p).join("، ")}
                      {k.createdAt ? ` · انشئ ${formatDateTime(k.createdAt)}` : ""}
                    </span>
                  </span>
                  {k.revokedAt
                    ? <Badge variant="danger">ملغي</Badge>
                    : (
                      <form action={revokeApiKeyAction}>
                        <input type="hidden" name="id" value={k.id} />
                        <Button type="submit" variant="outline" className="min-h-11 text-destructive">إلغاء</Button>
                      </form>
                    )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
