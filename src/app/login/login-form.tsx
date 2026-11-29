"use client";
import { useFormState, useFormStatus } from "react-dom";
import { loginAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "جارٍ الدخول..." : "دخول"}
    </Button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useFormState(loginAction, null as { error?: string } | null);
  return (
    <Card>
      <CardContent className="pt-5">
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next ?? "/"} />
          <Field label="البريد الإلكتروني">
            <Input name="email" type="email" dir="ltr" placeholder="manager@nx.sa" required autoComplete="email" />
          </Field>
          <Field label="كلمة المرور">
            <Input name="password" type="password" dir="ltr" required autoComplete="current-password" />
          </Field>
          {state?.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
          <SubmitBtn />
        </form>
      </CardContent>
    </Card>
  );
}
