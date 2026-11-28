import React from 'react';

export function LogoMark({ className = 'w-9 h-9' }) {
  return (
    <img
      src="/settlesmart.png"
      alt="Settle Smart"
      className={`${className} object-contain rounded-lg shrink-0`}
    />
  );
}

export default function Logo({ showSubtext = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark className="w-9 h-9" />
      <div>
        <span className="font-display font-bold text-lg text-slate-900 block leading-none">
          Settle Smart
        </span>
        {showSubtext && (
          <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
            Relocation & Rentals
          </span>
        )}
      </div>
    </div>
  );
}
