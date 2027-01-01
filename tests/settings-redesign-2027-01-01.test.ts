import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
const shell = readFileSync("src/app/(app)/settings/settings-shell.tsx", "utf8");

describe("settings redesign (owner 2027-01-01, same elements)", () => {
  it("keeps all 20 sections with same ids, labels and groups", () => {
    for (const id of ["setup", "business", "writing", "landing", "scheduling", "sending",
      "deliverability", "booking", "whatsapp", "phone", "triggers", "connect", "providers",
      "apikeys", "connectors", "webhooks", "storage", "tools", "sounds", "danger"])
      expect(page).toContain(`id: "${id}"`);
    for (const t of ["الربط والإعداد", "وش نبيع ولمن", "قواعد الرسائل والإرسال", "سلامة الإرسال",
      "ربط الذكاء الاصطناعي (MCP)", "حذف كل البيانات", "الأساس", "الربط الخارجي"])
      expect(page).toContain(t);
  });
  it("keeps completeness states and shell behaviour hooks", () => {
    for (const t of ["مكتمل", "ناقص", "الناقص:", "ليش يهم:"]) expect(page).toContain(t);
    for (const t of ["أقسام الإعدادات", "role=\"tablist\"", "aria-selected", "panel-"])
      expect(shell).toContain(t);
  });
  it("keeps every panel component mounted", () => {
    for (const t of ["SettingsForm", "SchedulingForm", "DeliveryStopPanel", "HealthPanel",
      "GuideEditor", "SoundSettings", "ResetData", "Diagnostics"])
      expect(page).toContain(t);
  });
  it("applies rounded-[22px] cards, teal gradient tab and frameless section icons", () => {
    expect(page).toContain("rounded-[22px]");
    expect(page).toContain("from-[#0aa6a6] to-[#046077]");
    expect(shell).toContain("from-[#046077] to-[#0b3556]");
    expect(page).not.toContain("ring-primary/15");
  });
});
