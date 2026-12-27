/**
 * Resolve which settings section a panel child belongs to.
 *
 * The settings page is a Server Component and SettingsShell is a Client
 * Component. Children crossing that boundary arrive as their RENDERED
 * output — a <section data-section="scheduling"> element — not as the
 * <Section id="scheduling"> element the page wrote, so `props.id` is
 * undefined on every panel. Reading only props.id made every panel id ""
 * and hid ALL panels (owner 2026-12-27: tab selected, scroll down,
 * nothing appears). The rendered data-section attribute is the identity
 * that actually survives; section order is the final fallback.
 */
export function resolvePanelId(
  props: { id?: string; "data-section"?: string } | undefined,
  index: number,
  sectionIds: readonly string[],
): string {
  const fromProps = props?.id || props?.["data-section"];
  if (fromProps && sectionIds.includes(fromProps)) return fromProps;
  return sectionIds[index] ?? "";
}
