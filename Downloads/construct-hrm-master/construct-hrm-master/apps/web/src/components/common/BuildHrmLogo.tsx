interface BuildHrmLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  className?: string;
  lightMode?: boolean;
}

export function BuildHrmLogo({
  size = 'md',
  showTagline = true,
  className = '',
}: BuildHrmLogoProps) {
  const iconSizes = {
    sm: { w: 32, h: 32, text: 'text-base', sub: 'text-[9px]' },
    md: { w: 42, h: 42, text: 'text-xl', sub: 'text-[11px]' },
    lg: { w: 52, h: 52, text: 'text-2xl', sub: 'text-xs' },
    xl: { w: 64, h: 64, text: 'text-3xl', sub: 'text-sm' },
  }[size];

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Precision Hardhat with Growth Bar Pillars SVG */}
      <div 
        className="relative shrink-0 flex items-center justify-center"
        style={{ width: `${iconSizes.w}px`, height: `${iconSizes.h}px` }}
      >
        <svg
          viewBox="0 0 100 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-sm"
        >
          {/* Helmet Dome */}
          <path
            d="M15 54C15 28 30 10 50 10C70 10 85 28 85 54H15Z"
            fill="#f97316"
          />
          {/* Helmet Brim */}
          <path
            d="M8 54C8 51 12 49 18 49H82C88 49 92 51 92 54C92 60 84 64 50 64C16 64 8 60 8 54Z"
            fill="#ea580c"
          />
          {/* Subtle Helmet Ridge */}
          <path
            d="M47 10C47 8 53 8 53 10V22H47V10Z"
            fill="#c2410c"
            opacity="0.6"
          />
          {/* Left Chart Bar */}
          <rect
            x="33"
            y="32"
            width="8"
            height="18"
            rx="2.5"
            fill="white"
          />
          {/* Center Chart Bar */}
          <rect
            x="46"
            y="23"
            width="8"
            height="27"
            rx="2.5"
            fill="white"
          />
          {/* Right Chart Bar */}
          <rect
            x="59"
            y="17"
            width="8"
            height="33"
            rx="2.5"
            fill="white"
          />
          {/* Subtle Base Ridge Accent */}
          <ellipse
            cx="50"
            cy="56"
            rx="36"
            ry="2.5"
            fill="#fb923c"
            opacity="0.8"
          />
        </svg>
      </div>

      {/* Brand Typography */}
      <div className="flex flex-col justify-center leading-none">
        <div className={`font-black tracking-tight ${iconSizes.text} leading-none flex items-center`}>
          <span className="text-slate-900">MSME Build</span>
          <span className="text-orange-500 ml-0.5">HRM</span>
        </div>
        {showTagline && (
          <div className={`font-semibold tracking-wide text-slate-400 mt-1 ${iconSizes.sub}`}>
            <span>People</span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>Projects</span>
            <span className="mx-1.5 text-slate-300">|</span>
            <span>Progress</span>
          </div>
        )}
      </div>
    </div>
  );
}
