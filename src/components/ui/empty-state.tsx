"use client";

import { useState } from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center text-slate-700 mb-4">{icon}</div>
      <h3 className="text-sm font-bold text-slate-300 mb-1">{title}</h3>
      {description && <p className="text-xs text-slate-500 mb-4 max-w-xs">{description}</p>}
      {action && (
        <button onClick={action.onClick} className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold">
          {action.label}
        </button>
      )}
    </div>
  );
}
