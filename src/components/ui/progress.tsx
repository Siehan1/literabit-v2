import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const progressTrackVariants = cva(
  "w-full overflow-hidden rounded-full border border-input bg-secondary",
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
  "h-full w-full origin-left rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none",
  {
    variants: {
      variant: {
        default: "bg-primary",
        xp: "bg-xp-bar",
        cta: "bg-cta",
        success: "bg-success",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type ProgressCalculation = {
  safeMax: number;
  clampedValue: number;
  percentage: number;
};

export function calculateProgress(value: number, max = 100): ProgressCalculation {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? value : 0;
  const clampedValue = Math.min(safeMax, Math.max(0, safeValue));
  const percentage = Math.round((clampedValue / safeMax) * 100);
  return { safeMax, clampedValue, percentage };
}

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
  const { safeMax, clampedValue, percentage } = calculateProgress(value, max);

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
        style={{ transform: `scaleX(${percentage / 100})` }}
      />
    </div>
  );
}

export { Progress, progressFillVariants, progressTrackVariants };
