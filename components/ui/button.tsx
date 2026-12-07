import React from 'react';
import { LoaderCircle } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'whatsapp' | 'secondary' | 'subtle' | 'destructive' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  loadingText?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className = '',
      variant = 'secondary',
      size = 'md',
      isLoading = false,
      loadingText,
      disabled,
      ...props
    },
    ref
  ) => {
    // Base styles: mobile tap target >= 44px, crisp corners, tactile active press
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-md transition-colors duration-100 select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-[0.5px]';

    const sizeStyles = {
      sm: 'min-h-[38px] px-3 text-xs gap-1.5',
      md: 'min-h-[44px] px-4 text-sm gap-2',
      lg: 'min-h-[48px] px-5 text-base gap-2.5',
    }[size];

    const variantStyles = {
      primary: 'bg-[#C83E23] text-white hover:bg-[#B0341B]',
      whatsapp: 'bg-[#25D366] text-white hover:bg-[#20BA5A]',
      secondary: 'bg-white text-[#191716] border border-[#CEC7B8] hover:bg-[#F4F0E8]',
      subtle: 'bg-[#F4F0E8] text-[#191716] hover:bg-[#EDE7DC] border border-[#E6E1D6]',
      destructive:
        'bg-white text-[#991B1B] border border-[#E6E1D6] hover:bg-[#FEF2F2] hover:border-[#FECACA]',
      ghost: 'bg-transparent text-[#635F5A] hover:text-[#191716] hover:bg-[#F4F0E8]',
    }[variant];

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        {...props}
      >
        {isLoading && <LoaderCircle className="w-4 h-4 animate-spin shrink-0" />}
        {isLoading && loadingText ? <span>{loadingText}</span> : children}
      </button>
    );
  }
);

Button.displayName = 'Button';
