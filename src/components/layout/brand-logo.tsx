import { cn } from "cn";
import { BookOpen } from "lucide-react";

export type BrandLogoProps = {
  className?: string;
};

function BrandLogo({ className }: BrandLogoProps): React.JSX.Element {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_2px_0_#0f5948]"
      >
        <BookOpen className="size-5" />
      </span>
      <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
        Literabit
      </span>
    </span>
  );
}

export { BrandLogo };
