import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Calculator,
  Check,
  Headphones,
  Layers,
  Mic,
  Rocket,
  ShieldCheck,
  TerminalSquare,
  Wallet,
  Zap,
} from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

type Billing = 'monthly' | 'annual';

type Tier = {
  id: 'builder' | 'scale' | 'enterprise';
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

const TIERS: Tier[] = [
  {
    id: 'builder',
    name: 'Builder',
    tagline: 'Wire Gunj into a real product.',
    icon: TerminalSquare,
    priceMonthly: 4900,
    priceAnnual: 4200,
    priceUnit: 'NPR / month',
    cta: { label: 'Start Builder', to: '/signup' },
    audience: 'Solo founders and small product teams',
    features: [
      { label: '10,000 TTS requests / month', sublabel: 'or equivalent ASR seconds' },
      { label: '5 ASR concurrency', sublabel: 'parallel jobs per token' },
      { label: 'All 4 trained voices', sublabel: 'Sita · Gita · Bibek · Prakash' },
      { label: 'Signed-URL audio downloads' },
      { label: 'Private workspace + audit log' },
      { label: '30-day history retention' },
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
    icon: Rocket,
    priceMonthly: 24900,
    priceAnnual: 21900,
    priceUnit: 'NPR / month',
    cta: { label: 'Start Scale', to: '/signup' },
    audience: 'Teams shipping to thousands of users',
    highlight: true,
    features: [
      { label: '100,000 TTS requests / month', sublabel: 'overage at NPR 0.30 / req' },
      { label: '500,000 ASR seconds / month', sublabel: 'overage at NPR 0.15 / sec' },
      { label: '20 ASR · 10 TTS concurrency' },
      { label: 'Streaming TTS (chunked WAV)' },
      { label: 'Webhook callbacks on job complete' },
      { label: 'Custom voice clone (1 voice, on request)' },
      { label: '99.5% uptime SLA + status page' },
      { label: 'Priority queue lane' },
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
    cta: { label: 'Talk to sales', to: '/contact' },
    audience: 'Banks, telcos, gov, regulated industries',
    features: [
      { label: 'Unlimited volume', sublabel: 'committed-use pricing' },
      { label: 'Dedicated GPU/CPU pool', sublabel: 'no shared-tenant noise' },
      { label: 'On-prem or VPC deployment' },
      { label: 'Custom voices trained on your corpus' },
      { label: 'Data residency in Nepal' },
      { label: 'Single sign-on (SAML / OIDC)' },
      { label: '99.9% uptime SLA + named TAM' },
      { label: 'Signed MSA + DPA + SCC' },
    ],
    meterTags: [
      { label: 'Concurrency', value: 'Custom' },
      { label: 'Retention', value: 'Custom' },
      { label: 'Support', value: '24×7 · 1 h' },
    ],
  },
];

const COMPARE_ROWS: { group: string; rows: { feature: string; values: [string, string, string] }[] }[] = [
  {
    group: 'Quotas',
    rows: [
      { feature: 'TTS requests / month', values: ['10,000', '100,000', 'Custom'] },
      { feature: 'ASR seconds / month', values: ['50,000', '500,000', 'Custom'] },
      { feature: 'ASR concurrency', values: ['5', '20', 'Custom'] },
      { feature: 'TTS concurrency', values: ['3', '10', 'Custom'] },
      { feature: 'Max audio length (ASR)', values: ['180 s', '180 s', 'Negotiable'] },
      { feature: 'Max characters (TTS)', values: ['2,000', '4,000', 'Custom'] },
    ],
  },
  {
    group: 'Voices & models',
    rows: [
      { feature: 'Sita · Gita · Bibek · Prakash', values: ['Yes', 'Yes', 'Yes'] },
      { feature: 'Custom voice clone', values: ['No', '1 voice', 'Unlimited'] },
      { feature: 'Streaming TTS', values: ['No', 'Yes', 'Yes'] },
      { feature: 'Domain-tuned ASR LM', values: ['No', 'On request', 'Yes'] },
    ],
  },
  {
    group: 'Platform & security',
    rows: [
      { feature: 'JWT auth + revocable jti', values: ['Yes', 'Yes', 'Yes'] },
      { feature: '2FA (TOTP)', values: ['Yes', 'Yes', 'Yes'] },
      { feature: 'SSO (SAML / OIDC)', values: ['—', 'Add-on', 'Included'] },
      { feature: 'Audit log', values: ['30 d', '90 d', 'Custom'] },
      { feature: 'Data residency (Nepal)', values: ['Shared', 'Shared', 'Dedicated'] },
      { feature: 'On-prem / air-gapped', values: ['—', '—', 'Yes'] },
    ],
  },
  {
    group: 'Support & legal',
    rows: [
      { feature: 'Support channel', values: ['Email', 'Email + priority', 'Named TAM + 24×7'] },
      { feature: 'First-response SLA', values: ['1 business day', '4 hours', '1 hour'] },
      { feature: 'Uptime SLA', values: ['99.0%', '99.5%', '99.9%'] },
      { feature: 'MSA / DPA / SCC', values: ['Click-through', 'Counter-signed', 'Counter-signed'] },
    ],
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How is a request counted?',
    a: 'One TTS request = one POST /tts/synthesize call regardless of returned audio length. One ASR request = one POST /asr/transcribe call; the upstream ASR seconds counter is debited by the decoded length of the submitted audio (after VAD trimming, rounded up to the nearest second).',
  },
  {
    q: 'What happens when I exceed my plan?',
    a: 'Builder hard-caps at the monthly quota and returns 429 until the next cycle. Scale auto-bills overage at the per-unit rate listed in your tier. Enterprise is on committed-use — overage is folded into the next contract cycle.',
  },
  {
    q: 'Are the four voices the same on every tier?',
    a: 'Yes. Sita, Gita, Bibek, and Prakash are the same multi-speaker VITS checkpoint (arclogi-vits-v1) on every tier. Scale and Enterprise additionally get streaming TTS and custom-voice training.',
  },
  {
    q: 'Do you offer student or open-source discounts?',
    a: 'Yes — verified students get Builder at 50% off for 12 months. Open-source projects with a public repo and an MIT/Apache/BSD license can apply for free Builder credits. Email support@arclogi.com to enroll.',
  },
  {
    q: 'How do I pay from Nepal?',
    a: 'Builder and Scale accept eSewa, Khalti, and direct bank transfer (NIBL, NMB, Standard Chartered NP). International cards are accepted for both NPR and USD invoicing. Enterprise is invoiced quarterly or annually against a PO.',
  },
  {
    q: 'Can I migrate up or down?',
    a: 'Yes — upgrades take effect immediately and are pro-rated. Downgrades take effect at the start of the next billing cycle so we never strand a request mid-month.',
  },
];

const formatNpr = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

const Pricing = () => {
  const [billing, setBilling] = useState<Billing>('annual');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden scroll-smooth">
        <NeuralGrid />
        <NoiseTexture />

        {/* Hero — mirrors Home/ApiDocs hero structure */}
        <section className="relative border-b border-[#e0e0e0] bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
              <ScrollReveal y={12} className="lg:col-span-8">
                <div className="carbon-label mb-6 text-arclogi-primary">API Pricing · NPR</div>
                <h1 className="carbon-display text-4xl md:text-5xl">
                  Predictable pricing for Nepali speech.
                </h1>
                <p className="carbon-body carbon-readable mt-6">
                  Three tiers. One inference grid. Builder runs production for small teams,
                  Scale carries an SLA, Enterprise is on-prem, dedicated, or co-developed.
                  Try the voices first on the{' '}
                  <Link to="/" className="text-arclogi-primary underline-offset-4 hover:underline">
                    landing page
                  </Link>{' '}
                  — same checkpoint you'd hit in production.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <a href="#tiers" className="carbon-button">
                    Compare tiers
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <Link to="/api-docs" className="carbon-button-ghost">
                    <Layers className="h-4 w-4" />
                    API docs
                  </Link>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.08} y={12} className="lg:col-span-4">
                <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-5 md:p-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center bg-white text-arclogi-primary">
                      <Wallet className="h-4.5 w-4.5" />
                    </div>
                    <div className="carbon-label">Billing cadence</div>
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
                      Annual
                      <span
                        className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] ${
                          billing === 'annual'
                            ? 'border-white/40 text-white'
                            : 'border-[#24a148] text-[#24a148]'
                        }`}
                      >
                        −14%
                      </span>
                    </button>
                  </div>
                  <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                    Annual is billed up front · prorations land on the next invoice
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Tier cards — same grid+pixel-gap pattern Home uses for tiles */}
        <section id="tiers" className="bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Pick a tier</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">
                  Three plans. No hidden seats, no per-voice fees.
                </h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Every tier hits the same model checkpoint. You're buying quota, concurrency,
                support response time, and contractual guarantees — not feature gates.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              {TIERS.map((tier) => (
                <TierCard key={tier.id} tier={tier} billing={billing} />
              ))}
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              All prices in NPR. International invoices available in USD at the prevailing rate.
            </p>
          </div>
        </section>

        {/* Comparison table — uses the same `carbon-band` light-grey backdrop Home uses */}
        <section className="carbon-band border-y border-[#e0e0e0] py-12 md:py-16">
          <div className="carbon-container">
            <ScrollReveal>
              <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
                <div className="md:col-span-7">
                  <div className="carbon-label mb-3">Feature matrix</div>
                  <h2 className="carbon-heading text-3xl md:text-4xl">
                    Every limit, line by line.
                  </h2>
                </div>
                <p className="carbon-body md:col-span-5">
                  Numbers are identical for monthly and annual billing — the cadence only
                  changes the invoice, not the quota.
                </p>
              </div>

              <div className="border border-[#e0e0e0] bg-white">
                {/* Header row */}
                <div className="grid grid-cols-2 gap-px border-b border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-4">
                  <div className="bg-white p-4 font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252]">
                    Feature
                  </div>
                  {TIERS.map((t) => (
                    <div
                      key={t.id}
                      className={`bg-white p-4 font-mono text-[11px] font-semibold uppercase tracking-[0.32px] ${
                        t.highlight ? 'text-arclogi-primary' : 'text-[#525252]'
                      }`}
                    >
                      {t.name}
                    </div>
                  ))}
                </div>

                {COMPARE_ROWS.map((g) => (
                  <div key={g.group}>
                    <div className="border-b border-[#e0e0e0] bg-[#f4f4f4] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#161616]">
                      {g.group}
                    </div>
                    {g.rows.map((r) => (
                      <div
                        key={r.feature}
                        className="grid grid-cols-2 gap-px border-b border-[#e0e0e0] bg-[#e0e0e0] last:border-b-0 md:grid-cols-4"
                      >
                        <div className="bg-white px-4 py-3 text-sm text-[#161616]">{r.feature}</div>
                        {r.values.map((v, i) => (
                          <div
                            key={`${r.feature}-${i}`}
                            className={`bg-white px-4 py-3 text-sm ${
                              TIERS[i].highlight ? 'text-[#161616]' : 'text-[#525252]'
                            }`}
                          >
                            {v === 'Yes' ? (
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#24a148]">
                                <Check className="h-3.5 w-3.5" />
                                Yes
                              </span>
                            ) : v === 'No' || v === '—' ? (
                              <span className="text-[#a8a8a8]">—</span>
                            ) : (
                              v
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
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

        {/* Dark CTA strip — identical structure to ApiDocs */}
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
                The hero card on the landing page plays unedited samples from the same
                checkpoint you'd hit in production. No bait-and-switch.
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
                to="/api-docs"
                className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Read the API docs</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">
                    Endpoints, auth, examples, error matrix.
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
  const isAnnualSaving =
    billing === 'annual' &&
    tier.priceAnnual !== null &&
    tier.priceMonthly !== null &&
    tier.priceAnnual < tier.priceMonthly;

  return (
    <div
      className={`relative flex flex-col bg-white p-6 transition-colors md:p-7 ${
        tier.highlight ? 'lg:border-t-2 lg:border-arclogi-primary' : ''
      }`}
    >
      {tier.highlight && (
        <div className="absolute -top-3 left-6 inline-flex w-fit items-center gap-1.5 bg-arclogi-primary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-white">
          <BadgeCheck className="h-3 w-3" />
          Most teams
        </div>
      )}

      <div className="flex items-center justify-between border-b border-[#e0e0e0] pb-4">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center ${
              tier.highlight ? 'bg-arclogi-primary text-white' : 'bg-[#f4f4f4] text-arclogi-primary'
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold text-[#161616]">{tier.name}</div>
            <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {tier.audience}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm leading-6 text-[#525252]">{tier.tagline}</p>

      <div className="mt-5 border-b border-[#e0e0e0] pb-5">
        {showPrice ? (
          <>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[14px] text-[#525252]">NPR</span>
              <span className="font-mono text-[34px] font-semibold leading-none text-[#161616]">
                {formatNpr(price as number)}
              </span>
            </div>
            <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {tier.priceUnit}
            </div>
            {isAnnualSaving && (
              <div className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.32px] text-[#24a148]">
                Saves NPR{' '}
                {formatNpr(
                  ((tier.priceMonthly as number) - (tier.priceAnnual as number)) * 12
                )}{' '}
                / year
              </div>
            )}
          </>
        ) : (
          <>
            <div className="font-mono text-[28px] font-semibold leading-none text-[#161616]">
              Let's talk
            </div>
            <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {tier.priceUnit}
            </div>
          </>
        )}
      </div>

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

      <ul className="mt-6 space-y-3">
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

      <div className="mt-6 grid grid-cols-3 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
        {tier.meterTags.map((m) => (
          <div key={m.label} className="bg-white px-2.5 py-2.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              {m.label}
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-[#161616]">{m.value}</div>
          </div>
        ))}
      </div>

      {tier.id === 'scale' && (
        <div className="mt-5 flex items-start gap-2 border border-[#0caadc] bg-[#edf5ff] p-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-arclogi-primary" />
          <p className="text-xs leading-5 text-[#161616]">
            Includes a counter-signed DPA + SCC for cross-border processing.
          </p>
        </div>
      )}

      {tier.id === 'enterprise' && (
        <div className="mt-5 flex items-start gap-2 border border-[#393939] bg-[#161616] p-3">
          <Zap className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#78a9ff]" />
          <p className="text-xs leading-5 text-white">
            Average turnaround on a signed MSA + DPA + first inference call: 14 business days.
          </p>
        </div>
      )}
    </div>
  );
};

export default Pricing;
