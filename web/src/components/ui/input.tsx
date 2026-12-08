import * as React from "react";
import { cn } from "@/lib/utils";

/** Champ : surface, bordure border, radius-sm ; focus action + anneau ; erreur via aria-invalid. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "h-control w-full min-w-0 rounded-sm border border-border bg-surface px-3 text-body text-ink placeholder:text-text-muted",
        "focus-visible:border-action",
        "disabled:cursor-not-allowed disabled:opacity-40",
        "aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
