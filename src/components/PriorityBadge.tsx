import { findPriority } from "@/lib/ticketConfig";
import { cn } from "@/lib/utils";

export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  const cfg = findPriority(priority);
  const color = cfg?.color ?? "#94A3B8";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em]",
        className,
      )}
      style={{ color, borderColor: `${color}55`, backgroundColor: `${color}12` }}
    >
      {priority}
    </span>
  );
}
