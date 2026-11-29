import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'rainbow' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#792EFF] text-white hover:bg-[#621CE6] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] hover:shadow-[4px_4px_0px_#151322] hover:-translate-y-0.5 active:translate-y-0 active:shadow-none',
  secondary:
    'bg-white text-[#151322] hover:bg-[#F0ECFF] border-2 border-[#151322] shadow-[2px_2px_0px_#151322] active:translate-y-0 active:shadow-none',
  accent:
    'bg-[#D7FF38] text-[#151322] hover:bg-[#C6F01E] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] hover:-translate-y-0.5 active:translate-y-0 active:shadow-none',
  rainbow:
    'relative isolate border-[3px] border-transparent text-white bg-[linear-gradient(#151322,#151322),linear-gradient(90deg,#FF3D9A,#FF6B24,#D7FF38,#20DFFF,#792EFF,#FF3D9A)] bg-[length:100%_100%,240%_100%] [background-clip:padding-box,border-box] [background-origin:border-box] animate-rainbow motion-reduce:animate-none shadow-[0_12px_32px_rgba(121,46,255,0.24)] hover:-translate-y-0.5 active:scale-[0.985]',
  ghost:
    'bg-transparent text-[#151322] hover:bg-[#F0ECFF] border border-transparent active:scale-[0.985]',
  danger:
    'bg-[#FF3D9A] text-white hover:bg-[#E12581] border-2 border-[#151322] shadow-[3px_3px_0px_#151322] active:translate-y-0 active:shadow-none',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[50px] px-6 py-3 text-sm',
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
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-display font-bold tracking-[0.01em] whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245BFF] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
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
