/**
 * Contact channels definition (owner 2026-12-31): channels are shown as
 * clear icons everywhere — email envelope, WhatsApp glyph, phone,
 * website globe — never as the words «بريد · موقع». Present =
 * unified platform colour + clickable action; absent = muted gray
 * with a slash and a
 * «ما فيه …» tooltip. One definition feeds the leads list, opportunity
 * cards and the lead page header.
 */
export type ContactChannelKey = "email" | "whatsapp" | "phone" | "website";

export type ContactChannel = {
  key: ContactChannelKey;
  label: string;
  present: boolean;
  href: string | null;
  external: boolean;
  tooltip: string;
};

export type ChannelSource = {
  email?: string | null;
  salesEmail?: string | null;
  procurementEmail?: string | null;
  adminEmail?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  mobile?: string | null;
  website?: string | null;
};

function waHref(raw?: string | null): string | null {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("05") && digits.length === 10) digits = "966" + digits.slice(1);
  return digits.length >= 11 ? `https://wa.me/${digits}` : null;
}

function siteHref(raw?: string | null): string | null {
  const v = (raw || "").trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export function contactChannels(c: ChannelSource): ContactChannel[] {
  const email = c.email || c.salesEmail || c.procurementEmail || c.adminEmail || null;
  const phone = c.mobile || c.phone || null;
  const wa = waHref(c.whatsapp);
  const site = siteHref(c.website);
  return [
    {
      key: "email", label: "البريد", present: Boolean(email),
      href: email ? `mailto:${email}` : null, external: false,
      tooltip: email ? `راسلهم بريد: ${email}` : "ما فيه بريد",
    },
    {
      key: "whatsapp", label: "واتساب", present: Boolean(wa),
      href: wa, external: true,
      tooltip: wa ? "افتح واتساب" : "ما فيه واتساب",
    },
    {
      key: "phone", label: "الهاتف", present: Boolean(phone),
      href: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null, external: false,
      tooltip: phone ? `اتصل: ${phone}` : "ما فيه رقم هاتف",
    },
    {
      key: "website", label: "الموقع", present: Boolean(site),
      href: site, external: true,
      tooltip: site ? "افتح الموقع في نافذة جديدة" : "ما فيه موقع",
    },
  ];
}
