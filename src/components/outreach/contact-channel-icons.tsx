"use client";

import { Globe, Mail, Phone } from "lucide-react";
import { contactChannels, type ChannelSource, type ContactChannelKey } from "@/lib/contact-channels";
import { cn } from "@/lib/utils";

/**
 * WhatsApp line glyph (owner correction 2026-12-31): speech bubble with
 * tail + handset, drawn as an elegant stroke like the Lucide icons —
 * recognizable, never a filled brand blob.
 */
function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M20.6 11.7a8.6 8.6 0 1 1-12.5 7.6L3.2 20.8l1.6-4.7a8.6 8.6 0 1 1 15.8-4.4Z" />
      <path d="M9.1 8.7c.2-.4.4-.4.7-.4h.6c.2 0 .4 0 .5.3l.6 1.4c.1.2 0 .4-.1.5l-.5.5c.6 1.1 1.5 2 2.6 2.6l.5-.5c.1-.1.3-.2.5-.1l1.4.6c.3.1.3.3.3.5v.6c0 .3 0 .5-.4.7-3 .9-7.6-3.7-6.7-6.7Z" />
    </svg>
  );
}

function ChannelIcon({ k }: { k: ContactChannelKey }) {
  const cls = "size-[18px]";
  if (k === "email") return <Mail className={cls} strokeWidth={1.8} aria-hidden />;
  if (k === "whatsapp") return <WhatsAppGlyph className={cls} />;
  if (k === "phone") return <Phone className={cls} strokeWidth={1.8} aria-hidden />;
  return <Globe className={cls} strokeWidth={1.8} aria-hidden />;
}

/**
 * Contact channel icons (owner 2026-12-31, corrected same day): one
 * component wherever channels are shown. Unified single platform
 * colour, elegant line icons ~18px in a subtle 32px neutral chip —
 * never big multi-colour filled circles. Present = unified colour,
 * clickable (mailto / wa.me / tel / site in a new window) and never
 * opens the surrounding card; absent = muted gray with a slash and a
 * «ما فيه …» tooltip. Touch target stays 44px via padding around the
 * chip. Every icon carries tooltip + aria-label.
 */
export function ContactChannelIcons({
  company,
  className,
}: {
  company: ChannelSource;
  className?: string;
}) {
  const channels = contactChannels(company);
  return (
    <span className={cn("inline-flex items-center", className)} role="group" aria-label="قنوات التواصل">
      {channels.map((ch) =>
        ch.present && ch.href ? (
          <a
            key={ch.key}
            href={ch.href}
            {...(ch.external ? { target: "_blank", rel: "noreferrer" } : {})}
            title={ch.tooltip}
            aria-label={ch.tooltip}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto relative z-10 inline-flex size-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary/15">
              <ChannelIcon k={ch.key} />
            </span>
          </a>
        ) : (
          <span
            key={ch.key}
            title={ch.tooltip}
            role="img"
            aria-label={ch.tooltip}
            className="pointer-events-auto relative z-10 inline-flex size-11 shrink-0 items-center justify-center"
          >
            <span className="relative inline-flex size-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground/45">
              <ChannelIcon k={ch.key} />
              <span aria-hidden className="absolute h-px w-5 rotate-45 rounded bg-muted-foreground/50" />
            </span>
          </span>
        ),
      )}
    </span>
  );
}
