import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const progressTrackVariants = cva(
  "w-full overflow-hidden rounded-full border border-border bg-secondary",
  {
    variants: {
      size: {
        sm: "h-2",
        default: "h-3",
        lg: "h-4",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

const progressFillVariants = cva(
  "h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
  {
    variants: {
      variant: {
        default: "bg-primary",
        xp: "bg-[#f6bb42]",
        cta: "bg-cta",
        success: "bg-success",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type ProgressProps = Omit<ComponentProps<"div">, "children"> &
  VariantProps<typeof progressTrackVariants> &
  VariantProps<typeof progressFillVariants> & {
    value: number;
    max?: number;
    label: string;
  };

function Progress({
  className,
  value,
  max = 100,
  label,
  size = "default",
  variant = "default",
  ...props
}: ProgressProps): React.JSX.Element {
  const safeMax = max > 0 ? max : 100;
  const clampedValue = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const percentage = Math.round((clampedValue / safeMax) * 100);

  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clampedValue}
      className={cn(progressTrackVariants({ size, className }))}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className={cn(progressFillVariants({ variant }))}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

export { Progress, progressFillVariants, progressTrackVariants };
