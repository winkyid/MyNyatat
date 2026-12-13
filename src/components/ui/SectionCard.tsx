'use client';

import React from 'react';

interface SectionCardProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  tone?: 'default' | 'fake' | 'real' | 'accent';
}

const TONES: Record<NonNullable<SectionCardProps['tone']>, string> = {
  default: 'border-slate-200 bg-white',
  accent: 'border-sky-200 bg-gradient-to-br from-sky-50/70 to-white',
  fake: 'border-amber-200 bg-gradient-to-br from-amber-50/80 to-white',
  real: 'border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white',
};

export default function SectionCard({
  title,
  description,
  icon,
  action,
  children,
  className = '',
  tone = 'default',
}: SectionCardProps) {
  return (
    <section
      className={`rounded-2xl border p-4 shadow-sm shadow-slate-900/[0.03] sm:p-5 ${TONES[tone]} ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {icon && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-sm font-bold text-slate-900 sm:text-base">{title}</h2>}
              {description && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
              )}
            </div>
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
