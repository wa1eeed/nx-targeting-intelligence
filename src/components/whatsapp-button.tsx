import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Normalize a phone/whatsapp value to wa.me international digits.
 *  Handles +966…, 00966…, and Saudi local 05XXXXXXXX. */
function toWaDigits(raw?: string | null): string {
  if (!raw) return "";
  let d = raw.replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "966" + d.slice(1);
  return d;
}

/** Click-to-chat WhatsApp button — opens WhatsApp Web / the desktop app with the
 *  recipient and a prefilled message. The manager reviews and sends it himself,
 *  so there is no API, no cost, and no automated sending. */
export function WhatsAppButton({
  number,
  text,
  label = "راسِل عبر واتساب",
  size = "md",
  className,
}: {
  number?: string | null;
  text?: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const digits = toWaDigits(number);
  if (!digits) return null;
  const href = `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg font-medium text-white shadow-sm transition-all hover:brightness-110 active:brightness-95",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm",
        className,
      )}
      style={{ background: "#25D366" }}
    >
      <MessageCircle className={size === "sm" ? "size-3.5" : "size-4"} />
      {label}
    </a>
  );
}
