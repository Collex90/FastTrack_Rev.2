import React from 'react';

// Component for Smooth Collapsing Animation
export const SmoothCollapse = ({ isOpen, children, className = "" }: { isOpen: boolean, children?: React.ReactNode, className?: string }) => {
    return (
        <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'} ${className}`}>
            <div className="overflow-hidden">
                {children}
            </div>
        </div>
    );
};

export const FastTrackLogo = ({ className = "w-8 h-8", iconSize = 20 }: { className?: string, iconSize?: number }) => (
  <div className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-600 via-blue-500 to-purple-600 shadow-lg shadow-blue-500/20 ${className}`}>
      {/* Abstract F / Forward motion symbol */}
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white drop-shadow-sm">
        <path d="M4 12L9 7L13 15L20 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M9 17L14 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.6"/>
      </svg>
  </div>
);
