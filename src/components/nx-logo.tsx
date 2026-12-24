/** Real NX Solutions logo file (public/nx-logo.png) — never redrawn/invented.
 *  Height-driven; width follows the file's aspect ratio. */
export function NxLogo({ className = "h-9 w-auto" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/nx-logo.png" alt="NX Solutions" className={className} />;
}
