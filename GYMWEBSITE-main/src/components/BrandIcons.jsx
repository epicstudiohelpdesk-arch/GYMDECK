import { useId } from 'react';

export function GymDeckMark({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 42 42" fill="none" aria-hidden="true">
      <path d="M27.9 5.4a16.4 16.4 0 1 0 0 31.2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 21h14M18 14.5v13m6-13v13" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="31.5" cy="9.5" r="2.6" fill="#09bd88" />
    </svg>
  );
}

export function OfficialWhatsAppIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12.02 2a9.97 9.97 0 0 0-8.65 14.95L2.04 22l5.18-1.36A9.97 9.97 0 1 0 12.02 2Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M9.1 8.8c-.2-.45-.41-.46-.6-.47h-.51c-.18 0-.47.07-.72.34-.24.27-.94.92-.94 2.25 0 1.33.97 2.61 1.1 2.79.14.18 1.88 3 4.64 4.08 2.29.9 2.76.72 3.26.68.5-.05 1.6-.65 1.82-1.28.23-.63.23-1.17.16-1.28-.07-.11-.25-.18-.52-.32-.27-.14-1.6-.79-1.85-.88-.25-.09-.43-.14-.61.14-.18.27-.7.88-.86 1.06-.16.18-.32.2-.59.07-.27-.14-1.14-.42-2.18-1.34-.81-.72-1.35-1.61-1.51-1.88-.16-.27-.02-.42.12-.55.12-.12.27-.32.41-.48.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.48-.07-.14-.6-1.45-.83-1.99Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Official 4-color Google Play Store prism mark
 */
export function GooglePlayLogo({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.61 1.814A1.48 1.48 0 0 0 3 3.04v17.92c0 .51.242.966.61 1.226l.064.054L13.71 12.2v-.4L3.674 1.76l-.064.054Z"
        fill="#00D2FF"
      />
      <path
        d="m17.053 15.547-3.343-3.347v-.4l3.344-3.347.075.043 3.963 2.252c1.132.643 1.132 1.695 0 2.339l-3.963 2.252-.076.208Z"
        fill="#FFBA00"
      />
      <path
        d="M17.129 15.34 13.71 11.92 3.61 22.02c.373.395.987.444 1.676.052l11.843-6.732Z"
        fill="#FF3A44"
      />
      <path
        d="M17.129 8.501 5.286 1.768c-.689-.391-1.303-.342-1.676.053L13.71 11.92l3.419-3.42Z"
        fill="#00F076"
      />
    </svg>
  );
}

/**
 * Official Microsoft Store shopping bag + 4-pane Windows logo
 */
export function MicrosoftStoreLogo({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8 6.5V5a4 4 0 0 1 8 0v1.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="2.5" y="6.5" width="19" height="15" rx="3" fill="#2B2B33" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <rect x="7" y="9.5" width="4.5" height="4.5" rx="0.5" fill="#F25022" />
      <rect x="12.5" y="9.5" width="4.5" height="4.5" rx="0.5" fill="#7FBA00" />
      <rect x="7" y="15" width="4.5" height="4.5" rx="0.5" fill="#00A4EF" />
      <rect x="12.5" y="15" width="4.5" height="4.5" rx="0.5" fill="#FFB900" />
    </svg>
  );
}

/**
 * Official Apple App Store rounded badge + "A" emblem
 */
export function AppStoreLogo({ className = '' }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `appstore-grad-${uid}`;
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="12" y1="1" x2="12" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#19B5FE" />
          <stop offset="1" stopColor="#0D6EFD" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill={`url(#${gradId})`} />
      <path
        d="M12 6.2 7.3 14.6M12 6.2l4.7 8.4M6.4 13.8h7.2M15.2 13.8h2.4M10.4 16.2l-.9 1.6M13.6 16.2l.9 1.6"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StorePillBadge({ store, caption, title }) {
  return (
    <div className="official-store-badge">
      <span className="store-badge-icon">
        {store === 'play' && <GooglePlayLogo className="icon-20" />}
        {store === 'appstore' && <AppStoreLogo className="icon-20" />}
        {store === 'microsoft' && <MicrosoftStoreLogo className="icon-20" />}
      </span>
      <span className="store-badge-copy">
        <small>{caption}</small>
        <strong>{title}</strong>
      </span>
    </div>
  );
}

export function MailIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="4.5" width="19" height="15" rx="1.8" />
      <path d="m3.5 6 8.5 6.2L20.5 6" />
    </svg>
  );
}

export function SearchIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.7" />
      <path d="m16 16 4.4 4.4" />
    </svg>
  );
}

export function SparkleIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M17.5 5.5c1.2 8 4.7 11.6 12.7 12.8-8 1.2-11.5 4.8-12.7 12.7-1.3-7.9-4.9-11.5-12.8-12.7 7.9-1.2 11.5-4.8 12.8-12.8Z" />
      <path d="M34.7 25c.7 4.8 2.9 7 7.7 7.7-4.8.7-7 2.9-7.7 7.7-.7-4.8-2.9-7-7.7-7.7 4.8-.7 7-2.9 7.7-7.7Z" />
      <path d="M35.3 5.5v8.1M31.3 9.5h8.1" />
    </svg>
  );
}

export function Chevron({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 6 4.5 4.5L12.5 6" />
    </svg>
  );
}

export function FilterIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 17h16" />
      <circle cx="9" cy="7" r="2.3" fill="white" />
      <circle cx="15" cy="17" r="2.3" fill="white" />
    </svg>
  );
}

export function PinIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M14.7 7.3c0 4.1-5.7 9.1-5.7 9.1S3.3 11.4 3.3 7.3a5.7 5.7 0 1 1 11.4 0Z" />
      <circle cx="9" cy="7.2" r="1.7" />
    </svg>
  );
}

export function CheckIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path d="m5.8 10 2.7 2.7 5.7-5.5" />
    </svg>
  );
}

export function NetworkIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7.2 19.3 14 12.5a5.2 5.2 0 0 1 7.3 0l.5.5M24.8 12.7 18 19.5a5.2 5.2 0 0 1-7.3 0l-.5-.5" />
      <path d="M12.5 21.2 9.8 24a4.4 4.4 0 0 1-6.2-6.2l5.1-5.1a4.4 4.4 0 0 1 6.2 0M19.5 10.8l2.7-2.8a4.4 4.4 0 0 1 6.2 6.2l-5.1 5.1a4.4 4.4 0 0 1-6.2 0" />
    </svg>
  );
}

export function ArrowUpRightIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6 14 14 6m0 0H7.5M14 6v6.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SmartphoneIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10.5 18.2h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function DesktopIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.8" y="3.5" width="18.4" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.5 20.5h7M12 16v4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldSignalIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 4.8 6.2v5.4c0 4.8 3 8.9 7.2 10.2 4.2-1.3 7.2-5.4 7.2-10.2V6.2L12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m9.2 12.1 2 2 3.8-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MessagePulseIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 5.5h15v10.5h-9l-4 3.5V16H4.5V5.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8.5 10.8h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function CameraEyeIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function LayersHubIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m12 3.5 8.5 4.5L12 12.5 3.5 8 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5L20.5 16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
