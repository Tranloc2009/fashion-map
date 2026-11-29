import React from 'react';

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FormField({ id, label, error, hint, required, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-[0.04em] text-[#151322]">
        {label}
        {required ? (
          <span className="text-[#FF3D9A] ml-1" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-[#4A4461]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" aria-live="polite" className="text-xs font-semibold text-[#DC2626]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const baseInputClass =
  'w-full min-h-[44px] rounded-xl border-2 bg-white px-3.5 py-2 text-sm text-[#151322] placeholder:text-[#6E6787] transition-[border-color,box-shadow] duration-150 focus-visible:border-[#245BFF] focus-visible:ring-4 focus-visible:ring-[#245BFF]/18 focus-visible:outline-none';

export function Input({
  className = '',
  hasError,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  return (
    <input
      aria-invalid={hasError || undefined}
      className={`${baseInputClass} ${hasError ? 'border-[#DC2626]' : 'border-[#151322]/20 hover:border-[#792EFF]/60'} ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = '',
  hasError,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }) {
  return (
    <select
      aria-invalid={hasError || undefined}
      className={`${baseInputClass} ${hasError ? 'border-[#DC2626]' : 'border-[#151322]/20 hover:border-[#792EFF]/60'} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className = '',
  hasError,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={`w-full rounded-xl border-2 bg-white px-3.5 py-2.5 text-sm text-[#151322] placeholder:text-[#6E6787] transition-[border-color,box-shadow] duration-150 focus-visible:border-[#245BFF] focus-visible:ring-4 focus-visible:ring-[#245BFF]/18 focus-visible:outline-none ${hasError ? 'border-[#DC2626]' : 'border-[#151322]/20 hover:border-[#792EFF]/60'} ${className}`}
      {...props}
    />
  );
}
