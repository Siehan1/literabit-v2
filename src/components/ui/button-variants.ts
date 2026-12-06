import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const TACTILE_PRESS =
  "active:translate-y-[3px] active:shadow-none disabled:translate-y-0 disabled:shadow-none data-disabled:translate-y-0 data-disabled:shadow-none aria-disabled:translate-y-0 aria-disabled:shadow-none motion-reduce:transition-none motion-reduce:active:translate-y-0";

export const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent bg-clip-padding font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,border-color] duration-100 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:outline-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: cn(
          "bg-primary text-primary-foreground shadow-[0_3px_0_#0f5948] hover:bg-[#136b57]",
          TACTILE_PRESS,
        ),
        cta: cn(
          "bg-cta text-cta-foreground shadow-[0_3px_0_#8f2818] hover:bg-[#a8301d]",
          TACTILE_PRESS,
        ),
        xp: cn(
          "bg-xp text-xp-foreground shadow-[0_3px_0_#d99b16] hover:bg-[#f6bb42]",
          TACTILE_PRESS,
        ),
        secondary: cn(
          "bg-accent text-accent-foreground shadow-[0_3px_0_#bbe6da] hover:bg-[#d7f3eb]",
          TACTILE_PRESS,
        ),
        outline: cn(
          "border-input bg-card text-foreground shadow-[0_3px_0_#ccd1d9] hover:bg-background",
          TACTILE_PRESS,
        ),
        destructive: cn(
          "bg-destructive text-destructive-foreground shadow-[0_3px_0_#962330] hover:bg-[#ad2a38]",
          TACTILE_PRESS,
        ),
        ghost: "text-foreground hover:bg-secondary active:bg-border/60",
        link: "h-auto rounded-md px-0 py-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 text-sm",
        sm: "min-h-9 rounded-lg px-3 text-xs",
        lg: "min-h-12 px-6 text-base [&_svg:not([class*='size-'])]:size-5",
        icon: "size-11",
        "icon-sm": "size-9 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
