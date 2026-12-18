import anatomySpecimen from '../assets/anatomy-specimen.png';
import athleteCutout from '../assets/athlete-cutout.png';
import runnerCutout from '../assets/runner-cutout.png';
import sellerSupplements from '../assets/seller-supplements.png';
import storeIsometric from '../assets/store-isometric.png';
import squatDemo from '../assets/squat-demo.png';

export const ASSETS = {
  anatomySpecimen,
  athleteCutout,
  runnerCutout,
  sellerSupplements,
  storeIsometric,
  squatDemo,
};

/**
 * OFFICIAL SCREENSHOT DROP SLOTS
 * When you capture official screenshots of the live apps, place them in:
 *   src/assets/screens/
 * import them at the top of this file, and assign `image: yourImportedScreenshot`.
 * When `image` is null, the mockup displays a clean structured preview UI instead.
 */
export const DESKTOP_MOCKUP_TABS = [
  {
    id: 'pos',
    label: 'POS & Renewals',
    route: 'desktop://billing/ledger',
    image: null, // Drop official Owner Desktop POS screenshot here later
    badge: 'TAURI v2 · SQLCIPHER',
    title: 'Front-Desk Billing & Instant Invoices',
    metrics: [
      { label: 'Monthly Collections', value: 'Live Sync' },
      { label: 'Receipt Export', value: 'PDF + WhatsApp' },
      { label: 'Local Vault', value: 'Offline-First' },
    ],
    rows: [
      { title: 'Plan Renewal Dispatch', meta: 'Auto-queues Brevo email + OpenWA confirmation', tag: 'SYNCED' },
      { title: 'Turnstile & QR Check-In Desk', meta: 'Validates active pass & expiry locally in <5ms', tag: 'ACTIVE' },
      { title: 'Encrypted Backup Snapshot', meta: 'Incremental cloud replication to Cloudflare R2', tag: 'VAULTED' },
    ],
  },
  {
    id: 'attendance',
    label: 'Members & Attendance',
    route: 'desktop://members/directory',
    image: null, // Drop official Owner Desktop Directory screenshot here later
    badge: 'OFFLINE-READY DIRECTORY',
    title: 'Full Member Registry & Broadcast Queue',
    metrics: [
      { label: 'Check-In Validation', value: 'Offline Local' },
      { label: 'Dues Reminders', value: 'Scheduled Queue' },
      { label: 'Auto-Updater', value: 'Signed MSIX / MSI' },
    ],
    rows: [
      { title: 'Expiring Plans This Week', meta: 'Triggers quiet-hours compliant WhatsApp nudges', tag: 'QUEUED' },
      { title: 'Personal Training Assignments', meta: 'Pushes plan schedules straight to Member App', tag: 'LIVE' },
      { title: 'CCTV Floor Feed Monitor', meta: 'Bridged securely via CCTV Edge WebRTC gateway', tag: 'EDGE' },
    ],
  },
  {
    id: 'central',
    label: 'Central Web Admin',
    route: 'https://central.gymdeck.in',
    image: null, // Drop official Central Web screenshot here later
    badge: 'REACT 19 · RBAC PORTAL',
    title: 'Multi-Gym Governance & Campaign Studio',
    metrics: [
      { label: 'Access Control', value: 'Scoped RBAC + MFA' },
      { label: 'Shop Moderation', value: 'Realtime WSS' },
      { label: 'Release Security', value: 'Ed25519 Manifest' },
    ],
    rows: [
      { title: 'Marketplace Storefront Control', meta: 'Approves verified gym sellers & shipping rules', tag: 'ACTIVE' },
      { title: 'Advertisement & Distribution Studio', meta: 'Schedules remote manifests for client versions', tag: 'SIGNED' },
      { title: 'Email Line & Logistics Oversight', meta: 'Audits Brevo/Postal quotas and Shiprocket state', tag: 'AUDITED' },
    ],
  },
];

