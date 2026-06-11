"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/utils/cn';
import { LucideIcon } from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

interface SidebarProps {
  brand: string;
  brandIcon: string;
  items: NavItem[];
  footer?: React.ReactNode;
}

export function Sidebar({ brand, brandIcon, items, footer }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-900 bg-slate-950/80 shrink-0 p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white">
            {brandIcon}
          </div>
          <span className="text-lg font-bold text-slate-200">
            Fund<span className="text-violet-400">Forge</span>
          </span>
        </div>
        <div className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'w-full py-3 px-4 rounded-xl flex items-center gap-3 text-xs font-bold transition-all',
                  isActive
                    ? 'bg-violet-600/15 border border-violet-500/25 text-violet-400 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent'
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
      {footer && <div className="mt-8 pt-6 border-t border-slate-900">{footer}</div>}
    </aside>
  );
}
