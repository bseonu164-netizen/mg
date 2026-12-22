import { IconShapeId } from '../game/types';

export function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 680 120"
      className="w-[min(90vw,560px)] h-auto drop-shadow-[0_6px_0_rgba(0,0,0,0.65)]"
      role="img"
      aria-label="Geometry Dash"
    >
      <defs>
        <linearGradient id="gdTitleFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9ff66" />
          <stop offset="48%" stopColor="#7dff00" />
          <stop offset="100%" stopColor="#26c400" />
        </linearGradient>
        <linearGradient id="gdSubFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#bae6fd" />
        </linearGradient>
      </defs>

      {/* Outer dark bevel stroke behind geometric display title */}
      <text
        x="340"
        y="62"
        textAnchor="middle"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="66"
        letterSpacing="3"
        fill="url(#gdTitleFill)"
        stroke="#04101d"
        strokeWidth="12"
        paintOrder="stroke fill"
      >
        GEOMETRY
      </text>

      {/* Accent geometric diamond notches flanking DASH */}
      <polygon points="188,92 200,82 212,92 200,102" fill="#ffe600" stroke="#04101d" strokeWidth="3.5" />
      <polygon points="468,92 480,82 492,92 480,102" fill="#ffe600" stroke="#04101d" strokeWidth="3.5" />

      <text
        x="340"
        y="108"
        textAnchor="middle"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="48"
        letterSpacing="12"
        fill="url(#gdSubFill)"
        stroke="#04101d"
        strokeWidth="10"
        paintOrder="stroke fill"
      >
        DASH
      </text>
    </svg>
  );
}

export function CubePreviewSvg({
  iconId,
  primary,
  secondary,
  size = 44,
}: {
  iconId: IconShapeId;
  primary: string;
  secondary: string;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" fill={primary} stroke="#050811" strokeWidth="5" />
      {iconId === 'classic' && (
        <>
          <rect x="15" y="18" width="12" height="12" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="37" y="18" width="12" height="12" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="15" y="39" width="34" height="9" fill={secondary} stroke="#050811" strokeWidth="3" />
        </>
      )}
      {iconId === 'cross' && (
        <>
          <rect x="24" y="10" width="16" height="44" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="10" y="24" width="44" height="16" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="26" y="26" width="12" height="12" fill="#050811" />
        </>
      )}
      {iconId === 'core' && (
        <>
          <rect x="14" y="14" width="36" height="36" fill="none" stroke={secondary} strokeWidth="4" />
          <rect x="21" y="21" width="22" height="22" fill={secondary} stroke="#050811" strokeWidth="3" />
        </>
      )}
      {iconId === 'arrow' && (
        <polygon
          points="16,16 50,32 16,48 26,32"
          fill={secondary}
          stroke="#050811"
          strokeWidth="3"
        />
      )}
      {iconId === 'diamond' && (
        <polygon
          points="32,12 52,32 32,52 12,32"
          fill={secondary}
          stroke="#050811"
          strokeWidth="3"
        />
      )}
      {iconId === 'circuit' && (
        <>
          <rect x="14" y="14" width="13" height="13" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="37" y="14" width="13" height="13" fill={secondary} stroke="#050811" strokeWidth="3" />
          <rect x="14" y="38" width="36" height="11" fill={secondary} stroke="#050811" strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

export function PlayIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <polygon points="6,3 20,12 6,21" stroke="#050811" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function CoinBadge({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="9.5"
        fill={filled ? '#fbbf24' : 'rgba(0,0,0,0.45)'}
        stroke={filled ? '#fef08a' : 'rgba(255,255,255,0.45)'}
        strokeWidth="2.2"
      />
      <polygon
        points="12,6.5 13.8,10.2 17.5,12 13.8,13.8 12,17.5 10.2,13.8 6.5,12 10.2,10.2"
        fill={filled ? '#92400e' : 'rgba(255,255,255,0.22)'}
      />
    </svg>
  );
}
