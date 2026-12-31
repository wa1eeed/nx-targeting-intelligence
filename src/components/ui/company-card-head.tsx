import Link from "next/link";
import { Building2, Target, Megaphone, ArrowUpLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared card header for message/outreach cards: leads with the COMPANY (avatar +
 * bold name linked straight to its profile), with the subject/line as a secondary
 * line, and quick links to the company profile, the opportunity and the campaign.
 * Makes "open the company profile from the card" a first-class, obvious action.
 */
export function CompanyCardHead({
  companyId,
  name,
  subtitle,
  opportunityId,
  campaignId,
  campaignName,
  accent = "primary",
}: {
  companyId?: string | null;
  name: string | null;
  subtitle?: string | null;
  opportunityId?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  accent?: "primary" | "amber";
}) {
  const display = (name || "—").trim();
  const initial = display.replace(/[^\p{L}\p{N}]/u, "").charAt(0) || "؟";
  const avatarCls = accent === "amber" ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-accent text-primary";

  const Avatar = (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[10px] text-[15px] font-extrabold", avatarCls)}>{initial}</span>
  );

  return (
    <div className="flex min-w-0 items-start gap-2.5">
      {companyId ? <Link href={`/targeting/${companyId}`} aria-label="ملف العميل المحتمل" className="shrink-0">{Avatar}</Link> : Avatar}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {companyId ? (
            <Link href={`/targeting/${companyId}`} className="truncate text-[15px] font-extrabold hover:text-primary hover:underline">{display}</Link>
          ) : (
            <span className="truncate text-[15px] font-extrabold">{display}</span>
          )}
        </div>
        {subtitle ? <div className="mt-0.5 truncate text-[13px] text-muted-foreground">{subtitle}</div> : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {companyId ? <Chip href={`/targeting/${companyId}`} icon={<Building2 className="size-3" />} label="ملف العميل المحتمل" strong /> : null}
          {opportunityId ? <Chip href={`/opportunities/${opportunityId}`} icon={<Target className="size-3" />} label="الفرصة" /> : null}
          {campaignId ? <Chip href={`/campaigns/${campaignId}`} icon={<Megaphone className="size-3" />} label={campaignName || "الحملة"} /> : null}
        </div>
      </div>
    </div>
  );
}

function Chip({ href, icon, label, strong }: { href: string; icon: React.ReactNode; label: string; strong?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-8 max-w-[12rem] items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors",
        strong ? "bg-accent text-primary hover:bg-accent/70" : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground",
      )}
    >
      {icon}
      <span className="truncate">{label}</span>
      <ArrowUpLeft className="size-2.5 opacity-60" />
    </Link>
  );
}
