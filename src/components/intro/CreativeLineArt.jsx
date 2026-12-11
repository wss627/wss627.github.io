import React from 'react';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Custom fine-line SVG artwork (1.6px stroke, white + selective electric blue #398BFF).
 * Zero emoji, zero third-party icon libraries.
 */
const ARTWORKS = [
  // --- 40–55%: Photography ---
  {
    id: 'vintage-camera',
    label: 'Photography · Vintage Camera',
    section: '#work',
    discipline: 'Photography',
    start: 0.40,
    end: 0.50,
    x: -26,
    y: -18,
    mobileX: -31,
    mobileY: -22,
    rot: -7,
    size: 86,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 80 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="8" y="18" width="64" height="38" rx="4" />
        <path d="M22 18L26 11H44L48 18" />
        <rect x="54" y="13" width="10" height="5" rx="1.5" stroke="#398BFF" />
        <circle cx="40" cy="37" r="13" />
        <circle cx="40" cy="37" r="7.5" stroke="#8FC5FF" />
        <circle cx="40" cy="37" r="2.2" fill="#398BFF" stroke="none" />
        <line x1="14" y1="26" x2="21" y2="26" stroke="#8FC5FF" />
        <rect x="57" y="23" width="8" height="6" rx="1" />
      </svg>
    ),
  },
  {
    id: 'camera-lens',
    label: 'Photography · Prime Lens',
    section: '#work',
    discipline: 'Photography',
    start: 0.43,
    end: 0.53,
    x: -36,
    y: 4,
    mobileX: -34,
    mobileY: 6,
    rot: 12,
    spinFactor: 28,
    size: 72,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 68 68" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="34" cy="34" r="27" />
        <circle cx="34" cy="34" r="20" strokeDasharray="3 4" stroke="#8FC5FF" />
        <circle cx="34" cy="34" r="13" />
        <circle cx="34" cy="34" r="5.5" stroke="#398BFF" />
        <path d="M34 21L41 29M47 34L39 41M34 47L27 39M21 34L29 27" stroke="#8FC5FF" strokeOpacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'film-strip',
    label: 'Photography · 35mm Film Strip',
    section: '#work',
    discipline: 'Photography',
    start: 0.46,
    end: 0.55,
    x: -17,
    y: -31,
    mobileX: -14,
    mobileY: -34,
    rot: -14,
    size: 82,
    mobileShow: false,
    render: () => (
      <svg viewBox="0 0 88 52" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="8" width="76" height="36" rx="2.5" />
        <line x1="6" y1="15" x2="82" y2="15" />
        <line x1="6" y1="37" x2="82" y2="37" />
        <rect x="16" y="19" width="16" height="14" rx="1" stroke="#8FC5FF" />
        <rect x="36" y="19" width="16" height="14" rx="1" stroke="#398BFF" />
        <rect x="56" y="19" width="16" height="14" rx="1" stroke="#8FC5FF" />
        <path d="M12 11.5H15M22 11.5H25M32 11.5H35M42 11.5H45M52 11.5H55M62 11.5H65M72 11.5H75" />
        <path d="M12 40.5H15M22 40.5H25M32 40.5H35M42 40.5H45M52 40.5H55M62 40.5H65M72 40.5H75" />
      </svg>
    ),
  },
  {
    id: 'polaroid',
    label: 'Photography · Polaroid Print',
    section: '#work',
    discipline: 'Photography',
    start: 0.48,
    end: 0.56,
    x: -24,
    y: 22,
    mobileX: -26,
    mobileY: 25,
    rot: 9,
    spinFactor: -12,
    size: 74,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 64 74" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="7" y="6" width="50" height="62" rx="2.5" />
        <rect x="13" y="12" width="38" height="38" rx="1" />
        <path d="M13 42L24 31L33 39L40 33L51 44" stroke="#8FC5FF" />
        <circle cx="41" cy="22" r="3.5" stroke="#398BFF" />
        <line x1="20" y1="59" x2="44" y2="59" strokeOpacity="0.55" />
      </svg>
    ),
  },

  // --- 55–70%: Video Production ---
  {
    id: 'camcorder',
    label: 'Video Production · Camcorder',
    section: '#creator',
    discipline: 'Video Production',
    start: 0.55,
    end: 0.64,
    x: 26,
    y: -17,
    mobileX: 30,
    mobileY: -22,
    rot: 6,
    size: 90,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 92 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="12" y="20" width="48" height="30" rx="4" />
        <path d="M60 28L79 20V50L60 42" />
        <path d="M22 20V13H46V20" />
        <circle cx="24" cy="29" r="3" fill="#FF4D5E" stroke="none" className="intro-rec-dot" />
        <text x="31" y="32" fill="#AAB4C8" fontSize="7.5" fontFamily="DM Mono, monospace" stroke="none" letterSpacing="1">REC</text>
        <line x1="20" y1="40" x2="50" y2="40" stroke="#8FC5FF" />
        <line x1="20" y1="44" x2="36" y2="44" stroke="#398BFF" />
      </svg>
    ),
  },
  {
    id: 'video-camera',
    label: 'Video Production · Cinema Rig',
    section: '#creator',
    discipline: 'Video Production',
    start: 0.58,
    end: 0.67,
    x: 37,
    y: 5,
    mobileX: 34,
    mobileY: 5,
    rot: -5,
    size: 82,
    mobileShow: false,
    render: () => (
      <svg viewBox="0 0 84 68" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="28" cy="18" r="10" />
        <circle cx="50" cy="18" r="10" />
        <circle cx="28" cy="18" r="3" stroke="#8FC5FF" />
        <circle cx="50" cy="18" r="3" stroke="#398BFF" />
        <rect x="16" y="29" width="46" height="27" rx="3.5" />
        <path d="M62 36L76 31V53L62 48" />
        <rect x="24" y="37" width="18" height="11" rx="1.5" stroke="#8FC5FF" />
      </svg>
    ),
  },
  {
    id: 'clapperboard',
    label: 'Video Production · Clapperboard',
    section: '#creator',
    discipline: 'Video Production',
    start: 0.61,
    end: 0.69,
    x: 18,
    y: -31,
    mobileX: 16,
    mobileY: -33,
    rot: 10,
    size: 76,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 76 68" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="10" y="25" width="56" height="35" rx="3" />
        <path d="M10 25L63 13L66 22L13 34" />
        <path d="M22 22L28 30M36 19L42 27M50 16L56 24" stroke="#398BFF" />
        <line x1="18" y1="40" x2="58" y2="40" stroke="#8FC5FF" strokeOpacity="0.7" />
        <line x1="18" y1="49" x2="42" y2="49" strokeOpacity="0.6" />
      </svg>
    ),
  },
  {
    id: 'play-symbol',
    label: 'Video Production · Reels & YouTube',
    section: '#creator',
    discipline: 'Video Production',
    start: 0.64,
    end: 0.72,
    x: 24,
    y: 22,
    mobileX: 25,
    mobileY: 24,
    rot: 0,
    scalePop: true,
    size: 64,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="32" cy="32" r="24" />
        <circle cx="32" cy="32" r="18" stroke="#398BFF" strokeDasharray="4 4" />
        <polygon points="27,22 44,32 27,42" stroke="#FFFFFF" fill="rgba(57,139,255,0.16)" />
      </svg>
    ),
  },

  // --- 70–80%: Graphic Design & Travel ---
  {
    id: 'pen-tool',
    label: 'Graphic Design · Bezier Pen Tool',
    section: '#work',
    discipline: 'Graphic Design',
    start: 0.70,
    end: 0.76,
    x: -10,
    y: -17,
    mobileX: -12,
    mobileY: -12,
    rot: -18,
    strokeDraw: true,
    size: 74,
    mobileShow: true,
    render: (drawProgress) => {
      const dashOffset = Math.round((1 - drawProgress) * 180);
      return (
        <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M36 10L52 44L36 54L20 44L36 10Z"
            strokeDasharray="180"
            strokeDashoffset={dashOffset}
          />
          <line x1="36" y1="10" x2="36" y2="34" stroke="#398BFF" strokeDasharray="60" strokeDashoffset={Math.round((1 - drawProgress) * 60)} />
          <circle cx="36" cy="36" r="3.5" stroke="#8FC5FF" />
          <rect x="26" y="54" width="20" height="8" rx="1.5" />
          <path d="M12 18C22 10 50 10 60 18" stroke="#398BFF" strokeDasharray="3 3" strokeOpacity="0.8" />
          <circle cx="12" cy="18" r="2.2" fill="#8FC5FF" stroke="none" />
          <circle cx="60" cy="18" r="2.2" fill="#8FC5FF" stroke="none" />
        </svg>
      );
    },
  },
  {
    id: 'computer-mouse',
    label: 'Graphic Design · Studio Mouse',
    section: '#work',
    discipline: 'Graphic Design',
    start: 0.71,
    end: 0.77,
    x: -38,
    y: -18,
    mobileX: -32,
    mobileY: -8,
    rot: 11,
    size: 58,
    mobileShow: false,
    render: () => (
      <svg viewBox="0 0 56 76" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="11" y="10" width="34" height="56" rx="17" />
        <line x1="28" y1="10" x2="28" y2="32" />
        <line x1="11" y1="32" x2="45" y2="32" strokeOpacity="0.5" />
        <rect x="25.5" y="18" width="5" height="9" rx="2.5" stroke="#398BFF" />
      </svg>
    ),
  },
  {
    id: 'laptop',
    label: 'Digital & Brand Systems · Laptop',
    section: '#work',
    discipline: 'Graphic Design',
    start: 0.72,
    end: 0.78,
    x: -11,
    y: 28,
    mobileX: -12,
    mobileY: 32,
    rot: -4,
    size: 86,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 90 60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="15" y="10" width="60" height="36" rx="3" />
        <path d="M7 46H83L79 52H11L7 46Z" />
        <rect x="23" y="17" width="18" height="22" rx="1.5" stroke="#8FC5FF" />
        <line x1="47" y1="20" x2="67" y2="20" stroke="#398BFF" />
        <line x1="47" y1="27" x2="63" y2="27" strokeOpacity="0.7" />
        <line x1="47" y1="34" x2="58" y2="34" strokeOpacity="0.5" />
      </svg>
    ),
  },
  {
    id: 'airplane',
    label: 'Travel Content · Global Stories',
    section: '#about',
    discipline: 'Travel Content',
    start: 0.73,
    end: 0.79,
    x: 11,
    y: -15,
    mobileX: 12,
    mobileY: -11,
    rot: 0,
    curvedFlight: true,
    size: 94,
    mobileShow: true,
    render: (flightProgress) => (
      <svg viewBox="0 0 104 76" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {/* Curved electric-blue trajectory */}
        <path
          d="M10 62C28 54 48 36 74 18"
          stroke="#398BFF"
          strokeDasharray="4 4"
          strokeOpacity={0.35 + flightProgress * 0.65}
        />
        <g transform={`translate(${(flightProgress - 1) * 26}, ${(1 - flightProgress) * 18}) rotate(-28 74 18)`}>
          <path d="M64 18L88 18L82 14L72 14L67 6L63 6L66 15L58 15L55 12H52L54 18L52 24H55L58 21L66 21L63 30L67 30L72 22L82 22L88 18Z" />
        </g>
      </svg>
    ),
  },
  {
    id: 'passport',
    label: 'Travel Content · Passport',
    section: '#about',
    discipline: 'Travel Content',
    start: 0.74,
    end: 0.80,
    x: 38,
    y: -17,
    mobileX: 32,
    mobileY: -8,
    rot: 12,
    size: 66,
    mobileShow: false,
    render: () => (
      <svg viewBox="0 0 60 76" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="10" y="8" width="40" height="58" rx="3.5" />
        <line x1="16" y1="8" x2="16" y2="66" strokeOpacity="0.45" />
        <circle cx="33" cy="34" r="11" stroke="#8FC5FF" />
        <ellipse cx="33" cy="34" rx="5" ry="11" stroke="#398BFF" />
        <line x1="22" y1="34" x2="44" y2="34" stroke="#8FC5FF" />
        <line x1="25" y1="53" x2="41" y2="53" />
      </svg>
    ),
  },
  {
    id: 'boarding-pass',
    label: 'Travel Content · Boarding Pass',
    section: '#about',
    discipline: 'Travel Content',
    start: 0.75,
    end: 0.80,
    x: 11,
    y: 28,
    mobileX: 12,
    mobileY: 32,
    rot: 7,
    size: 86,
    mobileShow: true,
    render: () => (
      <svg viewBox="0 0 92 52" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 10H64C64 13.5 67 16 70 16C73 16 76 13.5 76 10H84V42H76C76 38.5 73 36 70 36C67 36 64 38.5 64 42H8V10Z" />
        <line x1="70" y1="18" x2="70" y2="34" strokeDasharray="2.5 3" stroke="#398BFF" />
        <text x="16" y="24" fill="#8FC5FF" fontSize="8" fontFamily="DM Mono, monospace" stroke="none">TPE → DUB</text>
        <line x1="16" y1="32" x2="54" y2="32" strokeOpacity="0.65" />
        <line x1="16" y1="36" x2="40" y2="36" stroke="#398BFF" strokeOpacity="0.8" />
      </svg>
    ),
  },
];