export const MOBILE_MOCKUP_APPS = [
  {
    id: 'member',
    platform: 'Google Play · iOS',
    packageId: 'com.gymdeck.member',
    title: 'GymDeck Member App',
    accent: '#FAEE22',
    ink: '#121212',
    image: null, // Drop official Member Mobile Home screenshot here later
    previewArt: athleteCutout,
    kicker: 'PROGRESS · TODAY',
    cardTitle: 'Lower Body · 30 mins',
    cardSub: '1,000+ offline drills, AI meal camera & body progress',
    pills: ['Daily Workouts', 'Muscle Atlas', 'Gym Shop'],
  },
  {
    id: 'owner',
    platform: 'Google Play · iOS',
    packageId: 'com.gymdeck.owner',
    title: 'GymDeck Owner Mobile',
    accent: '#09BD88',
    ink: '#05110E',
    image: null, // Drop official Owner Mobile screenshot here later
    previewArt: storeIsometric,
    kicker: 'OWNER FLOOR OPS',
    cardTitle: 'Check-Ins & Seller Store',
    cardSub: 'Approve memberships, voice search & ship gym supplements',
    pills: ['QR Check-In', 'OP-SQLite', 'Seller Studio'],
  },
];

export const ECOSYSTEM_NODES = [
  {
    id: 'member-mobile',
    index: '01',
    name: 'GymDeck Member Mobile',
    target: 'Google Play & iOS',
    stack: 'Expo · React Native · Offline MMKV',
    summary: 'Structured workout tracking, 1,000+ exercises, AI food scanner, transformation logs & gym shop.',
    accent: 'yellow',
  },
  {
    id: 'owner-desktop',
    index: '02',
    name: 'GymDeck Owner Desktop',
    target: 'Microsoft Store & macOS',
    stack: 'Tauri v2 · Rust · SQLCipher',
    summary: 'High-speed reception POS, fee billing ledger, PDF invoices & encrypted local-first cloud sync.',
    accent: 'dark',
  },
  {
    id: 'owner-mobile',
    index: '03',
    name: 'GymDeck Owner Mobile',
    target: 'Google Play & iOS',
    stack: 'Expo · OP-SQLite · Voice Search',
    summary: 'Floor check-ins, instant membership renewals, PT tracking & verified supplement seller studio.',
    accent: 'emerald',
  },
  {
    id: 'central-web',
    index: '04',
    name: 'Central Web Dashboard',
    target: 'Web Browser',
    stack: 'React 19 · Vite · RBAC',
    summary: 'Super-admin operations, multi-gym registry, shop moderation & signed distribution manifests.',
    accent: 'light',
  },
  {
    id: 'commerce-logistics',
    index: '05',
    name: 'Marketplace & Courier',
    target: 'Member ↔ Owner ↔ Central',
    stack: 'YouPI-PG · Shiprocket · R2 Media',
    summary: 'Pickup-ready gym stock or national courier delivery with live WebSocket order notifications.',
    accent: 'light',
  },
  {
    id: 'messaging-lines',
    index: '06',
    name: 'WhatsApp & Email Lines',
    target: '24/7 Cloud Workers',
    stack: 'OpenWA · Brevo / Resend · Expo Push',
    summary: 'Automated receipts, expiry reminders & OTPs firing continuously even when desk PCs are offline.',
    accent: 'violet',
  },
  {
    id: 'cctv-edge',
    index: '07',
    name: 'CCTV Edge Gateway',
    target: 'On-Premise Facility Daemon',
    stack: 'Node.js · WebRTC Signaling · WS',
    summary: 'Bridges gym floor RTSP streams securely to authorized owner devices over NAT/TURN.',
    accent: 'light',
  },
  {
    id: 'cloud-gateway',
    index: '08',
    name: 'Cloud Gateway & R2 Vault',
    target: 'ARM64 / x86 Docker Stack',
    stack: 'Express · PostgreSQL 16 · Nginx · R2',
    summary: '22 domain services, zero-egress media storage & WebSocket hubs keeping all 7 apps synced.',
    accent: 'dark',
  },
];

