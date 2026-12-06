import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-accent-border bg-accent text-accent-foreground",
        xp: "border-xp-border bg-xp text-xp-foreground",
        cta: "border-cta-border bg-cta-soft text-cta",
        success: "border-success-border bg-success-soft text-success",
        warning: "border-warning-border bg-warning-soft text-warning",
        destructive: "border-destructive-border bg-destructive-soft text-destructive",
        neutral: "border-border bg-secondary text-foreground",
        outline: "border-input bg-card text-foreground",
      },
      size: {
        default: "px-2.5 py-0.5 text-xs leading-5",
        lg: "px-3 py-1 text-sm leading-5 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

function Badge({
  className,
  variant = "default",
  size = "default",
  ...props
}: BadgeProps): React.JSX.Element {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
