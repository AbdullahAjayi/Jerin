import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={`w-full min-h-[44px] px-3.5 py-2 bg-white border rounded-lg text-base text-[#191716] placeholder:text-[#969188] transition-colors outline-none ${
            error
              ? 'border-[#C83E23] focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23]'
              : 'border-[#CEC7B8] focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23]'
          } ${className}`}
          {...props}
        />
        {hint && !error && <p className="text-xs text-[#969188]">{hint}</p>}
        {error && <p className="text-xs text-[#C83E23] font-medium">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