export const TOPOLOGY_SCENARIOS = [
  {
    id: 'checkin',
    label: 'Member Scans QR Pass',
    route: '/v1/member/check-in',
    latency: '< 85 ms',
    steps: [
      {
        stage: '01 · MEMBER MOBILE',
        node: 'Dynamic Entry Pass',
        action: 'Displays signed QR token offline or over cellular data.',
      },
      {
        stage: '02 · CLOUD GATEWAY',
        node: 'Express + PostgreSQL 16',
        action: 'Validates membership dates and logs timestamped attendance.',
      },
      {
        stage: '03 · OWNER SURFACES',
        node: 'Desktop POS & Owner Mobile',
        action: 'Updates live floor check-in feed and member streak immediately.',
      },
    ],
  },
  {
    id: 'payment',
    label: 'Owner Logs Fee Renewal',
    route: '/v1/owner/payments',
    latency: '< 140 ms',
    steps: [
      {
        stage: '01 · OWNER DESKTOP',
        node: 'Tauri SQLCipher Vault',
        action: 'Records renewal locally even on spotty gym Wi-Fi and syncs upstream.',
      },
      {
        stage: '02 · CLOUD WORKERS',
        node: 'OpenWA + Brevo Email Line',
        action: 'Dispatches PDF fee receipt and renewal confirmation autonomously.',
      },
      {
        stage: '03 · MEMBER MOBILE',
        node: 'Live Membership Card',
        action: 'Refreshes active status and expiry badge automatically.',
      },
    ],
  },
  {
    id: 'order',
    label: 'Shop Order Placed',
    route: '/v1/member/shop/orders',
    latency: '< 120 ms',
    steps: [
      {
        stage: '01 · MEMBER SHOP',
        node: 'YouPI-PG Checkout',
        action: 'Reserves supplement stock from gym seller or marketplace catalog.',
      },
      {
        stage: '02 · REALTIME HUB',
        node: 'WSS (/v1/marketplace/events)',
        action: 'Pushes instant pickup or dispatch alert to Owner Mobile & Central Web.',
      },
      {
        stage: '03 · LOGISTICS WORKER',
        node: 'Shiprocket Reconciliation',
        action: 'Tracks courier handoff and updates delivery status in the member app.',
      },
    ],
  },
  {
    id: 'workout',
    label: 'Offline Workout Logged',
    route: '/v1/member/workouts/sync',
    latency: 'Queued Safe',
    steps: [
      {
        stage: '01 · MEMBER DEVICE',
        node: 'SyncOutbox + MMKV',
        action: 'Captures sets, weights, and timer data inside basement gyms with zero signal.',
      },
      {
        stage: '02 · AUTO RECONNECT',
        node: 'Idempotent Replay',
        action: 'Flushes queued logs once connectivity returns with zero duplicate entries.',
      },
      {
        stage: '03 · ANALYTICS ENGINE',
        node: 'Weekly Activity & Trainer',
        action: 'Recomputes training streaks and shares progress with connected trainers.',
      },
    ],
  },
];

export const STORE_CHANNELS = [
  {
    index: 'A',
    platform: 'Google Play & App Store',
    packages: 'com.gymdeck.member · com.gymdeck.owner',
    highlights: [
      'Two dedicated Android apps built from one synced ecosystem',
      'Camera nutrition scan, biometric login, GPS runs & offline workouts',
      'Real-time push notifications via Expo Push Gateway',
    ],
  },
  {
    index: 'B',
    platform: 'Microsoft Store & macOS',
    packages: 'com.gymdeck.desktop (Tauri v2)',
    highlights: [
      'Dedicated native desktop mockup slot ready for official POS screenshots',
      'Encrypted local SQLCipher database for uninterrupted reception billing',
      'MSIX Store readiness + signed auto-updater endpoint',
    ],
  },
  {
    index: 'C',
    platform: 'Zero-Bloat Cloud Stack',
    packages: 'Docker Compose · Nginx · Cloudflare R2',
    highlights: [
      'Single 8 GB ARM64/x86 VPS runs Backend, Postgres 16 & OpenWA Chromium',
      'Static Central Web & Landing site deployed cleanly to Vercel / Pages',
      'Brevo / Resend HTTPS email delivery + Cloudflare R2 zero-egress media',
    ],
  },
];
