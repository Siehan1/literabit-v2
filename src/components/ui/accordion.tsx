import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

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
        "group/accordion-item rounded-2xl border border-input bg-card transition-colors open:border-primary",
        className,
      )}
      {...props}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-semibold text-foreground select-none transition-colors hover:bg-secondary/60 active:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-primary transition-transform duration-200 group-open/accordion-item:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

export { Accordion, AccordionItem };
