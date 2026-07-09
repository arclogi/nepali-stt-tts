/** Single source of truth for tier metadata.
 *
 * Both the marketing /pricing page and the /checkout review page need the
 * exact same numbers — keeping them in one file means they can't drift.
 */
import type { ComponentType } from 'react';
import { CoinsIcon } from '../components/CoinsIcon';
import { TerminalIcon, RocketIcon, BuildingIcon } from '../components/icons';

export type TierId = 'starter' | 'builder' | 'scale' | 'enterprise';
export type Billing = 'monthly' | 'annual';

export type Tier = {
  id: TierId;
  name: string;
  tagline: string;
  icon: ComponentType<{ className?: string }>;
  priceMonthly: number | null;
  priceAnnual: number | null;
  priceUnit: string;
  /** Stable label for the action; the actual destination is computed by
   * the page that renders the CTA (logged-in users go to /checkout, guests
   * go to /login?redirect=/checkout?tier=…). */
  ctaLabel: string;
  audience: string;
  highlight?: boolean;
  features: { label: string; sublabel?: string }[];
  meterTags: { label: string; value: string }[];
};

export const TIERS: Tier[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Try us with NPR 500 free credit.',
    icon: TerminalIcon,
    priceMonthly: 0,
    priceAnnual: 0,
    priceUnit: 'pay-as-you-go · NPR',
    ctaLabel: 'Sign up free',
    audience: 'Hobby projects and POCs',
    features: [
      { label: 'NPR 500 free credit on signup', sublabel: 'matches Sarvam AI\'s ₹1,000 trial' },
      { label: 'ASR: NPR 1.50 / minute', sublabel: 'rounded up per second after VAD' },
      { label: 'TTS: NPR 0.60 / 1,000 characters', sublabel: 'all 4 voices, same rate' },
      { label: 'All 4 trained voices', sublabel: 'Sita · Gita · Bibek · Prakash' },
      { label: 'No monthly commitment' },
      { label: 'Community support (Discord)' },
    ],
    meterTags: [
      { label: 'Free credit', value: 'NPR 500' },
      { label: 'Concurrency', value: '2' },
      { label: 'Retention', value: '7 d' },
    ],
  },
  {
    id: 'builder',
    name: 'Builder',
    tagline: 'Wire Gunj into a real product.',
    icon: RocketIcon,
    priceMonthly: 4500,
    priceAnnual: 3900,
    priceUnit: 'NPR / month · bundle',
    ctaLabel: 'Start Builder',
    audience: 'Solo founders and small product teams',
    highlight: true,
    features: [
      { label: '3,000 ASR minutes / month', sublabel: 'effective NPR 1.10/min (−27%)' },
      { label: '5M TTS characters / month', sublabel: 'effective NPR 0.45/1k chars (−25%)' },
      { label: 'Overage at pay-as-you-go rates' },
      { label: '5 concurrent jobs per token' },
      { label: 'Signed-URL audio downloads' },
      { label: 'Private workspace + audit log' },
      { label: '30-day result retention' },
      { label: 'Email support, 1 business day' },
    ],
    meterTags: [
      { label: 'Concurrency', value: '5' },
      { label: 'Retention', value: '30 d' },
      { label: 'Support', value: 'Email · 1 BD' },
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    tagline: 'Production traffic with an SLA.',
    icon: CoinsIcon,
    priceMonthly: 24000,
    priceAnnual: 20800,
    priceUnit: 'NPR / month · bundle',
    ctaLabel: 'Start Scale',
    audience: 'Teams shipping to thousands of users',
    features: [
      { label: '20,000 ASR minutes / month', sublabel: 'effective NPR 0.90/min (−40%)' },
      { label: '50M TTS characters / month', sublabel: 'effective NPR 0.38/1k chars (−37%)' },
      { label: '20 ASR · 10 TTS concurrency' },
      { label: 'Webhook callbacks on job complete' },
      { label: 'Custom voice clone (1 voice, on request)' },
      { label: '99.5% uptime SLA + status page' },
      { label: 'Priority queue lane' },
      { label: 'Email support, 4 hours' },
    ],
    meterTags: [
      { label: 'Concurrency', value: '20 / 10' },
      { label: 'Retention', value: '90 d' },
      { label: 'Support', value: 'Email · 4 h' },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'On-prem, dedicated, or co-developed.',
    icon: BuildingIcon,
    priceMonthly: null,
    priceAnnual: null,
    priceUnit: 'Quoted to fit',
    ctaLabel: 'Talk to sales',
    audience: 'Banks, telcos, gov, regulated industries',
    features: [
      { label: 'Committed-use pricing', sublabel: 'quoted against your forecast volume' },
      { label: 'Dedicated CPU/GPU pool', sublabel: 'no shared-tenant noise' },
      { label: 'On-prem or VPC deployment' },
      { label: 'Custom voices trained on your corpus' },
      { label: 'Data residency in Nepal' },
      { label: 'Single sign-on (SAML / OIDC)' },
      { label: '99.9% uptime SLA + named TAM' },
      { label: 'Signed MSA + DPA' },
    ],
    meterTags: [
      { label: 'Concurrency', value: 'Custom' },
      { label: 'Retention', value: 'Custom' },
      { label: 'Support', value: '24×7 · 1 h' },
    ],
  },
];

export const findTier = (id: string | null | undefined): Tier | undefined =>
  TIERS.find((t) => t.id === id);

export const formatNpr = (n: number): string =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

/** Decide where a Pricing CTA should navigate based on whether the visitor
 * is signed in. Enterprise always goes to /contact; everything else goes
 * to /checkout (signed in) or /login with a redirect-back to /checkout. */
export function tierCtaHref(tier: Tier, isLoggedIn: boolean, billing: Billing): string {
  if (tier.id === 'enterprise') {
    return '/contact?tier=enterprise';
  }
  const target = `/checkout?tier=${tier.id}&billing=${billing}`;
  if (isLoggedIn) return target;
  return `/login?redirect=${encodeURIComponent(target)}`;
}
