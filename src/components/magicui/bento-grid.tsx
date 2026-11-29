/**
 * Adapted from Magic UI (`@magicui/bento-grid`)
 * Upstream source: https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/bento-grid.tsx
 * License: MIT (Copyright (c) Magic UI)
 *
 * LOCALFIT Adaptations:
 * - Uses `lucide-react` (`ArrowRight`) instead of `@radix-ui/react-icons` to avoid redundant icon libraries.
 * - Renders accessible editorial link CTAs directly instead of importing shadcn `button.tsx`, preventing
 *   collision with LOCALFIT's custom `src/components/ui/Button.tsx`.
 * - Tuned surface, hairline border, typography, and accent hover tokens to LOCALFIT's Saigon editorial palette.
 */
import { type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface BentoGridProps extends ComponentPropsWithoutRef<'div'> {
  children: ReactNode;
  className?: string;
}

export interface BentoCardProps extends ComponentPropsWithoutRef<'div'> {
  name: string;
  className?: string;
  background: ReactNode;
  Icon: React.ElementType;
  description: string;
  href: string;
  cta: string;
  onCtaClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

const BentoGrid = ({ children, className, ...props }: BentoGridProps) => {
  return (
    <div
      className={cn(
        'grid w-full auto-rows-[20rem] sm:auto-rows-[22rem] grid-cols-1 md:grid-cols-3 gap-4',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href,
  cta,
  onCtaClick,
  ...props
}: BentoCardProps) => (
  <div
    className={cn(
      'group relative col-span-1 md:col-span-3 flex flex-col justify-between overflow-hidden rounded-xl',
      'bg-[#FFFFFF] border border-[#E3E3DD] shadow-[0_1px_2px_rgba(17,17,17,0.04)]',
      'transition-[border-color,box-shadow] duration-300 hover:border-[#111111]/35 hover:shadow-[0_12px_28px_-12px_rgba(17,17,17,0.14)]',
      className
    )}
    {...props}
  >
    <div className="pointer-events-none">{background}</div>

    <div className="relative z-10 mt-auto p-5">
      <div className="pointer-events-none flex transform-gpu flex-col gap-1.5 transition-transform duration-300 motion-reduce:transition-none lg:group-hover:-translate-y-10 lg:group-focus-within:-translate-y-10 motion-reduce:lg:group-hover:translate-y-0">
        <Icon
          aria-hidden="true"
          className="h-9 w-9 origin-left transform-gpu text-[#111111] transition-transform duration-300 ease-out group-hover:scale-90 group-hover:text-[#C83E2B] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <h3 className="font-display text-xl font-bold tracking-tight text-[#111111]">
          {name}
        </h3>
        <p className="max-w-lg text-sm leading-relaxed text-[#575752]">{description}</p>
      </div>

      {/* Mobile & reduced-motion always-accessible CTA */}
      <div className="mt-3 flex w-full flex-row items-center lg:hidden">
        <a
          href={href}
          onClick={onCtaClick}
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#111111] underline underline-offset-4 hover:text-[#C83E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
        >
          <span>{cta}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </a>
      </div>
    </div>

    {/* Desktop hover/focus reveal CTA */}
    <div
      className={cn(
        'pointer-events-none absolute bottom-0 left-0 z-10 hidden w-full translate-y-8 transform-gpu flex-row items-center px-5 pb-4 opacity-0 transition-all duration-300',
        'group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100',
        'motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none lg:flex'
      )}
    >
      <a
        href={href}
        onClick={onCtaClick}
        className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#111111] underline underline-offset-4 hover:text-[#C83E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        <span>{cta}</span>
        <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
      </a>
    </div>

    <div className="pointer-events-none absolute inset-0 transform-gpu transition-colors duration-300 group-hover:bg-[#111111]/[0.02]" />
  </div>
);

export { BentoCard, BentoGrid };
