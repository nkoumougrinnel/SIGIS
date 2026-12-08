import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// Variantes du design system (docs/design-system/README.md, « Styles des composants ») :
// principal (default), secondaire (outline), danger (destructive), discret (ghost).
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-label whitespace-nowrap transition-colors disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-danger [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-action text-on-action hover:bg-action-hover",
        outline: "border border-action bg-transparent text-action hover:bg-action-subtle",
        destructive: "bg-danger text-white hover:opacity-90",
        ghost: "text-action hover:bg-action-subtle",
        link: "text-action underline underline-offset-4 hover:text-action-hover",
        icon: "border border-border bg-surface text-text-muted hover:bg-neutral-bg hover:text-ink",
      },
      size: {
        default: "h-control px-4",
        sm: "h-9 px-3",
        icon: "size-10",
        inline: "h-auto p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
