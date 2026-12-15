import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const HELP_TEXT =
  "max-w-[70ch] text-[13px] leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground";

export function AssessmentSection(
  { icon: Icon, color, title, description, children }: {
    icon: LucideIcon;
    color: string;
    title: string;
    description?: string;
    children: ReactNode;
  },
) {
  return (
    <section>
      <header className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white",
            color,
          )}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </header>
      <div className="mt-5 space-y-5 sm:pl-[52px]">{children}</div>
    </section>
  );
}
