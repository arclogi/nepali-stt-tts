import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';
import { WalletIcon, HeadphonesIcon, AsrIcon, TtsIcon, CalculatorIcon, BadgeCheckIcon, HelpIcon, MailIcon } from '../components/icons';
import { TIERS, formatNpr, tierCtaHref, type Billing, type Tier } from '../lib/pricing';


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
];

const FAQS: { q: string; a: string; category: string }[] = [
  {
    category: 'Metering',
    q: 'How is one ASR minute counted?',
    a: 'The decoded length of the audio you submit (after voice-activity-detection trimming) is rounded up to the nearest second. We bill by the second on usage, by the minute on bundles — there is no fractional rounding on either path.',
  },
  {
    category: 'Metering',
    q: 'How is one TTS character counted?',
    a: 'Plain Unicode codepoint count of the text payload, including spaces and punctuation. Devanagari conjuncts count by their codepoints, not visual glyphs, which matches every other provider (Google, Azure, ElevenLabs).',
  },
  {
    category: 'Credits',
    q: 'How do credits work?',
    a: 'Each authenticated workspace call debits one credit from your service grant. Free users get 5 ASR + 5 TTS per month. Paid tiers (Builder / Scale / Enterprise) refresh weekly — Builder 3,000 + 5,000, Scale 20,000 + 50,000, Enterprise effectively unlimited. The counter resets automatically on the period boundary; when you hit zero you get a 429 telling you the next refresh date. Anonymous callers (no sign-in) get exactly one ASR and one TTS call per IP per 24 hours.',
  },
  {
    category: 'Credits',
    q: 'What\'s the difference between workspace credits and API tokens?',
    a: 'Workspace credits cover everything you do logged into gunj.arclogi.com — they refresh weekly on paid tiers. API tokens are separate: you mint them on /tokens and use them in your own server-side code (cURL, Python, server SDKs) with their own quota that you choose at creation. API tokens are never used inside this site\'s workspace — they\'re for your backend integrations only.',
  },
  {
    category: 'Pricing',
    q: 'Why is Gunj cheaper than Google or Azure?',
    a: 'Because we only do Nepali, and we run on the same infrastructure as your users. We do not need to amortize a 100-language platform, and we save you a lot of cross-border egress. Sarvam AI underprices us slightly on raw INR rates, but its Nepali quality is multilingual-generic — our model is trained on Nepali audio end-to-end.',
  },
  {
    category: 'Pricing',
    q: 'Do you offer student or open-source discounts?',
    a: 'Yes. Verified .edu.np students get Builder at 50% off for 12 months. Open-source projects with an MIT/Apache/BSD license on a public repo can apply for free Builder credits. Email info@arclogi.com to enroll.',
  },
  {
    category: 'Payment',
    q: 'How do I pay from Nepal?',
    a: 'eSewa, Khalti, and direct bank transfer (NIBL, NMB, Standard Chartered NP) for all NPR invoicing. International cards are accepted in both NPR and USD. Enterprise is invoiced quarterly or annually against a PO.',
  },
];

// Distinct FAQ topics, in first-seen order — drives the legend chips on the
// FAQ rail and the per-question tag.
const FAQ_CATEGORIES = Array.from(new Set(FAQS.map((f) => f.category)));

