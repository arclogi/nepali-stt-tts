/**
 * Gunj custom icon set.
 *
 * Hand-drawn line icons in the Carbon visual language — a refined 1.8 stroke,
 * rounded joins, on a 24×24 grid, with an occasional filled "signal node" dot
 * that ties the set together. They are drop-in replacements for the generic
 * lucide glyphs: each takes a `className` and paints with `currentColor`, so the
 * existing `h-*`/`w-*` sizing and `text-*` colour utilities keep working.
 *
 * NOT in scope (left as-is): the Gunj brand logo (favicon.svg), third-party
 * brand marks (GitHub/X/Google), and functional control icons (arrows, play,
 * copy, chevrons, …) which read as affordances rather than decorative glyphs.
 */
import type { ReactNode } from 'react';

type IconProps = { className?: string };

const Icon = ({ className, children }: IconProps & { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

/* ── Audio I/O ─────────────────────────────────────────────────────────── */

/** ASR — a capsule mic with a grille detail and cradle. Speech → text (input). */
export const AsrIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="9" y="2.5" width="6" height="11" rx="3" />
    <path d="M9.6 6h4.8M9.6 9h4.8" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
    <path d="M12 18v3M8.5 21h7" />
  </Icon>
);

/** TTS — a symmetric equalizer/waveform. Text → speech (output). */
export const TtsIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M4 10.5v3M8 7.5v9M12 5v14M16 7.5v9M20 10.5v3" />
  </Icon>
);

/* ── Platform / ops ───────────────────────────────────────────────────── */

/** Telemetry — a live pulse trace terminating in a signal node. */
export const TelemetryIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M3 12h3l2-6 3 12 2-6h5" />
    <circle cx="19" cy="12" r="1.15" fill="currentColor" stroke="none" />
  </Icon>
);

/** Registry — stacked dataset/version layers with active-row nodes. */
export const RegistryIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3.5" y="4" width="17" height="5" rx="1.5" />
    <rect x="3.5" y="11" width="17" height="5" rx="1.5" />
    <path d="M9.5 6.5h8M9.5 13.5h8M5.5 18.5h13" />
    <circle cx="6.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="6.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
  </Icon>
);

/** Reach / public services — a globe with meridians and a location node. */
export const GlobeIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17" />
    <path d="M12 3.5c2.8 2.4 2.8 14.6 0 17M12 3.5c-2.8 2.4-2.8 14.6 0 17" />
  </Icon>
);

/** Workspace / media — layered sound waves. */
export const WaveIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M3 9q1.5-2.6 3 0t3 0t3 0t3 0t3 0" />
    <path d="M3 15q1.5-2.6 3 0t3 0t3 0t3 0t3 0" />
  </Icon>
);

/** Secure admin — a shield holding a keyhole. */
export const ShieldIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 2.5l7.5 3v5.5c0 5-3.2 8.6-7.5 10.5-4.3-1.9-7.5-5.5-7.5-10.5V5.5l7.5-3z" />
    <circle cx="12" cy="10.4" r="1.6" />
    <path d="M12 12v3.2" />
  </Icon>
);

/** Maintenance — a shield with an alert mark. */
export const ShieldAlertIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 2.5l7.5 3v5.5c0 5-3.2 8.6-7.5 10.5-4.3-1.9-7.5-5.5-7.5-10.5V5.5l7.5-3z" />
    <path d="M12 8v4.2" />
    <circle cx="12" cy="15.6" r="0.95" fill="currentColor" stroke="none" />
  </Icon>
);

/** Compute — a processor die with pins and a core node. */
export const CpuIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
    <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
    <circle cx="12" cy="12" r="0.85" fill="currentColor" stroke="none" />
  </Icon>
);

/* ── Docs / developer ─────────────────────────────────────────────────── */

/** Documentation — an open manual. */
export const DocsIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 6.6C10.4 5.1 7.8 4.5 4 4.8V18c3.8-.3 6.4.3 8 1.8" />
    <path d="M12 6.6C13.6 5.1 16.2 4.5 20 4.8V18c-3.8-.3-6.4.3-8 1.8" />
    <path d="M12 6.6V19.8" />
  </Icon>
);

/** Code — angle brackets around a slash. */
export const CodeIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M8.5 8.5 5 12l3.5 3.5M15.5 8.5 19 12l-3.5 3.5" />
    <path d="M13.5 6l-3 12" />
  </Icon>
);

/** Terminal — a console with a prompt caret. */
export const TerminalIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <path d="M7.5 10l3 2.5-3 2.5M13 15h4" />
  </Icon>
);

/** Overview — stacked layers. */
export const LayersIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 3l8.5 4.5L12 12 3.5 7.5 12 3z" />
    <path d="M4 11.5l8 4.2 8-4.2M4 16l8 4.2 8-4.2" />
  </Icon>
);

