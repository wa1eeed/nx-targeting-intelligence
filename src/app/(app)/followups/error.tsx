"use client";
import { RouteError } from "@/components/route-states";

export default function Error({ reset }: { reset: () => void }) {
  return <RouteError reset={reset} label="المتابعات والجدولة" />;
}
