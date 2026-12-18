import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer active:scale-[0.98] min-h-[44px]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_rgba(212,155,53,0.65)] hover:bg-primary-hover",
        secondary:
          "bg-card text-foreground border border-border hover:bg-secondary",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-card/80",
        ghost: "text-foreground hover:bg-card/70",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        soft: "bg-ivory/90 text-foreground border border-border/80 hover:bg-card soft-shadow-sm",
      },
      size: {
        default: "px-5 py-2.5",
        sm: "min-h-[38px] px-3.5 py-1.5 text-xs",
        lg: "min-h-[50px] px-7 py-3 text-base",
        icon: "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
