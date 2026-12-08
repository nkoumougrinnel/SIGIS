import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Badge de statut : radius-full, fond *-bg, texte de la couleur du statut, libellé toujours présent. */
const badgeVariants = cva("inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap", {
  variants: {
    variant: {
      neutre: "bg-neutral-bg text-text-muted",
      succes: "bg-success-bg text-success",
      attente: "bg-warning-bg text-warning",
      danger: "bg-danger-bg text-danger",
      selection: "bg-action-subtle text-action",
    },
  },
  defaultVariants: { variant: "neutre" },
});

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge };
