import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const containerVariants = cva("mx-auto w-full px-4 sm:px-6 lg:px-8", {
  variants: {
    size: {
      default: "max-w-6xl",
      narrow: "max-w-4xl",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

export type ContainerProps = ComponentProps<"div"> & VariantProps<typeof containerVariants>;

function Container({ className, size = "default", ...props }: ContainerProps): React.JSX.Element {
  return (
    <div data-slot="container" className={cn(containerVariants({ size, className }))} {...props} />
  );
}

export { Container, containerVariants };
