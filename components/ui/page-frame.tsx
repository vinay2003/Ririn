import React from "react";
import { cn } from "@/lib/utils";

/**
 * Unified page frame primitive for consistent max-width, scroll padding,
 * radius, border, shadow, and header typography across app routes.
 */
export function PageFrame({
  children,
  className,
  surface = "plain",
}: {
  children: React.ReactNode;
  className?: string;
  surface?: "plain" | "paper" | "ruled" | "dotted";
}) {
  const surfaceClass =
    surface === "ruled"
      ? "paper-ruled rounded-3xl border border-border paper-shadow"
      : surface === "dotted"
      ? "paper-dotted rounded-3xl border border-border paper-shadow"
      : surface === "paper"
      ? "bg-paper rounded-3xl border border-border paper-shadow"
      : "";

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      <div
        className={cn(
          "pane-scroll page-scroll-pad h-full min-h-0 flex-1 overflow-y-auto",
          surface !== "plain" && "p-4 sm:p-6",
          surfaceClass,
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col items-start justify-between gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-end",
        className
      )}
    >
      <div className="min-w-0 max-w-2xl">
        {eyebrow && (
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 font-serif text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="w-full shrink-0 sm:w-auto">{action}</div>}
    </header>
  );
}
