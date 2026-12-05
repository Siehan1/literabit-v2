import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";

export type AccordionProps = ComponentProps<"div">;

function Accordion({ className, ...props }: AccordionProps): React.JSX.Element {
  return <div data-slot="accordion" className={cn("flex flex-col gap-3", className)} {...props} />;
}

export type AccordionItemProps = Omit<ComponentProps<"details">, "title"> & {
  title: ReactNode;
};

function AccordionItem({
  className,
  title,
  children,
  ...props
}: AccordionItemProps): React.JSX.Element {
  return (
    <details
      data-slot="accordion-item"
      className={cn(
        "group rounded-2xl border border-border bg-card transition-colors open:border-[#bbe6da]",
        className,
      )}
      {...props}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-semibold text-foreground outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-primary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

export { Accordion, AccordionItem };
