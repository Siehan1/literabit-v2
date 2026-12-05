import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const cardVariants = cva("flex flex-col rounded-2xl border text-card-foreground", {
  variants: {
    variant: {
      default: "border-border bg-card",
      elevated: "border-border bg-card shadow-[0_3px_0_#ccd1d9]",
      tinted: "border-[#bbe6da] bg-accent text-foreground",
      warm: "border-[#edd18a] bg-warning-soft text-foreground",
    },
    padding: {
      none: "",
      sm: "p-4",
      default: "p-6",
    },
  },
  defaultVariants: {
    variant: "default",
    padding: "default",
  },
});

export type CardProps = ComponentProps<"div"> & VariantProps<typeof cardVariants>;

function Card({
  className,
  variant = "default",
  padding = "default",
  ...props
}: CardProps): React.JSX.Element {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant, padding, className }))}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: ComponentProps<"div">): React.JSX.Element {
  return (
    <div data-slot="card-header" className={cn("flex flex-col gap-1.5", className)} {...props} />
  );
}

function CardTitle({ className, ...props }: ComponentProps<"h3">): React.JSX.Element {
  return (
    <h3
      data-slot="card-title"
      className={cn("text-lg font-bold tracking-tight text-foreground", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: ComponentProps<"p">): React.JSX.Element {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: ComponentProps<"div">): React.JSX.Element {
  return <div data-slot="card-content" className={cn("mt-4", className)} {...props} />;
}

function CardFooter({ className, ...props }: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="card-footer"
      className={cn("mt-5 flex flex-wrap items-center gap-3", className)}
      {...props}
    />
  );
}

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, cardVariants };
