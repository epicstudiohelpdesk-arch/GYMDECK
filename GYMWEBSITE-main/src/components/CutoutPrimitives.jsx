import { useEffect, useId, useRef, useState } from 'react';

function useBoxMeasure(fallbackW = 900, fallbackH = 260) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: fallbackW, h: fallbackH });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.max(260, Math.round(rect.width));
      const nextH = Math.max(110, Math.round(rect.height));
      setSize((prev) =>
        Math.abs(prev.w - nextW) > 1 || Math.abs(prev.h - nextH) > 1 ? { w: nextW, h: nextH } : prev
      );
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  return [ref, size];
}

/**
 * Architectural top-center curved notch framing the centered section label,
 * sized dynamically to the label width so text never collides with the curve.
 */
export function NotchedFrame({ label, tone = 'dark', className = '', children }) {
  const uid = useId().replace(/:/g, '');
  const [ref, size] = useBoxMeasure(960, 320);

  const w = size.w;
  const h = size.h;
  const pad = 1;
  const x0 = pad;
  const y0 = pad;
  const x1 = w - pad;
  const y1 = h - pad;
  const r = 24;
  const cx = w / 2;
  const dipY = 24;

  // Compute safe flat width from label length, clamped cleanly within frame bounds
  const estTextHalf = Math.ceil((label.length * 6.8) / 2) + 18;
  const maxSafeHalf = Math.max(70, cx - r - 28);
  const halfInner = Math.min(maxSafeHalf, Math.max(66, estTextHalf));
  const halfOuter = Math.min(cx - r - 8, halfInner + 24);
  const halfCp = (halfOuter + halfInner) / 2;

  const notchLeft = cx - halfOuter;
  const notchRight = cx + halfOuter;
  const flatLeft = cx - halfInner;
  const flatRight = cx + halfInner;
  const cpLeft = cx - halfCp;
  const cpRight = cx + halfCp;

  const framePath = [
    `M ${x0},${y0 + r}`,
    `A ${r},${r} 0 0 1 ${x0 + r},${y0}`,
    `L ${notchLeft},${y0}`,
    `C ${cpLeft},${y0} ${cpLeft},${dipY} ${flatLeft},${dipY}`,
    `L ${flatRight},${dipY}`,
    `C ${cpRight},${dipY} ${cpRight},${y0} ${notchRight},${y0}`,
    `L ${x1 - r},${y0}`,
    `A ${r},${r} 0 0 1 ${x1},${y0 + r}`,
    `L ${x1},${y1 - r}`,
    `A ${r},${r} 0 0 1 ${x1 - r},${y1}`,
    `L ${x0 + r},${y1}`,
    `A ${r},${r} 0 0 1 ${x0},${y1 - r}`,
    'Z',
  ].join(' ');

  const outerColor = tone === 'light' ? '#F8FAFC' : '#0B0D13';

  return (
    <div ref={ref} className={`notched-frame-wrap ${tone} ${className}`}>
      <svg className="notched-frame-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <defs>
          <linearGradient id={`frameBorder-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tone === 'light' ? '#94A3B8' : '#60A5FA'} stopOpacity="0.85" />
            <stop offset="45%" stopColor={tone === 'light' ? '#CBD5E1' : '#334155'} stopOpacity="0.58" />
            <stop offset="88%" stopColor={tone === 'light' ? '#CBD5E1' : '#334155'} stopOpacity="0.18" />
            <stop offset="100%" stopColor="#334155" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <path
          d={framePath}
          stroke={`url(#frameBorder-${uid})`}
          strokeWidth="1.35"
          strokeLinejoin="round"
          fill={outerColor}
          fillOpacity={tone === 'light' ? '0.96' : '0.84'}
        />
      </svg>

      <div className="notched-frame-label" style={{ height: `${dipY}px` }}>
        <span style={{ maxWidth: `${Math.max(120, halfInner * 2 - 12)}px` }}>{label}</span>
      </div>

      <div className="notched-frame-content">{children}</div>
    </div>
  );
}

/**
 * Recessed dark tray with warm amber spotlight + top/bottom inter-card curved cutout notches.
 */
export function RecessedNotchedTray({ columns = 3, maskColor = '#0B0D13', className = '', children }) {
  const uid = useId().replace(/:/g, '');
  const [ref, size] = useBoxMeasure(540, 175);

  const w = size.w;
  const h = size.h;
  const padH = 10;
  const gap = 10;
  const cols = Math.max(2, columns);
  const cardW = (w - padH * 2 - gap * (cols - 1)) / cols;

  const p = 0.6;
  const x0 = p;
  const y0 = p;
  const x1 = w - p;
  const y1 = h - p;
  const r = 18;
  const span = 16;
  const cp = 8.5;
  const dip = 7.5;

  const notchXs = [];
  for (let i = 1; i < cols; i += 1) {
    notchXs.push(padH + cardW * i + gap * (i - 0.5));
  }

  const topNotches = notchXs
    .map(
      (gx) =>
        `L ${gx - span},${y0} C ${gx - cp},${y0} ${gx - cp * 0.7},${y0 + dip} ${gx},${y0 + dip} C ${gx + cp * 0.7},${y0 + dip} ${gx + cp},${y0} ${gx + span},${y0}`
    )
    .join(' ');

  const bottomNotches = [...notchXs]
    .reverse()
    .map(
      (gx) =>
        `L ${gx + span},${y1} C ${gx + cp},${y1} ${gx + cp * 0.7},${y1 - dip} ${gx},${y1 - dip} C ${gx - cp * 0.7},${y1 - dip} ${gx - cp},${y1} ${gx - span},${y1}`
    )
    .join(' ');

  const innerPath = [
    `M ${x0},${y0 + r}`,
    `A ${r},${r} 0 0 1 ${x0 + r},${y0}`,
    topNotches,
    `L ${x1 - r},${y0}`,
    `A ${r},${r} 0 0 1 ${x1},${y0 + r}`,
    `L ${x1},${y1 - r}`,
    `A ${r},${r} 0 0 1 ${x1 - r},${y1}`,
    bottomNotches,
    `L ${x0 + r},${y1}`,
    `A ${r},${r} 0 0 1 ${x0},${y1 - r}`,
    'Z',
  ].join(' ');

  const outerMaskPath = `M 0,0 L ${w},0 L ${w},${h} L 0,${h} Z ${innerPath}`;

  return (
    <div ref={ref} className={`recessed-tray ${className}`}>
      <svg className="recessed-tray-spotlight" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id={`spot-${uid}`} cx="50%" cy="0%" r="82%">
            <stop offset="0%" stopColor="#FA8A3A" stopOpacity="0.28" />
            <stop offset="52%" stopColor="#9A3412" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#191614" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="100" height="100" fill={`url(#spot-${uid})`} />
      </svg>

      <div className="recessed-tray-body">{children}</div>

      <svg className="recessed-tray-mask" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <path d={outerMaskPath} fill={maskColor} fillRule="evenodd" />
        <path
          d={innerPath}
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="1.15"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </div>
  );
}

/**
 * Horizontal arch cutout divider transitioning Hero -> Ecosystem showcase.
 */
export function ArchCutoutDivider({ fillBelow = '#050609', glowTint = '#FED7AA' }) {
  const uid = useId().replace(/:/g, '');
  const [ref, size] = useBoxMeasure(1280, 42);
  const w = size.w;
  const h = 42;
  const cx = w / 2;
  const baseY = 14;
  const dipY = 31;

  const notchLeft = cx - 76;
  const notchRight = cx + 76;
  const flatLeft = cx - 22;
  const flatRight = cx + 22;
  const cpLeft = cx - 48;
  const cpRight = cx + 48;

  const strokePath = `M 0,${baseY} L ${notchLeft},${baseY} C ${cpLeft},${baseY} ${cpLeft},${dipY} ${flatLeft},${dipY} L ${flatRight},${dipY} C ${cpRight},${dipY} ${cpRight},${baseY} ${notchRight},${baseY} L ${w},${baseY}`;
  const maskPath = `${strokePath} L ${w},${h} L 0,${h} Z`;

  return (
    <div ref={ref} className="arch-cutout-divider" aria-hidden="true">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`archGlow-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={glowTint} stopOpacity="0.06" />
            <stop offset="25%" stopColor={glowTint} stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="75%" stopColor={glowTint} stopOpacity="0.45" />
            <stop offset="100%" stopColor={glowTint} stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={`archLine-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.86" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <path d={strokePath} stroke={`url(#archGlow-${uid})`} strokeWidth="9" fill="none" opacity="0.45" />
        <path d={maskPath} fill={fillBelow} />
        <path d={strokePath} stroke={`url(#archLine-${uid})`} strokeWidth="2" fill="none" />
        <rect x={cx - 18} y={dipY - 3} width="14" height="6" rx="3" fill="#FFFFFF" opacity="0.52" />
        <circle cx={cx + 12} cy={dipY} r="3" fill="#FA8A3A" />
      </svg>
    </div>
  );
}

/**
 * Faded Vector Dumbbell Watermark SVG tucked inside cards.
 */
export function DumbbellWatermark({ className = '' }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className={className} viewBox="0 0 112 84" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`dbFade-${uid}`} x1="0.1" y1="0.05" x2="0.9" y2="0.95">
          <stop offset="0%" stopColor="#FA8A3A" stopOpacity="0.24" />
          <stop offset="52%" stopColor="#A1A1AA" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <g transform="rotate(-22 56 44)">
        <rect x="10" y="39" width="4.5" height="10" rx="2.2" fill={`url(#dbFade-${uid})`} />
        <rect x="15.5" y="27" width="8.5" height="34" rx="3.2" fill={`url(#dbFade-${uid})`} />
        <rect x="25.5" y="21" width="10.5" height="46" rx="3.8" fill={`url(#dbFade-${uid})`} />
        <rect x="37" y="35" width="4" height="18" rx="1.6" fill={`url(#dbFade-${uid})`} />
        <rect x="41" y="40" width="30" height="8" rx="2" fill={`url(#dbFade-${uid})`} />
        <line x1="48" y1="41.5" x2="48" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
        <line x1="56" y1="41.5" x2="56" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
        <line x1="64" y1="41.5" x2="64" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.4" />
        <rect x="71" y="35" width="4" height="18" rx="1.6" fill={`url(#dbFade-${uid})`} />
        <rect x="76" y="21" width="10.5" height="46" rx="3.8" fill={`url(#dbFade-${uid})`} />
        <rect x="88" y="27" width="8.5" height="34" rx="3.2" fill={`url(#dbFade-${uid})`} />
        <rect x="97.5" y="39" width="4.5" height="10" rx="2.2" fill={`url(#dbFade-${uid})`} />
      </g>
    </svg>
  );
}
