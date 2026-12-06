import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Loader2 } from "lucide-react";
import { buttonVariants, type ButtonVariantProps } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export type ButtonProps = ButtonPrimitive.Props &
  ButtonVariantProps & {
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
  const isDisabled = Boolean(disabled) || isLoading;

  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={isDisabled}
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
