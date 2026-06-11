"use client";

import { cn } from '@/utils/cn';

interface LoadingSkeletonProps {
  className?: string;
  rows?: number;
}

export function LoadingSkeleton({ className, rows = 3 }: LoadingSkeletonProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-full bg-slate-900/60 animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 rounded bg-slate-900/60 animate-pulse" />
            <div className="h-2.5 w-1/2 rounded bg-slate-900/60 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