// formatNpr now lives in ../data/pricing — imported above so the Pricing
// page and the Checkout page format numbers identically.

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
  const [billing, setBilling] = useState<Billing>('monthly');
  const annualDiscountPct = computeAnnualDiscountPct(TIERS);
  // Cheap login probe — the JWT in localStorage is enough to decide whether
  // a tier CTA should route directly to /checkout or first via /login. We
  // don't verify the token here; that's the backend's job once they hit
  // the /checkout route's ProtectedRoute guard.
  const isLoggedIn = typeof window !== 'undefined' && !!localStorage.getItem('arclogi_token');

  // FAQ accordion — multiple rows may stay open at once; the first is open on
  // mount so the section reads as interactive at a glance.
  const [openFaqs, setOpenFaqs] = useState<Set<number>>(() => new Set([0]));
  const toggleFaq = (index: number) =>
    setOpenFaqs((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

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

              {/* Billing toggle — sliding segmented switch aligned to the hero */}
              <ScrollReveal delay={0.08} y={12} className="lg:col-span-5">
                <div className="relative border border-[#e0e0e0] bg-white">
                  {/* Accent rail keys the card to the brand without a heavy fill */}
                  <span aria-hidden className="absolute left-0 top-0 h-full w-[3px] bg-arclogi-primary" />

                  <div className="p-5 md:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-[#f4f4f4] text-arclogi-primary">
                          <WalletIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="carbon-label">Billing cadence</div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                            Builder · Scale bundles
                          </div>
                        </div>
                      </div>
                      {annualDiscountPct > 0 && (
                        <span className="inline-flex items-center gap-1.5 bg-[#24a148] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden />
                          Save {annualDiscountPct}%
                        </span>
                      )}
                    </div>

                    {/* Sliding switch: an absolute indicator translates between
                        the two halves; labels sit above it and flip colour to
                        track the active side. */}
                    <div
                      role="tablist"
                      aria-label="Billing cadence"
                      className="relative mt-5 grid grid-cols-2 border border-[#e0e0e0] bg-[#f4f4f4] p-1"
                    >
                      <span
                        aria-hidden
                        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] bg-arclogi-primary shadow-sm transition-transform duration-300 ease-out ${
                          billing === 'annual' ? 'translate-x-full' : 'translate-x-0'
                        }`}
                      />
                      <button
                        type="button"
                        role="tab"
                        aria-selected={billing === 'monthly'}
                        onClick={() => setBilling('monthly')}
                        className={`relative z-10 px-4 py-2.5 text-sm font-semibold transition-colors ${
                          billing === 'monthly' ? 'text-white' : 'text-[#525252] hover:text-[#161616]'
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={billing === 'annual'}
                        onClick={() => setBilling('annual')}
                        className={`relative z-10 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                          billing === 'annual' ? 'text-white' : 'text-[#525252] hover:text-[#161616]'
                        }`}
                      >
                        Annual
                        {annualDiscountPct > 0 && (
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] transition-colors ${
                              billing === 'annual'
                                ? 'bg-white/20 text-white'
                                : 'bg-[#defbe6] text-[#0e6027]'
                            }`}
                          >
                            −{annualDiscountPct}%
                          </span>
                        )}
                      </button>
                    </div>

                    <p className="mt-4 border-t border-[#e0e0e0] pt-4 text-[11px] leading-5 text-[#525252]">
                      <strong className="text-[#161616]">Starter</strong> is always pay-as-you-go (no
                      monthly commitment). <strong className="text-[#161616]">Annual</strong>{' '}
                      pre-pays 12 months at once; the per-month rate shown on the cards is the
                      effective monthly cost after the discount.
                    </p>
                  </div>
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
                <TierCard key={tier.id} tier={tier} billing={billing} isLoggedIn={isLoggedIn} />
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

        {/* FAQ — split layout: sticky intro rail + numbered accordion */}
        <section className="bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] lg:grid-cols-12">
              {/* Left rail — eyebrow, heading, topic legend, contact tile */}
              <div className="bg-white lg:col-span-5">
                <div className="flex h-full flex-col p-6 md:p-8">
                  <ScrollReveal>
                    <div className="carbon-label mb-4 inline-flex items-center gap-2 text-arclogi-primary">
                      <HelpIcon className="h-3.5 w-3.5" />
                      Frequently asked
                    </div>
                    <h2 className="carbon-heading text-3xl md:text-4xl">
                      The boring questions, answered straight.
                    </h2>
                    <p className="carbon-body mt-5 max-w-md">
                      Metering, credits, discounts, and how to actually pay us from Nepal — the
                      fine print, without the asterisks.
                    </p>

                    <div className="mt-7">
                      <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                        {FAQS.length} answers · {FAQ_CATEGORIES.length} topics
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {FAQ_CATEGORIES.map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-1.5 border border-[#e0e0e0] bg-[#f4f4f4] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.32px] text-[#525252]"
                          >
                            <span className="h-1.5 w-1.5 bg-arclogi-primary" aria-hidden />
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  </ScrollReveal>

                  {/* Category index — fills the gap, useful navigation */}
                  <div className="mt-6 border-t border-[#e0e0e0] pt-4">
                    <div className="divide-y divide-[#e0e0e0]">
                      {FAQ_CATEGORIES.map((cat, i) => {
                        const count = FAQS.filter((f) => f.category === cat).length;
                        return (
                          <div key={cat} className="flex items-center justify-between py-3">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-[10px] tabular-nums text-[#a8a8a8]">
                                {String(i + 1).padStart(2, '0')}
                              </span>
                              <span className="text-sm font-semibold text-[#161616]">{cat}</span>
                            </div>
                            <span className="font-mono text-[10px] text-[#6f6f6f]">
                              {count} question{count !== 1 ? 's' : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <a
                    href="mailto:info@arclogi.com"
                    className="group mt-6 flex items-center gap-3 border border-[#e0e0e0] bg-[#f4f4f4] p-4 transition-colors hover:border-arclogi-primary hover:bg-white lg:mt-auto"
                  >
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-white text-arclogi-primary transition-colors group-hover:bg-arclogi-primary group-hover:text-white">
                      <MailIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#161616]">
                        Don't see your scenario?
                      </span>
                      <span className="block font-mono text-[11px] text-[#525252]">
                        info@arclogi.com · human reply within a business day
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 flex-shrink-0 text-[#6f6f6f] transition-transform group-hover:translate-x-0.5 group-hover:text-arclogi-primary" />
                  </a>
                </div>
              </div>

              {/* Right — numbered accordion */}
              <div className="bg-white lg:col-span-7">
                <div className="divide-y divide-[#e0e0e0]">
                  {FAQS.map((f, i) => (
                    <FaqRow
                      key={f.q}
                      faq={f}
                      index={i}
                      open={openFaqs.has(i)}
                      onToggle={() => toggleFaq(i)}
                    />
                  ))}
                </div>
              </div>
            </div>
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
                  <HeadphonesIcon className="h-5 w-5" />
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
                  <AsrIcon className="h-5 w-5" />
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
                  <TtsIcon className="h-5 w-5" />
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
                  <CalculatorIcon className="h-5 w-5" />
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

const TierCard = ({
  tier,
  billing,
  isLoggedIn,
}: {
  tier: Tier;
  billing: Billing;
  isLoggedIn: boolean;
}) => {
  const ctaHref = tierCtaHref(tier, isLoggedIn, billing);
  const Icon = tier.icon;
  // For annual billing the headline shows the TOTAL yearly charge (priceAnnual × 12).
  // priceAnnual is the per-month equivalent — multiply by 12 for the actual invoice.
  const price =
    billing === 'monthly'
      ? tier.priceMonthly
      : tier.priceAnnual !== null ? tier.priceAnnual * 12 : null;
  const showPrice = price !== null;
  const isFree = showPrice && price === 0;
  const isAnnualBundle =
    billing === 'annual' &&
    tier.priceAnnual !== null &&
    tier.priceMonthly !== null &&
    tier.priceAnnual >= 0;
  const monthlyTotalPerYear =
    tier.priceMonthly !== null ? (tier.priceMonthly as number) * 12 : null;
  const yearlySavings =
    tier.priceMonthly !== null && tier.priceAnnual !== null
      ? Math.max(0, ((tier.priceMonthly as number) - (tier.priceAnnual as number)) * 12)
      : 0;
  let unitLabel = tier.priceUnit;
  if (showPrice && !isFree) {
    unitLabel =
      billing === 'monthly'
        ? 'NPR / month · billed monthly'
        : 'NPR / year · billed once';
  }

  // NST-109: symmetric layout. Cards live in a 4-column grid; their
  // children are stacked top-to-bottom with `flex-1` on the feature list
  // so price/header pin to the top, meter strip + CTA pin to the bottom,
  // and the variable-length feature list absorbs the remainder. Every
  // card therefore reaches the same total height regardless of how many
  // bullets it advertises.
  //
  // NB: the `Most teams` badge sits inside the card (top-3) instead of
  // breaking out above it — that used to lift the Scale column above the
  // grid baseline and split the row visually.

  return (
    <div
      id={`tier-${tier.id}`}
      className={`group relative flex h-full flex-col scroll-mt-28 bg-white p-6 transition-colors md:p-7 ${
        tier.highlight ? 'ring-2 ring-arclogi-primary ring-inset' : ''
      }`}
    >
      {tier.highlight && (
        <div className="absolute right-4 top-4 inline-flex items-center gap-1.5 bg-arclogi-primary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-white">
          <BadgeCheckIcon className="h-3 w-3" />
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
              {isAnnualBundle && monthlyTotalPerYear !== null && tier.priceAnnual !== null && (
                <div className="mt-3 space-y-1">
                  <div className="font-mono text-[11px] text-[#525252]">
                    NPR {formatNpr(tier.priceAnnual as number)} / month equivalent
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

      {/* ── CTA pinned at the very bottom ─────────────────────
          All four CTAs share the same shape (full-width, 44px, label
          left, arrow right). The highlighted tier inverts the colours
          (solid primary) to keep the visual hierarchy. This replaces
          the earlier mix of solid-button-vs-text-link that left the row
          looking asymmetric — see the screenshot attached to NST-108. */}
      <Link
        to={ctaHref}
        className={`mt-5 inline-flex h-11 items-center justify-between gap-2 px-4 text-sm font-semibold uppercase tracking-[0.32px] transition-colors ${
          tier.highlight
            ? 'bg-arclogi-primary text-white hover:bg-arclogi-secondary'
            : 'border border-arclogi-primary bg-white text-arclogi-primary hover:bg-arclogi-primary hover:text-white'
        }`}
      >
        {tier.ctaLabel}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
};

/** One accordion row in the FAQ list.
 *
 * Native `<details>` snaps open with no animation, so this is a controlled
 * button + region pair instead: the answer panel animates via a
 * `grid-template-rows: 0fr → 1fr` transition (the content is always in the DOM
 * — never `display:none` — so the height tween is smooth and the text stays
 * indexable). The leading index and topic tag make the list scannable; an
 * absolute left bar marks the open row without shifting any content. */
const FaqRow = ({
  faq,
  index,
  open,
  onToggle,
}: {
  faq: { q: string; a: string; category: string };
  index: number;
  open: boolean;
  onToggle: () => void;
}) => {
  const panelId = `faq-panel-${index}`;
  const buttonId = `faq-button-${index}`;

  return (
    <div className={`relative transition-colors ${open ? 'bg-[#f9f9f9]' : 'bg-white'}`}>
      {open && (
        <span aria-hidden className="absolute left-0 top-0 h-full w-[3px] bg-arclogi-primary" />
      )}

      <h3 className="m-0">
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="group flex w-full items-start gap-4 px-5 py-5 text-left md:px-6"
        >
          <span
            className={`w-6 flex-shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
              open ? 'text-arclogi-primary' : 'text-[#a8a8a8] group-hover:text-[#525252]'
            }`}
          >
            {String(index + 1).padStart(2, '0')}
          </span>

          <span className="min-w-0 flex-1">
            <span
              className={`mb-1 block font-mono text-[10px] uppercase tracking-[0.32px] ${
                open ? 'text-arclogi-primary' : 'text-[#8d8d8d]'
              }`}
            >
              {faq.category}
            </span>
            <span className="block text-sm font-semibold leading-snug text-[#161616] md:text-[15px]">
              {faq.q}
            </span>
          </span>

          <span
            aria-hidden
            className={`relative mt-0.5 inline-flex h-6 w-6 flex-shrink-0 border transition-colors ${
              open
                ? 'border-arclogi-primary bg-arclogi-primary text-white'
                : 'border-[#c6c6c6] text-[#8d8d8d] group-hover:border-arclogi-primary group-hover:text-arclogi-primary'
            }`}
          >
            <span className="absolute inset-0 m-auto h-px w-3 bg-current" />
            <span
              className={`absolute inset-0 m-auto h-3 w-px bg-current transition-transform duration-300 ${
                open ? 'scale-y-0' : 'scale-y-100'
              }`}
            />
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex gap-4 px-5 pb-6 md:px-6">
            <span className="w-6 flex-shrink-0" aria-hidden />
            <p className="text-sm leading-7 text-[#525252]">{faq.a}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Pricing;
