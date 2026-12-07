import { Badge } from "@/components/ui/badge";

type Variant = "default" | "secondary" | "outline" | "success" | "warning" | "danger" | "muted";

export const opportunityStatusLabel: Record<string, string> = {
  New: "جديدة",
  Qualified: "مؤهلة",
  Contacted: "تم التواصل",
  Replied: "ردّ وارد",
  Won: "مكسوبة",
  Lost: "خاسرة",
  OnHold: "معلقة",
};

const opportunityStatusVariant: Record<string, Variant> = {
  New: "muted",
  Qualified: "default",
  Contacted: "secondary",
  Replied: "success",
  Won: "success",
  Lost: "danger",
  OnHold: "warning",
};

export const priorityLabel: Record<string, string> = {
  Low: "منخفضة",
  Medium: "متوسطة",
  High: "عالية",
  Urgent: "عاجلة",
};
const priorityVariant: Record<string, Variant> = {
  Low: "muted",
  Medium: "secondary",
  High: "warning",
  Urgent: "danger",
};

export const taskStatusLabel: Record<string, string> = {
  Pending: "معلقة",
  Running: "قيد التنفيذ",
  Completed: "مكتملة",
  Failed: "فشلت",
  Cancelled: "ملغاة",
};
const taskStatusVariant: Record<string, Variant> = {
  Pending: "warning",
  Running: "default",
  Completed: "success",
  Failed: "danger",
  Cancelled: "muted",
};

export const campaignStatusLabel: Record<string, string> = {
  Draft: "مسودة",
  Active: "نشطة",
  Paused: "متوقفة",
  Archived: "مؤرشفة",
};
const campaignStatusVariant: Record<string, Variant> = {
  Draft: "muted",
  Active: "success",
  Paused: "warning",
  Archived: "muted",
};

export const campaignModeLabel: Record<string, string> = {
  ResearchOnly: "بحث فقط",
  ManualApproval: "اعتماد يدوي",
  RestrictedAutoSend: "إرسال تلقائي مقيّد",
};

export const emailStatusLabel: Record<string, string> = {
  Draft: "مسودة",
  Approved: "معتمدة",
  Queued: "في الطابور",
  Sent: "مُرسلة",
  Delivered: "وصلت",
  Opened: "فُتحت",
  Clicked: "نُقر عليها",
  Bounced: "ارتدّت",
  Complained: "شكوى",
  Failed: "فشلت",
  Received: "واردة",
};
const emailStatusVariant: Record<string, Variant> = {
  Draft: "muted",
  Approved: "default",
  Queued: "secondary",
  Sent: "success",
  Delivered: "success",
  Opened: "success",
  Clicked: "success",
  Bounced: "danger",
  Complained: "danger",
  Failed: "danger",
  Received: "default",
};

export const deliveryEventLabel: Record<string, string> = {
  "email.sent": "أُرسلت",
  "email.delivered": "وصلت",
  "email.delivery_delayed": "تأخّر التسليم",
  "email.opened": "فُتحت",
  "email.clicked": "نُقر عليها",
  "email.bounced": "ارتدّت",
  "email.complained": "شكوى",
};

export const fitLabel: Record<string, string> = {
  Unknown: "غير محدد",
  Low: "منخفضة",
  Medium: "متوسطة",
  High: "عالية",
};
const fitVariant: Record<string, Variant> = {
  Unknown: "muted",
  Low: "secondary",
  Medium: "warning",
  High: "success",
};

export function OpportunityStatusBadge({ status }: { status: string }) {
  return <Badge variant={opportunityStatusVariant[status] ?? "muted"}>{opportunityStatusLabel[status] ?? status}</Badge>;
}
export function PriorityBadge({ priority }: { priority: string }) {
  return <Badge variant={priorityVariant[priority] ?? "muted"}>{priorityLabel[priority] ?? priority}</Badge>;
}
export function TaskStatusBadge({ status }: { status: string }) {
  return <Badge variant={taskStatusVariant[status] ?? "muted"}>{taskStatusLabel[status] ?? status}</Badge>;
}
export function CampaignStatusBadge({ status }: { status: string }) {
  return <Badge variant={campaignStatusVariant[status] ?? "muted"}>{campaignStatusLabel[status] ?? status}</Badge>;
}
export function EmailStatusBadge({ status }: { status: string }) {
  return <Badge variant={emailStatusVariant[status] ?? "muted"}>{emailStatusLabel[status] ?? status}</Badge>;
}
export function FitBadge({ rating }: { rating: string }) {
  return <Badge variant={fitVariant[rating] ?? "muted"}>ملاءمة {fitLabel[rating] ?? rating}</Badge>;
}
