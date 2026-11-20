import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  helperText?: string;
};

export function Input({ className, label, helperText, id, ...props }: InputProps) {
  const inputId = id ?? props.name;

  return (
    <label className="grid gap-2 text-sm font-medium text-brand-navy">
      {label ? <span>{label}</span> : null}
      <input
        id={inputId}
        className={cn("form-control", className)}
        {...props}
      />
      {helperText ? (
        <span className="text-xs font-normal text-muted">{helperText}</span>
      ) : null}
    </label>
  );
}
