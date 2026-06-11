import { Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";

function Spinner({ className }: { className?: string }) {
  return (
    <Loader2 className={cn("h-5 w-5 animate-spin text-violet-500", className)} />
  );
}

export { Spinner };
