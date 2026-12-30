import React from 'react';

export const CircuitField: React.FC = () => {
  return (
    <svg 
      className="fixed inset-0 -z-10 w-full h-full opacity-85 mix-blend-screen"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="trace-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="hsl(var(--amber)/0.2)" />
          <stop offset="100%" stopColor="hsl(var(--teal)/0.2)" />
        </linearGradient>
      </defs>
      
      {/* Example Trace Group */}
      <g className="animate-[cf-drift_40s_ease-in-out_alternate_infinite]">
        <path d="M100 100 L300 100 L300 300" stroke="url(#trace-grad)" strokeWidth="2" fill="none" />
        <path d="M500 500 L700 500 L700 800" stroke="url(#trace-grad)" strokeWidth="2" fill="none" />
      </g>

      {/* Nodes */}
      <circle cx="300" cy="100" r="4" fill="hsl(var(--amber))" className="animate-[cf-twinkle_5s_ease-in-out_infinite]" />
      <circle cx="700" cy="500" r="4" fill="hsl(var(--teal))" className="animate-[cf-twinkle_5s_ease-in-out_infinite]" />
    </svg>
  );
};
