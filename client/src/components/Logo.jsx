import React from 'react';

export function LogoMark({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Royal Blue Location Pin */}
      <path
        d="M20 2C11.716 2 5 8.716 5 17C5 27.6 17.6 37.2 19.1 38.3C19.63 38.7 20.37 38.7 20.9 38.3C22.4 37.2 35 27.6 35 17C35 8.716 28.284 2 20 2Z"
        fill="#2563EB"
      />
      {/* White Isometric House Roofline */}
      <path
        d="M12.5 17.8L20 11.2L27.5 17.8"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* House Base Walls */}
      <path
        d="M14.5 17.2V23.5C14.5 24.05 14.95 24.5 15.5 24.5H24.5C25.05 24.5 25.5 24.05 25.5 23.5V17.2"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Emerald Checkmark / Compass Accent */}
      <circle cx="29.5" cy="10.5" r="5.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5" />
      <path
        d="M27.3 10.6L28.8 12.1L31.9 9"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ showSubtext = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark className="w-9 h-9 shrink-0" />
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
