import type { InputHTMLAttributes } from "react";

// Add a visible label to the standard properties of an HTML input.
type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
    id: string;
    label: string;
};

export function TextField({
    id,
    label,
    className = "",
    ...inputProps
}: TextFieldProps) {
    return (
    <div>
    <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-care-navy">
        {label}
    </label>

        <input
        id={id}
        className={`min-h-11 w-full rounded-md border border-care-border px-3 py-3 text-base text-care-ink placeholder:text-care-muted focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15 ${className}`}
        {...inputProps}
        />
    </div>
    );
}