import * as React from "react";
import { cn } from "@/utils/cn";

function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "glass-panel rounded-2xl border border-slate-900 p-6 shadow-glass",
        className
      )}
      {...props}
    />
  );
}

export { Card };