export default function CreativeLineArt({ progress, isMobile, onSelectItem }) {
  // Visible from 39% through 86% (dissolves into the gathering paper sheet)
  if (progress < 0.39 || progress > 0.87) {
    return null;
  }

  // Phase 6 Stage 1 (80-85%): Gather all illustrations back to center into the paper
  const gatherT = smoothstep(0.80, 0.855, progress);
  const fadeOut = 1 - smoothstep(0.835, 0.868, progress);

  return (
    <div
      className="intro-art-layer"
      aria-label="Interactive creative discipline illustrations"
      style={{ pointerEvents: gatherT > 0.35 ? 'none' : 'auto' }}
    >
      {ARTWORKS.map((item) => {
        if (isMobile && !item.mobileShow) return null;

        const emergeT = smoothstep(item.start, item.end, progress);
        if (emergeT <= 0.005) return null;

        const targetX = isMobile ? item.mobileX : item.x;
        const targetY = isMobile ? item.mobileY : item.y;

        // Emerge radially from inside the box (0, 6vh) -> orbit -> gather back to center (0, 0)
        const activeX = targetX * emergeT * (1 - gatherT);
        const activeY = (6 * (1 - emergeT) + targetY * emergeT) * (1 - gatherT);

        const baseScale = item.scalePop
          ? 0.45 + emergeT * 0.62 - Math.max(0, emergeT - 0.8) * 0.35
          : 0.4 + emergeT * 0.6;
        const finalScale = baseScale * (1 - gatherT * 0.55);

        const spinDelta = item.spinFactor ? item.spinFactor * emergeT : 0;
        const rotation = item.rot * emergeT * (1 - gatherT * 0.6) + spinDelta;

        const opacity = clamp(emergeT * 1.15, 0, 1) * fadeOut;

        return (
          <button
            key={item.id}
            type="button"
            className="intro-art-item"
            style={{
              width: `${isMobile ? Math.round(item.size * 0.82) : item.size}px`,
              opacity,
              transform: `translate3d(calc(-50% + ${activeX}vw), calc(-50% + ${activeY}vh), 0) scale(${finalScale.toFixed(3)}) rotate(${rotation.toFixed(1)}deg)`,
            }}
            onClick={() => onSelectItem?.(item)}
            aria-label={`${item.label} — click to jump to ${item.discipline}`}
          >
            <span className="intro-art-svg">
              {item.render(emergeT)}
            </span>
            <span className="intro-art-tooltip" role="tooltip">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
