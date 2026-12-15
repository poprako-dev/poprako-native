import type { ReactElement, ReactNode } from "react";
import { className } from "@/shared/utility/class-name";

type FloatingActionGroupProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

export function FloatingActionGroup({
  label,
  children,
  className: customClass = "",
}: FloatingActionGroupProps): ReactElement {
  return (
    <div
      role="group"
      aria-label={label}
      className={className(
        "flex h-8 items-stretch overflow-hidden divide-x divide-border rounded-sm bg-background/95 text-muted-foreground shadow-2xl backdrop-blur-md",
        customClass,
      )}
    >
      {children}
    </div>
  );
}
