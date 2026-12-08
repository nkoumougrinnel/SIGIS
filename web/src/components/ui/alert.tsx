import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Alerte : bandeau *-bg avec icône Lucide et texte de la couleur du statut. */
const alertVariants = cva("flex items-start gap-3 rounded-md p-3 text-body-sm", {
  variants: {
    variant: {
      info: "bg-action-subtle text-action",
      succes: "bg-success-bg text-success",
      attente: "bg-warning-bg text-warning",
      danger: "bg-danger-bg text-danger",
    },
  },
  defaultVariants: { variant: "info" },
});

const icones = { info: Info, succes: CircleCheck, attente: TriangleAlert, danger: CircleAlert };

function Alert({ className, variant, children, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  const Icone = icones[variant ?? "info"];
  return (
    <div role={variant === "danger" ? "alert" : "status"} className={cn(alertVariants({ variant }), className)} {...props}>
      <Icone className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export { Alert };
