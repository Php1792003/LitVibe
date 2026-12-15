import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "accent" | "outline" | "ghost" | "subtle" | "danger" | "link";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-navy text-white hover:bg-navy-700 shadow-sm",
  accent: "bg-orange text-navy hover:bg-orange-600 hover:text-white shadow-sm",
  outline: "border border-line bg-white text-navy hover:border-navy-200 hover:bg-cream",
  ghost: "text-navy hover:bg-navy-50",
  subtle: "bg-navy-50 text-navy hover:bg-navy-100",
  danger: "bg-rose text-white hover:bg-rose/90",
  link: "text-navy underline-offset-4 hover:underline px-0 h-auto",
};
const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3 py-1.5 text-[13px] gap-1.5",
  md: "min-h-10 px-4 py-2 text-sm gap-2",
  lg: "min-h-11 px-5 py-2.5 text-[14.5px] gap-2 sm:min-h-12 sm:px-6 sm:text-[15px]",
  icon: "size-9 shrink-0 p-0 sm:size-10",
};

export function buttonClasses({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex max-w-full items-center justify-center rounded-lg text-center font-medium leading-snug transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={buttonClasses({ variant, size, className })} {...props} />
));
Button.displayName = "Button";
