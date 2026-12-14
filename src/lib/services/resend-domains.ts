import { Resend } from "resend";
import { env } from "@/lib/env";

/** Thin wrapper over the Resend Domains API so the platform can read/manage sending &
 *  receiving domains (and their exact DNS records + verification status) without the
 *  user ever opening the Resend dashboard. Uses the same RESEND_API_KEY as sending. */

export type ResendRecord = {
  record?: string; // "SPF" | "DKIM" | "MX" | ...
  name: string;
  type: string; // TXT | MX | CNAME
  ttl?: string;
  status?: string; // verified | pending | not_started | failed
  value: string;
  priority?: number;
};
export type ResendDomainSummary = { id: string; name: string; status: string; region?: string; createdAt?: string };
export type ResendDomainDetail = ResendDomainSummary & { records: ResendRecord[] };

function client(): Resend | null {
  return env.resendApiKey ? new Resend(env.resendApiKey) : null;
}
export function resendApiConfigured(): boolean {
  return !!env.resendApiKey;
}

export async function listResendDomains(): Promise<{ ok: boolean; domains: ResendDomainSummary[]; error?: string }> {
  const c = client();
  if (!c) return { ok: false, domains: [], error: "no_api_key" };
  try {
    const { data, error } = await c.domains.list();
    if (error) return { ok: false, domains: [], error: error.message };
    const list: any[] = (data as any)?.data ?? [];
    return { ok: true, domains: list.map((d) => ({ id: d.id, name: d.name, status: d.status, region: d.region, createdAt: d.created_at })) };
  } catch (e: any) {
    return { ok: false, domains: [], error: e?.message ?? "error" };
  }
}

export async function getResendDomain(id: string): Promise<{ ok: boolean; domain?: ResendDomainDetail; error?: string }> {
  const c = client();
  if (!c) return { ok: false, error: "no_api_key" };
  try {
    const { data, error } = await c.domains.get(id);
    if (error) return { ok: false, error: error.message };
    const d = data as any;
    return {
      ok: true,
      domain: {
        id: d.id,
        name: d.name,
        status: d.status,
        region: d.region,
        createdAt: d.created_at,
        records: (d.records ?? []).map((r: any) => ({ record: r.record, name: r.name, type: r.type, ttl: r.ttl, status: r.status, value: r.value, priority: r.priority })),
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "error" };
  }
}

/** List + fetch records for every domain (accounts usually have 1–3). */
export async function listResendDomainsWithRecords(): Promise<{ ok: boolean; domains: ResendDomainDetail[]; error?: string }> {
  const listed = await listResendDomains();
  if (!listed.ok) return { ok: false, domains: [], error: listed.error };
  const details = await Promise.all(listed.domains.map((d) => getResendDomain(d.id)));
  return {
    ok: true,
    domains: details.filter((r) => r.ok && r.domain).map((r) => r.domain as ResendDomainDetail),
  };
}

export async function createResendDomain(name: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  const c = client();
  if (!c) return { ok: false, error: "no_api_key" };
  try {
    const { data, error } = await c.domains.create({ name });
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: (data as any)?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "error" };
  }
}

export async function verifyResendDomain(id: string): Promise<{ ok: boolean; error?: string }> {
  const c = client();
  if (!c) return { ok: false, error: "no_api_key" };
  try {
    const { error } = await c.domains.verify(id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "error" };
  }
}
