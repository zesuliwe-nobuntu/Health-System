// Import the standard HTML button properties as a TypeScript type.
import type { ButtonHTMLAttributes } from "react";

// Restrict the visual style to these two choices.
type ButtonVariant = "primary" | "secondary";

// Accept normal button properties plus our custom variant.
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
};

export function Button({
    variant = "primary",
    className = "",
    type = "button",
    ...props
}: ButtonProps) {
    // These styles are shared by both button variants.
    const baseStyles =
    "inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

     // Pick the color styles based on the variant property.
    const variantStyles =
        variant === "primary"
        ? "bg-care-blue text-white hover:bg-care-blueHover"
        : "border border-care-border bg-care-surface text-care-navy hover:bg-care-canvas";

    return (
        <button
        type={type}
        className={`${baseStyles} ${variantStyles} ${className}`}
        {...props}
        />
    );
}
