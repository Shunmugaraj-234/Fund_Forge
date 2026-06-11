import { AlertCircle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/utils/cn";

type AlertVariant = "info" | "success" | "warning" | "error";

function Alert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const icons = {
    info: <Info className="h-4 w-4 text-violet-400" />,
    success: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
    warning: <AlertCircle className="h-4 w-4 text-amber-400" />,
    error: <XCircle className="h-4 w-4 text-rose-400" />,
  };

  return (
    <div
      className={cn(
        "flex gap-3 rounded-xl border border-slate-900 bg-slate-900/30 p-4",
        className
      )}
    >
      {icons[variant]}
      <div className="flex-1">
        {title && <h4 className="text-sm font-semibold text-slate-200">{title}</h4>}
        <div className="text-xs text-slate-400 mt-1">{children}</div>
      </div>
    </div>
  );
}

export { Alert };
