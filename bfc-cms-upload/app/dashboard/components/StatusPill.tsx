"use client";

import { motion } from "framer-motion";
import type { ComplaintStatus } from "../types";
import { cn, STATUS_STYLES, statusLabel } from "../utils";

export function StatusPill({ status, className }: { status: ComplaintStatus; className?: string }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        style.pill,
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        {style.pulse && (
          <motion.span
            className={cn("absolute inline-flex h-full w-full rounded-full opacity-60", style.dot)}
            animate={{ scale: [1, 1.8, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
          />
        )}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", style.dot)} />
      </span>
      {statusLabel(status)}
    </span>
  );
}
