import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-border bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-foreground",
        romantic: "border-cat-romantic/40 bg-cat-romantic/15 text-foreground",
        fun: "border-cat-fun/40 bg-cat-fun/15 text-foreground",
        competitive: "border-cat-competitive/40 bg-cat-competitive/15 text-foreground",
        date: "border-cat-date/40 bg-cat-date/15 text-foreground",
        online: "border-status-online/40 bg-status-online/15 text-emerald-700 dark:text-emerald-300",
        waiting: "border-status-waiting/40 bg-status-waiting/15 text-amber-800 dark:text-amber-300",
        locked: "border-status-locked/40 bg-status-locked/15 text-rose-700 dark:text-rose-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
