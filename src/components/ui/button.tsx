import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Loader2 } from "lucide-react";

const TACTILE_PRESS =
  "active:translate-y-[3px] active:shadow-none disabled:translate-y-0 disabled:shadow-none motion-reduce:transition-none motion-reduce:active:translate-y-0";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent bg-clip-padding font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,border-color] duration-100 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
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
        ghost: "text-foreground hover:bg-secondary",
        link: "h-auto rounded-md px-0 py-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 text-sm",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-12 px-6 text-base [&_svg:not([class*='size-'])]:size-5",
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

export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    isLoading?: boolean;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {isLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
