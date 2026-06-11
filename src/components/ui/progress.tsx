import * as React from "react";
import { cn } from "@/utils/cn";

function Progress({ value = 0, className }: { value?: number; className?: string }) {
  return (
    <div className={cn("w-full bg-slate-900 rounded-full h-1.5 overflow-hidden", className)}>
      <div
        className="h-full bg-violet-600 transition-all duration-500"
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );
}

export { Progress };