/** Base URL / link — a two-part chain. */
export const LinkIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M8 12h8" />
    <path d="M9 7.5H7a4.5 4.5 0 0 0 0 9h2" />
    <path d="M15 7.5h2a4.5 4.5 0 0 1 0 9h-2" />
  </Icon>
);

/** Authentication — a key. */
export const KeyIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M12 12v8M12 16h3M12 19h2.5" />
  </Icon>
);

/** Endpoints / settings — adjustable sliders. */
export const SettingsIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M4 7h3M11 7h9M4 12h9M17 12h3M4 17h3M11 17h9" />
    <circle cx="9" cy="7" r="2" />
    <circle cx="15" cy="12" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Icon>
);

/** Errors — an alert disc. */
export const AlertIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 8v4.5" />
    <circle cx="12" cy="15.8" r="0.95" fill="currentColor" stroke="none" />
  </Icon>
);

/** Limits / verified — a shield with a check. */
export const ShieldCheckIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 2.5l7.5 3v5.5c0 5-3.2 8.6-7.5 10.5-4.3-1.9-7.5-5.5-7.5-10.5V5.5l7.5-3z" />
    <path d="M8.7 11.8l2.3 2.3 4.3-4.6" />
  </Icon>
);

/** Async workflow — a pulse trace in a frame. */
export const WorkflowIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="M6 12h2.5l1.8-4 2.4 7 1.5-3H18" />
  </Icon>
);

/** Support — a help disc. */
export const HelpIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 3.9" />
    <circle cx="12" cy="16.8" r="0.95" fill="currentColor" stroke="none" />
  </Icon>
);

/** Terms — a text document. */
export const FileTextIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M6 2.5h7l5 5V21a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
    <path d="M13 2.5V7.5h5" />
    <path d="M8.5 13h7M8.5 16.5h7" />
  </Icon>
);

/* ── Pricing ──────────────────────────────────────────────────────────── */

/** Billing — a wallet with a clasp node. */
export const WalletIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M16 11.5h4.5v3H16a1.5 1.5 0 0 1 0-3z" />
    <circle cx="17.2" cy="13" r="0.7" fill="currentColor" stroke="none" />
  </Icon>
);

/** Support tier — headphones. */
export const HeadphonesIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
    <rect x="3" y="13" width="4" height="6" rx="1.5" />
    <rect x="17" y="13" width="4" height="6" rx="1.5" />
  </Icon>
);

/** Usage calculator. */
export const CalculatorIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <rect x="8" y="6" width="8" height="3" rx="0.6" />
    <path d="M8.5 13h1M11.5 13h1M14.5 13h1M8.5 16.5h1M11.5 16.5h1M14.5 16.5h1" />
  </Icon>
);

/** Verified / included — a hexagon badge with a check. */
export const BadgeCheckIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 2.5l7.5 4.3v8.4L12 19.5 4.5 15.2V6.8L12 2.5z" />
    <path d="M8.7 12l2.2 2.2 4.4-4.6" />
  </Icon>
);

/** Builder tier — a rocket. */
export const RocketIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 3c3 1.5 5 4.5 5 8 0 1.6-.4 2.7-1 4H8c-.6-1.3-1-2.4-1-4 0-3.5 2-6.5 5-8z" />
    <circle cx="12" cy="10" r="1.6" />
    <path d="M8 15c-2 .5-3 2-3 4 1.5 0 2.7-.4 3.5-1M16 15c2 .5 3 2 3 4-1.5 0-2.7-.4-3.5-1M10.5 19c.4 1 1.5 2.2 1.5 2.2S13.1 20 13.5 19" />
  </Icon>
);

/** Enterprise tier — an office building. */
export const BuildingIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="5" y="3" width="14" height="18" rx="1" />
    <path d="M8.5 7h2M13.5 7h2M8.5 10.5h2M13.5 10.5h2M8.5 14h2M13.5 14h2" />
    <path d="M10.5 21v-3.5h3V21" />
  </Icon>
);

/* ── Contact ──────────────────────────────────────────────────────────── */

/** Location — a map pin. */
export const MapPinIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M12 21c4.5-4.5 7-7.8 7-11a7 7 0 0 0-14 0c0 3.2 2.5 6.5 7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Icon>
);

/** Email — an envelope. */
export const MailIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.5 6.5l8.5 6 8.5-6" />
  </Icon>
);

/** Phone — a handset. */
export const PhoneIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M6.5 3.5h3l1.5 4.5-2.2 1.6a11 11 0 0 0 5.1 5.1l1.6-2.2 4.5 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5z" />
  </Icon>
);

/** Business hours — a clock. */
export const ClockIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7v5l3.5 2" />
  </Icon>
);

/** Message — a chat bubble. */
export const MessageIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H9l-4 3.5V6.5a1 1 0 0 1 1-1z" />
    <path d="M8.5 11h1M11.5 11h1M14.5 11h1" />
  </Icon>
);
