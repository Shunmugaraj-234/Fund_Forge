"use client";

import { useState, useEffect } from "react";

import { cn } from "@/utils/cn";

function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-slate-900/60",
        className
      )}
    />
  );
}

export { Skeleton };
