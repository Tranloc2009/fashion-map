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
      <label htmlFor={id} className="text-xs font-medium text-[#111111]">
        {label}
        {required && <span className="text-[#C83E2B] ml-1" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-[#575752]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
    </div>
  );
}

const baseInputClass =
  'w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm text-[#111111] placeholder:text-[#787872] transition-colors focus:border-[#111111] focus:outline-none';

export function Input({
  className = '',
  hasError,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  return (
    <input
      className={`${baseInputClass} ${hasError ? 'border-[#B91C1C]' : 'border-[#D8D8D1]'} ${className}`}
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
      className={`${baseInputClass} ${hasError ? 'border-[#B91C1C]' : 'border-[#D8D8D1]'} ${className}`}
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
      className={`w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#787872] transition-colors focus:border-[#111111] focus:outline-none ${hasError ? 'border-[#B91C1C]' : 'border-[#D8D8D1]'} ${className}`}
      {...props}
    />
  );
}
