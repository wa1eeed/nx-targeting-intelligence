"use client";
import { useState } from "react";
import { Pencil, Trash2, X, RotateCcw, LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { editTaskAction, deleteTaskAction, cancelTaskAction, retryTaskAction, recoverStuckTaskAction } from "@/lib/actions/tasks";

type Task = { id: string; instructions: string; type: string; priority: string; status: string };

const TYPES = [
  { v: "Research", l: "بحث عن عملاء محتملين" },
  { v: "Marketing", l: "كتابة وإرسال رسائل" },
  { v: "Followup", l: "متابعة وقراءة نتائج" },
  { v: "Enrichment", l: "تكملة بيانات العملاء المحتملين" },
  { v: "Custom", l: "مخصص" },
];
const PRIORITIES = [
  { v: "Urgent", l: "عاجلة" },
  { v: "High", l: "عالية" },
  { v: "Medium", l: "متوسطة" },
  { v: "Low", l: "منخفضة" },
];

export function EditTask({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const running = task.status === "Running";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 rounded-[16px] text-muted-foreground hover:text-[#046077]" aria-label="تعديل" disabled={running} title={running ? "لا يمكن التعديل أثناء التنفيذ" : "تعديل"}>
          <Pencil className="size-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg rounded-[22px] shadow-md">
        <DialogHeader>
          <DialogTitle>تعديل المهمة</DialogTitle>
          <DialogDescription>عدّل التكليف قبل أن يلتقطه الذكاء الاصطناعي في جولته القادمة.</DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await editTaskAction(fd); setOpen(false); }} className="space-y-3">
          <input type="hidden" name="id" value={task.id} />
          <Field label="التكليف"><Textarea name="instructions" defaultValue={task.instructions} rows={4} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="النوع">
              <Select name="type" defaultValue={task.type}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</Select>
            </Field>
            <Field label="الأولوية">
              <Select name="priority" defaultValue={task.priority}>{PRIORITIES.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</Select>
            </Field>
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit">حفظ</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteTask({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 rounded-[16px] text-muted-foreground hover:text-destructive" aria-label="حذف"><Trash2 className="size-3.5" /></Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm rounded-[22px] shadow-md">
        <DialogHeader>
          <DialogTitle>حذف المهمة</DialogTitle>
          <DialogDescription>تُحذف المهمة نهائياً من الطابور. ما تقدر ترجعها.</DialogDescription>
        </DialogHeader>
        <form action={async (fd) => { await deleteTaskAction(fd); setOpen(false); }} className="flex gap-2">
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive">نعم، احذف</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelTask({ id }: { id: string }) {
  return (
    <form action={cancelTaskAction}>
      <input type="hidden" name="id" value={id} />
      <Button variant="ghost" size="sm" type="submit" className="min-h-11 text-muted-foreground"><X className="size-3.5" />إلغاء</Button>
    </form>
  );
}

/** Wave 4: retry a failed/cancelled task — back to Pending, error cleared. */
export function RetryTask({ id }: { id: string }) {
  return (
    <form action={retryTaskAction}>
      <input type="hidden" name="id" value={id} />
      <Button variant="outline" size="sm" type="submit" className="min-h-11 rounded-[16px] border-[#046077]/30 text-xs font-bold text-[#046077] shadow-sm hover:bg-[#046077]/[0.06]">
        <RotateCcw className="size-3.5" />إعادة محاولة
      </Button>
    </form>
  );
}

/** Wave 4: recover a stuck Running task whose claim lease expired. */
export function RecoverStuckTask({ id }: { id: string }) {
  return (
    <form action={recoverStuckTaskAction}>
      <input type="hidden" name="id" value={id} />
      <Button variant="outline" size="sm" type="submit" className="min-h-11 rounded-[16px] border-[#046077]/30 text-xs font-bold text-[#046077] shadow-sm hover:bg-[#046077]/[0.06]">
        <LifeBuoy className="size-3.5" />رجع المهام الواقفة
      </Button>
    </form>
  );
}
