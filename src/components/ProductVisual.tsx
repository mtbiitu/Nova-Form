import { useState } from 'react';

interface ProductVisualProps {
  src?: string;
  svgKey?: string;
  alt: string;
  accentHex?: string;
  className?: string;
  priority?: boolean;
}

function StudioVectorObject({ svgKey, accentHex = '#C8FF00' }: { svgKey?: string; accentHex?: string }) {
  const glow = accentHex || '#C8FF00';

  switch (svgKey) {
    case 'buds':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="budsBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#2A313C" />
              <stop offset="100%" stopColor="#0D1116" />
            </radialGradient>
            <linearGradient id="metalDark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#58616E" />
              <stop offset="45%" stopColor="#232830" />
              <stop offset="100%" stopColor="#101419" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#budsBg)" />
          <ellipse cx="160" cy="196" rx="82" ry="12" fill="rgba(0,0,0,0.6)" />
          <rect x="92" y="88" width="136" height="98" rx="44" fill="url(#metalDark)" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
          <path d="M92 128 H228" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <circle cx="160" cy="144" r="5" fill={glow} />
          <g transform="translate(120,62)">
            <ellipse cx="16" cy="22" rx="16" ry="20" fill="url(#metalDark)" stroke="rgba(255,255,255,0.22)" />
            <rect x="11" y="34" width="10" height="26" rx="5" fill="#2A3039" />
          </g>
          <g transform="translate(168,62)">
            <ellipse cx="16" cy="22" rx="16" ry="20" fill="url(#metalDark)" stroke="rgba(255,255,255,0.22)" />
            <rect x="11" y="34" width="10" height="26" rx="5" fill="#2A3039" />
          </g>
        </svg>
      );
    case 'smart-ring':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="ringBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#29303B" />
              <stop offset="100%" stopColor="#0C1014" />
            </radialGradient>
            <linearGradient id="ringMetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9DA6B2" />
              <stop offset="40%" stopColor="#262C34" />
              <stop offset="80%" stopColor="#626A75" />
              <stop offset="100%" stopColor="#14181E" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#ringBg)" />
          <ellipse cx="160" cy="188" rx="68" ry="12" fill="rgba(0,0,0,0.65)" />
          <g transform="rotate(-18 160 116)">
            <ellipse cx="160" cy="116" rx="62" ry="62" fill="none" stroke="url(#ringMetal)" strokeWidth="22" />
            <ellipse cx="160" cy="116" rx="62" ry="62" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <ellipse cx="160" cy="116" rx="50" ry="50" fill="none" stroke={glow} strokeOpacity="0.45" strokeWidth="1.5" />
          </g>
        </svg>
      );
    case 'charging-dock':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="dockBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#252C36" />
              <stop offset="100%" stopColor="#0B0E12" />
            </radialGradient>
            <linearGradient id="dockSlab" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#464E59" />
              <stop offset="100%" stopColor="#14181E" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#dockBg)" />
          <ellipse cx="160" cy="195" rx="95" ry="13" fill="rgba(0,0,0,0.7)" />
          <rect x="64" y="148" width="192" height="36" rx="10" fill="url(#dockSlab)" stroke="rgba(255,255,255,0.18)" />
          <rect x="104" y="64" width="68" height="92" rx="12" transform="rotate(-10 138 110)" fill="url(#dockSlab)" stroke="rgba(255,255,255,0.22)" />
          <circle cx="138" cy="110" r="20" fill="none" stroke={glow} strokeWidth="2.5" />
          <circle cx="218" cy="166" r="14" fill="#0F1318" stroke="rgba(255,255,255,0.2)" />
          <circle cx="218" cy="166" r="4" fill={glow} />
        </svg>
      );
    case 'power-hub':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="hubBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#28303B" />
              <stop offset="100%" stopColor="#0C1015" />
            </radialGradient>
            <linearGradient id="hubBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4B535E" />
              <stop offset="55%" stopColor="#1C2128" />
              <stop offset="100%" stopColor="#101318" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#hubBg)" />
          <ellipse cx="160" cy="192" rx="84" ry="12" fill="rgba(0,0,0,0.7)" />
          <rect x="92" y="54" width="136" height="128" rx="20" fill="url(#hubBody)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <rect x="112" y="74" width="96" height="44" rx="8" fill="#090C0F" stroke="rgba(255,255,255,0.12)" />
          <text x="160" y="102" textAnchor="middle" fill={glow} fontSize="18" fontFamily="monospace" fontWeight="700">140W GaN</text>
          <rect x="114" y="138" width="22" height="10" rx="5" fill="#07090B" stroke="rgba(255,255,255,0.3)" />
          <rect x="149" y="138" width="22" height="10" rx="5" fill="#07090B" stroke="rgba(255,255,255,0.3)" />
          <rect x="184" y="138" width="22" height="10" rx="5" fill="#07090B" stroke="rgba(255,255,255,0.3)" />
        </svg>
      );
    case 'travel-case':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="caseBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#262D36" />
              <stop offset="100%" stopColor="#0B0E13" />
            </radialGradient>
            <linearGradient id="caseShell" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B424D" />
              <stop offset="100%" stopColor="#14181F" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#caseBg)" />
          <ellipse cx="160" cy="192" rx="96" ry="12" fill="rgba(0,0,0,0.7)" />
          <rect x="64" y="72" width="192" height="108" rx="28" fill="url(#caseShell)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <path d="M64 124 H256" stroke="#090C10" strokeWidth="6" />
          <path d="M64 124 H256" stroke={glow} strokeWidth="1.2" strokeOpacity="0.6" />
          <rect x="144" y="116" width="32" height="16" rx="4" fill="#232932" stroke="rgba(255,255,255,0.25)" />
        </svg>
      );
    case 'studio-stand':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="standBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#272E38" />
              <stop offset="100%" stopColor="#0B0E12" />
            </radialGradient>
            <linearGradient id="standMetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C8592" />
              <stop offset="50%" stopColor="#2A3039" />
              <stop offset="100%" stopColor="#12161C" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#standBg)" />
          <ellipse cx="160" cy="196" rx="78" ry="12" fill="rgba(0,0,0,0.7)" />
          <ellipse cx="160" cy="184" rx="64" ry="12" fill="url(#standMetal)" stroke="rgba(255,255,255,0.2)" />
          <path d="M152 182 L156 64 L168 64 L164 182 Z" fill="url(#standMetal)" />
          <path d="M116 58 Q160 38 204 58 L198 72 Q160 56 122 72 Z" fill="url(#standMetal)" stroke="rgba(255,255,255,0.22)" />
          <circle cx="160" cy="184" r="3" fill={glow} />
        </svg>
      );
    case 'sound-mini':
    default:
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="miniBg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#2A323D" />
              <stop offset="100%" stopColor="#0B0E12" />
            </radialGradient>
            <linearGradient id="miniCyl" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1B2027" />
              <stop offset="35%" stopColor="#4F5866" />
              <stop offset="70%" stopColor="#232831" />
              <stop offset="100%" stopColor="#101419" />
            </linearGradient>
          </defs>
          <rect width="320" height="240" fill="url(#miniBg)" />
          <ellipse cx="160" cy="192" rx="70" ry="12" fill="rgba(0,0,0,0.7)" />
          <rect x="104" y="64" width="112" height="120" rx="18" fill="url(#miniCyl)" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
          <ellipse cx="160" cy="64" rx="56" ry="14" fill="#2A303A" stroke={glow} strokeWidth="2" />
          <circle cx="160" cy="126" r="24" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
          <circle cx="160" cy="126" r="8" fill={glow} />
        </svg>
      );
  }
}

export function ProductVisual({
  src,
  svgKey,
  alt,
  accentHex,
  className = '',
  priority = false,
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div className={`relative overflow-hidden bg-[#101419] ${className}`}>
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full transition-transform duration-500 group-hover:scale-105">
          <StudioVectorObject svgKey={svgKey} accentHex={accentHex} />
        </div>
      )}
    </div>
  );
}
