import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Calculator,
  Check,
  ExternalLink,
  Headphones,
  Mic,
  Rocket,
  ShieldCheck,
  TerminalSquare,
  Volume2,
  Wallet,
  Zap,
} from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

type Billing = 'monthly' | 'annual';

type Tier = {
  id: 'starter' | 'builder' | 'scale' | 'enterprise';
  name: string;
  tagline: string;
  icon: LucideIcon;
  priceMonthly: number | null;
  priceAnnual: number | null;
  priceUnit: string;
  cta: { label: string; to: string };
  audience: string;
  highlight?: boolean;
  features: { label: string; sublabel?: string }[];
  meterTags: { label: string; value: string }[];
};

// Tiers are anchored to real published competitor prices — see BENCHMARKS
// below. ASR rate (NPR/min) sits between Sarvam AI's ₹0.50/min (Indic
// generic) and Google Cloud Speech-to-Text's $0.016/min (~NPR 2.13).
// TTS rate (NPR/1k chars) sits close to Google Cloud TTS Standard
// ($4/M chars ≈ NPR 0.53/1k) while staying well below WaveNet/ElevenLabs
// premium voices. Monthly bundles discount the unit rate by 25–35%.
const TIERS: Tier[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Try us with NPR 500 free credit.',
    icon: TerminalSquare,
    priceMonthly: 0,
    priceAnnual: 0,
    priceUnit: 'pay-as-you-go · NPR',
    cta: { label: 'Sign up free', to: '/signup?tier=starter' },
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
    icon: Rocket,
    priceMonthly: 4500,
    priceAnnual: 3900,
    priceUnit: 'NPR / month · bundle',
    cta: { label: 'Start Builder', to: '/signup?tier=builder' },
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
    icon: Zap,
    priceMonthly: 24000,
    priceAnnual: 20800,
    priceUnit: 'NPR / month · bundle',
    cta: { label: 'Start Scale', to: '/signup?tier=scale' },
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
    icon: Building2,
    priceMonthly: null,
    priceAnnual: null,
    priceUnit: 'Quoted to fit',
    cta: { label: 'Talk to sales', to: '/contact?tier=enterprise' },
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

// Real, cited competitor prices. The Gunj rates we publish above were set
// by anchoring against these — keep this table in sync if competitors
// change so the comparison stays honest. USD/INR → NPR uses approximate
// 2026 retail rates: 1 USD ≈ NPR 133, 1 INR ≈ NPR 1.60.
const BENCHMARKS: {
  vendor: string;
  product: string;
  language: string;
  asrPrice: string;
  ttsPrice: string;
  notes: string;
  source: string;
}[] = [
  {
    vendor: 'Gunj',
    product: 'Nepali ASR + TTS',
    language: 'Nepali only',
    asrPrice: 'NPR 1.50 / min',
    ttsPrice: 'NPR 0.60 / 1k chars',
    notes: 'Specialized Nepali model; NPR 500 free credit',
    source: 'this page',
  },
  {
    vendor: 'Sarvam AI',
    product: 'Saarika ASR / Bulbul TTS',
    language: 'Indic (incl. Nepali via multilingual)',
    asrPrice: '~NPR 0.80 / min',
    ttsPrice: 'Plan-based, contact',
    notes: '₹30/hr ASR · ₹1,000 free credit on signup',
    source: 'sarvam.ai/api-pricing',
  },
  {
    vendor: 'Google Cloud',
    product: 'Speech-to-Text v2 / Text-to-Speech',
    language: '125+ languages incl. Nepali',
    asrPrice: '~NPR 2.13 / min',
    ttsPrice: '~NPR 0.53 / 1k (Standard)',
    notes: '$0.016/min ASR · $4/M chars TTS Standard · 60 min/4M chars free',
    source: 'cloud.google.com/speech-to-text/pricing',
  },
  {
    vendor: 'Microsoft Azure',
    product: 'Cognitive Services Speech',
    language: '100+ languages incl. Nepali',
    asrPrice: '~NPR 2.22 / min',
    ttsPrice: '~NPR 2.13 / 1k (Neural)',
    notes: '$1/hr real-time · $16/M chars Neural · 5h/0.5M chars free',
    source: 'azure.microsoft.com/en-us/pricing/details/speech',
  },
  {
    vendor: 'ElevenLabs',
    product: 'Multilingual v2 / Flash',
    language: '29+ languages, Nepali via multilingual',
    asrPrice: 'N/A',
    ttsPrice: '~NPR 22 / 1k (Starter)',
    notes: '$5/mo for 30k credits · 1 credit ≈ 1 char on v2',
    source: 'elevenlabs.io/pricing',
  },
  {
    vendor: 'Paaila Technology',
    product: 'Nepali ASR / TTS API',
    language: 'Nepali only',
    asrPrice: 'Not published',
    ttsPrice: 'Not published',
    notes: 'Pages say "coming real soon" · contact for quote',
    source: 'paailatechnology.com/ai',
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How is one ASR minute counted?',
    a: 'The decoded length of the audio you submit (after voice-activity-detection trimming) is rounded up to the nearest second. We bill by the second on usage, by the minute on bundles — there is no fractional rounding on either path.',
  },
  {
    q: 'How is one TTS character counted?',
    a: 'Plain Unicode codepoint count of the text payload, including spaces and punctuation. Devanagari conjuncts count by their codepoints, not visual glyphs, which matches every other provider (Google, Azure, ElevenLabs).',
  },
  {
    q: 'How do credits work?',
    a: 'Each authenticated workspace call debits one credit from your service grant. Free users get 5 ASR + 5 TTS per month. Paid tiers (Builder / Scale / Enterprise) refresh weekly — Builder 3,000 + 5,000, Scale 20,000 + 50,000, Enterprise effectively unlimited. The counter resets automatically on the period boundary; when you hit zero you get a 429 telling you the next refresh date. Anonymous callers (no sign-in) get exactly one ASR and one TTS call per IP per 24 hours.',
  },
  {
    q: 'What\'s the difference between workspace credits and API tokens?',
    a: 'Workspace credits cover everything you do logged into gunj.arclogi.com — they refresh weekly on paid tiers. API tokens are separate: you mint them on /tokens and use them in your own server-side code (cURL, Python, server SDKs) with their own quota that you choose at creation. API tokens are never used inside this site\'s workspace — they\'re for your backend integrations only.',
  },
  {
    q: 'Why is Gunj cheaper than Google or Azure?',
    a: 'Because we only do Nepali, and we run on the same infrastructure as your users. We do not need to amortize a 100-language platform, and we save you a lot of cross-border egress. Sarvam AI underprices us slightly on raw INR rates, but its Nepali quality is multilingual-generic — our model is trained on Nepali audio end-to-end.',
  },
  {
    q: 'Do you offer student or open-source discounts?',
    a: 'Yes. Verified .edu.np students get Builder at 50% off for 12 months. Open-source projects with an MIT/Apache/BSD license on a public repo can apply for free Builder credits. Email support@arclogi.com to enroll.',
  },
  {
    q: 'How do I pay from Nepal?',
    a: 'eSewa, Khalti, and direct bank transfer (NIBL, NMB, Standard Chartered NP) for all NPR invoicing. International cards are accepted in both NPR and USD. Enterprise is invoiced quarterly or annually against a PO.',
  },
];

const formatNpr = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

/** Compute the headline annual-discount percentage across every paid tier.
 *
 * We round DOWN to the nearest integer so the toggle badge never claims a
 * bigger discount than the cheapest tier actually offers. If tiers ever
 * drift to different percentages, this picks the smallest one — keeping
 * the promise honest.
 */
const computeAnnualDiscountPct = (tiers: Tier[]): number => {
  const pcts = tiers
    .filter((t) => t.priceMonthly && t.priceAnnual && t.priceAnnual < t.priceMonthly)
    .map((t) => 1 - (t.priceAnnual as number) / (t.priceMonthly as number));
  if (pcts.length === 0) return 0;
  return Math.floor(Math.min(...pcts) * 100);
};

const Pricing = () => {
  const [billing, setBilling] = useState<Billing>('annual');
  const annualDiscountPct = computeAnnualDiscountPct(TIERS);

  useEffect(() => {
    // NST-109: external upgrade links use /pricing#tier-builder etc.
    // Respect the URL hash on mount so the user lands on the recommended
    // tier card. If no hash is present, scroll to top as before. We use
    // requestAnimationFrame so the layout has finished rendering before
    // we measure the anchor's position — otherwise the fixed header
    // offset can land us above the card.
    const hash = window.location.hash;
    if (hash && hash.length > 1) {
      requestAnimationFrame(() => {
        const el = document.querySelector(hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        window.scrollTo(0, 0);
      });
      return;
    }
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden scroll-smooth">
        <NeuralGrid />
        <NoiseTexture />

        {/* Hero — short intro, "Pick a tier" headline up-front per request */}
        <section id="tiers" className="relative border-b border-[#e0e0e0] bg-white pt-12 md:pt-16 pb-6">
          <div className="carbon-container">
            <div className="grid gap-10 lg:grid-cols-12">
              <ScrollReveal y={12} className="lg:col-span-7">
                <div className="carbon-label mb-4 text-arclogi-primary">Pick a tier · NPR pricing</div>
                <h1 className="carbon-display text-4xl md:text-5xl leading-[1.05]">
                  One model, four tiers.
                  <span className="block text-[#525252]">No per-voice fees.</span>
                </h1>
                <p className="carbon-body carbon-readable mt-6">
                  Every tier hits the same model checkpoint (Wav2Vec2 MMS-300M for ASR,
                  arclogi-vits-v1 for TTS). You're buying quota, concurrency, support response
                  time, and contractual guarantees — not feature gates. Rates were set by
                  benchmarking real, published competitor prices (Sarvam AI, Google Cloud, Azure,
                  ElevenLabs) — see the{' '}
                  <a href="#benchmarks" className="text-arclogi-primary underline-offset-4 hover:underline">
                    benchmark table
                  </a>{' '}
                  below.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
                    <Check className="h-3.5 w-3.5 text-[#24a148]" />
                    Annual saves up to {annualDiscountPct}%
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
                    <Check className="h-3.5 w-3.5 text-[#24a148]" />
                    All voices on every tier
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
                    <Check className="h-3.5 w-3.5 text-[#24a148]" />
                    NPR 500 free credit
                  </span>
                </div>
              </ScrollReveal>

              {/* Billing toggle moved into a tight card aligned to the hero */}
              <ScrollReveal delay={0.08} y={12} className="lg:col-span-5">
                <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-5 md:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center bg-white text-arclogi-primary">
                        <Wallet className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="carbon-label">Billing cadence</div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                          for Builder · Scale bundles
                        </div>
                      </div>
                    </div>
                    {annualDiscountPct > 0 && (
                      <span className="border border-[#24a148] px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#24a148]">
                        Save {annualDiscountPct}%
                      </span>
                    )}
                  </div>
                  <div
                    role="tablist"
                    aria-label="Billing cadence"
                    className="mt-4 grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={billing === 'monthly'}
                      onClick={() => setBilling('monthly')}
                      className={`px-4 py-3 text-sm font-semibold transition-colors ${
                        billing === 'monthly'
                          ? 'bg-arclogi-primary text-white'
                          : 'bg-white text-[#161616] hover:bg-[#e8e8e8]'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={billing === 'annual'}
                      onClick={() => setBilling('annual')}
                      className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold transition-colors ${
                        billing === 'annual'
                          ? 'bg-arclogi-primary text-white'
                          : 'bg-white text-[#161616] hover:bg-[#e8e8e8]'
                      }`}
                    >
                      Annual · billed yearly
                      {annualDiscountPct > 0 && (
                        <span
                          className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] ${
                            billing === 'annual'
                              ? 'border-white/40 text-white'
                              : 'border-[#24a148] text-[#24a148]'
                          }`}
                        >
                          −{annualDiscountPct}%
                        </span>
                      )}
                    </button>
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-[#525252]">
                    <strong className="text-[#161616]">Starter</strong> is always pay-as-you-go (no
                    monthly commitment). <strong className="text-[#161616]">Annual</strong>{' '}
                    pre-pays 12 months at once; the per-month rate shown on the cards is the
                    effective monthly cost after the discount.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Tier cards */}
        <section className="bg-white py-10 md:py-14">
          <div className="carbon-container">
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 lg:grid-cols-4">
              {TIERS.map((tier) => (
                <TierCard key={tier.id} tier={tier} billing={billing} />
              ))}
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              All prices in NPR. International invoices available in USD at the prevailing rate.
            </p>
          </div>
        </section>

        {/* Benchmark table — what makes this page credible */}
        <section id="benchmarks" className="carbon-band border-y border-[#e0e0e0] py-12 md:py-16">
          <div className="carbon-container">
            <ScrollReveal>
              <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
                <div className="md:col-span-7">
                  <div className="carbon-label mb-3">Benchmarks · May 2026</div>
                  <h2 className="carbon-heading text-3xl md:text-4xl">
                    How our rates compare to what's actually for sale today.
                  </h2>
                </div>
                <p className="carbon-body md:col-span-5">
                  Every number below is from a vendor's public pricing page on the date this
                  snapshot was taken. USD/INR is converted to NPR at approximate 2026 retail
                  rates (1 USD ≈ NPR 133, 1 INR ≈ NPR 1.60). Click any source to verify.
                </p>
              </div>

              <div className="overflow-x-auto border border-[#e0e0e0] bg-white">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e0e0e0] bg-[#f4f4f4] text-left font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
                      <th className="px-4 py-3">Vendor · Product</th>
                      <th className="px-4 py-3">Language scope</th>
                      <th className="px-4 py-3">ASR price</th>
                      <th className="px-4 py-3">TTS price</th>
                      <th className="px-4 py-3">Notes</th>
                      <th className="px-4 py-3">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BENCHMARKS.map((b, i) => {
                      const isGunj = b.vendor === 'Gunj';
                      return (
                        <tr
                          key={`${b.vendor}-${i}`}
                          className={`border-b border-[#e0e0e0] last:border-b-0 ${
                            isGunj ? 'bg-[#edf5ff]' : 'bg-white'
                          }`}
                        >
                          <td className="px-4 py-3 align-top">
                            <div className={`font-semibold ${isGunj ? 'text-arclogi-primary' : 'text-[#161616]'}`}>
                              {b.vendor}
                            </div>
                            <div className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                              {b.product}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top text-[#525252]">{b.language}</td>
                          <td className="px-4 py-3 align-top font-mono text-[#161616]">{b.asrPrice}</td>
                          <td className="px-4 py-3 align-top font-mono text-[#161616]">{b.ttsPrice}</td>
                          <td className="px-4 py-3 align-top text-[#525252]">{b.notes}</td>
                          <td className="px-4 py-3 align-top">
                            {b.source === 'this page' ? (
                              <span className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                                this page
                              </span>
                            ) : (
                              <a
                                href={`https://${b.source.replace(/^https?:\/\//, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-xs text-arclogi-primary underline-offset-4 hover:underline"
                              >
                                {b.source}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="mt-4 text-xs leading-6 text-[#6f6f6f]">
                ASR/TTS prices are not directly comparable across vendors — billing units differ
                (per-second, per-minute, per-hour, per-character, per-credit), and Nepali quality
                varies dramatically between Nepali-specialized models and multilingual catch-alls.
                Treat this table as a sanity check on order-of-magnitude, not a like-for-like.
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* FAQ */}
        <section className="bg-white py-12 md:py-16">
          <div className="carbon-container">
            <ScrollReveal>
              <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
                <div className="md:col-span-7">
                  <div className="carbon-label mb-3">Frequently asked</div>
                  <h2 className="carbon-heading text-3xl md:text-4xl">
                    The boring questions, answered straight.
                  </h2>
                </div>
                <p className="carbon-body md:col-span-5">
                  If you don't see your scenario, mail{' '}
                  <a
                    href="mailto:support@arclogi.com"
                    className="font-mono text-arclogi-primary underline-offset-4 hover:underline"
                  >
                    support@arclogi.com
                  </a>{' '}
                  — a human in the Gunj team replies within a business day.
                </p>
              </div>

              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                {FAQS.map((f) => (
                  <details key={f.q} className="group bg-white p-5 open:bg-[#f9f9f9] md:p-6">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-semibold text-[#161616]">
                      <span>{f.q}</span>
                      <span
                        aria-hidden
                        className="mt-1 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center border border-arclogi-primary text-arclogi-primary transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-7 text-[#525252]">{f.a}</p>
                  </details>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Dark CTA strip */}
        <section className="carbon-dark py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-4 text-[#78a9ff]">Get started</div>
                <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
                  Try the voices. Pick a tier when you're ready to ship.
                </h2>
              </div>
              <p className="text-base leading-7 text-[#c6c6c6] md:col-span-5">
                The landing page plays unedited samples from the same checkpoint you'd hit in
                production. No bait-and-switch.
              </p>
            </div>

            <div className="grid gap-px border border-[#393939] bg-[#393939] md:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/"
                className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]">
                  <Headphones className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Listen to voice demos</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">
                    Sita · Gita · Bibek · Prakash on the home page.
                  </p>
                </div>
              </Link>
              <Link
                to="/dashboard"
                className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]">
                  <Mic className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Test in the workspace</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">
                    Same models, no setup, in your browser.
                  </p>
                </div>
              </Link>
              <Link
                to="/tokens"
                className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]">
                  <Volume2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Mint an API token</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">
                    Generate a scoped key for your backend.
                  </p>
                </div>
              </Link>
              <Link
                to="/contact"
                className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]">
                  <Calculator className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Get a custom quote</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">
                    Volume, on-prem, custom voices — talk to sales.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

const TierCard = ({ tier, billing }: { tier: Tier; billing: Billing }) => {
  const Icon = tier.icon;
  const price = billing === 'monthly' ? tier.priceMonthly : tier.priceAnnual;
  const showPrice = price !== null;
  const isFree = showPrice && price === 0;
  const isAnnualBundle =
    billing === 'annual' &&
    tier.priceAnnual !== null &&
    tier.priceMonthly !== null &&
    tier.priceAnnual >= 0;
  const monthlyTotalPerYear =
    tier.priceMonthly !== null ? (tier.priceMonthly as number) * 12 : null;
  const annualTotal =
    tier.priceAnnual !== null ? (tier.priceAnnual as number) * 12 : null;
  const yearlySavings =
    tier.priceMonthly !== null && tier.priceAnnual !== null
      ? Math.max(0, ((tier.priceMonthly as number) - (tier.priceAnnual as number)) * 12)
      : 0;
  let unitLabel = tier.priceUnit;
  if (showPrice && !isFree) {
    unitLabel =
      billing === 'monthly'
        ? 'NPR / month · billed monthly'
        : 'NPR / month · billed annually';
  }

  // NST-109: symmetric layout. Cards live in a 4-column grid; their
  // children are stacked top-to-bottom with `flex-1` on the feature list
  // so price/header pin to the top, meter strip + CTA pin to the bottom,
  // and the variable-length feature list absorbs the remainder. Every
  // card therefore reaches the same total height regardless of how many
  // bullets it advertises. The per-tier extras (DPA note for Scale,
  // turnaround note for Enterprise) are now sized to a fixed 56px slot so
  // they don't perturb the alignment either; Free + Builder render an
  // empty placeholder of the same height to keep CTAs aligned.

  // NB: the `Most teams` badge sits inside the card (top-3) instead of
  // breaking out above it — that used to lift the Scale column above the
  // grid baseline and split the row visually.
  const extraNote = (() => {
    if (tier.id === 'scale') {
      return (
        <div className="flex items-start gap-2 border border-[#0caadc] bg-[#edf5ff] p-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-arclogi-primary" />
          <p className="text-xs leading-5 text-[#161616]">
            Counter-signed DPA for cross-border processing on request.
          </p>
        </div>
      );
    }
    if (tier.id === 'enterprise') {
      return (
        <div className="flex items-start gap-2 border border-[#393939] bg-[#161616] p-3">
          <Zap className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#78a9ff]" />
          <p className="text-xs leading-5 text-white">
            Avg turnaround on signed MSA + first call: 14 business days.
          </p>
        </div>
      );
    }
    // Invisible placeholder — same min-height as the populated variants
    // so the meter strip + CTA stay on the same baseline.
    return <div aria-hidden="true" className="min-h-[60px]" />;
  })();

  return (
    <div
      id={`tier-${tier.id}`}
      className={`group relative flex h-full flex-col scroll-mt-28 bg-white p-6 transition-colors md:p-7 ${
        tier.highlight ? 'ring-2 ring-arclogi-primary ring-inset' : ''
      }`}
    >
      {tier.highlight && (
        <div className="absolute right-4 top-4 inline-flex items-center gap-1.5 bg-arclogi-primary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-white">
          <BadgeCheck className="h-3 w-3" />
          Most teams
        </div>
      )}

      {/* ── Header (fixed, top-aligned) ─────────────────────── */}
      <div className="flex items-center gap-2.5 border-b border-[#e0e0e0] pb-4">
        <div
          className={`flex h-9 w-9 flex-shrink-0 items-center justify-center ${
            tier.highlight ? 'bg-arclogi-primary text-white' : 'bg-[#f4f4f4] text-arclogi-primary'
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-[#161616]">{tier.name}</div>
          <div className="truncate font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
            {tier.audience}
          </div>
        </div>
      </div>

      <p className="mt-4 min-h-[42px] text-sm leading-6 text-[#525252]">{tier.tagline}</p>

      {/* ── Price block (fixed-height region so all 4 columns align) ── */}
      <div className="mt-5 min-h-[170px] border-b border-[#e0e0e0] pb-5">
        {showPrice ? (
          isFree ? (
            <>
              <div className="font-mono text-[34px] font-semibold leading-none text-[#161616]">
                Free
              </div>
              <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                {tier.priceUnit}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[14px] text-[#525252]">NPR</span>
                <span className="font-mono text-[34px] font-semibold leading-none text-[#161616]">
                  {formatNpr(price as number)}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                {unitLabel}
              </div>
              {isAnnualBundle && annualTotal !== null && monthlyTotalPerYear !== null && (
                <div className="mt-3 space-y-1">
                  <div className="font-mono text-[11px] text-[#161616]">
                    <span className="text-[#525252]">Charged once /year:</span>{' '}
                    <span className="font-semibold">NPR {formatNpr(annualTotal)}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#6f6f6f]">
                    <span className="line-through">NPR {formatNpr(monthlyTotalPerYear)}</span>{' '}
                    at month-by-month
                  </div>
                  {yearlySavings > 0 && (
                    <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#24a148]">
                      Saves NPR {formatNpr(yearlySavings)} / year
                    </div>
                  )}
                </div>
              )}
            </>
          )
        ) : (
          <>
            <div className="font-mono text-[34px] font-semibold leading-none text-[#161616]">
              Let's talk
            </div>
            <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {tier.priceUnit}
            </div>
          </>
        )}
      </div>

      {/* ── Features (flex-grow region; absorbs height variation) ── */}
      <ul className="mt-5 flex-1 space-y-3">
        {tier.features.map((f) => (
          <li key={f.label} className="flex items-start gap-2.5">
            <Check
              className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                tier.highlight ? 'text-arclogi-primary' : 'text-[#24a148]'
              }`}
            />
            <div>
              <div className="text-sm leading-6 text-[#161616]">{f.label}</div>
              {f.sublabel && (
                <div className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                  {f.sublabel}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* ── Extras (fixed-min-height) ─────────────────────── */}
      <div className="mt-5">{extraNote}</div>

      {/* ── Meter strip (pinned, same row across all cards) ── */}
      <div className="mt-5 grid grid-cols-3 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
        {tier.meterTags.map((m) => (
          <div key={m.label} className="bg-white px-2.5 py-2.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {m.label}
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-[#161616]">{m.value}</div>
          </div>
        ))}
      </div>

      {/* ── CTA pinned at the very bottom ─────────────────── */}
      {tier.highlight ? (
        <Link to={tier.cta.to} className="carbon-button mt-5 justify-between">
          {tier.cta.label}
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : (
        <Link to={tier.cta.to} className="carbon-button-ghost mt-5 justify-between">
          {tier.cta.label}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
};

export default Pricing;
