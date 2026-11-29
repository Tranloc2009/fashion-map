import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0A0A09] text-[#F4F1EA] hover:bg-[#232320] active:scale-[0.985] border border-[#0A0A09]',
  secondary:
    'bg-white text-[#0E0E0D] hover:bg-[#EAE6DC] hover:border-[#0E0E0D] border border-[#D8D3C8] active:scale-[0.985]',
  ghost:
    'bg-transparent text-[#0E0E0D] hover:bg-[#EAE6DC] border border-transparent active:scale-[0.985]',
  danger:
    'bg-[#E63B1E] text-white hover:bg-[#C72E14] border border-[#E63B1E] active:scale-[0.985]',
  accent:
    'bg-[#E63B1E] text-white hover:bg-[#C72E14] border border-[#E63B1E] active:scale-[0.985]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[48px] px-6 py-3 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63B1E] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
          aria-hidden="true"
        />
      ) : null}
      {children}
    </button>
  );
}
