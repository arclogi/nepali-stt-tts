import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';
import { TIERS, findTier, formatNpr, type Billing, type Tier } from '../lib/pricing';

const Checkout = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const tierParam = params.get('tier');
  const billingParam = (params.get('billing') ?? 'annual') as Billing;
  const tier = findTier(tierParam);
  const billing: Billing = billingParam === 'monthly' ? 'monthly' : 'annual';

  // Local state for the mock subscribe action. Real payment goes here once
  // a billing integration is wired (eSewa / Khalti / Stripe). For now this
  // is a "review-and-confirm" screen with no money movement.
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Defensive routing: unknown tier OR Enterprise (no self-serve checkout)
  // → bounce back to /pricing with a clear message.
  if (!tier || tier.id === 'enterprise') {
    return (
      <PageTransition>
        <div className="carbon-page relative overflow-hidden">
          <NeuralGrid />
          <NoiseTexture />
          <section className="carbon-container py-16 md:py-24">
            <div className="mx-auto max-w-xl border border-[#e0e0e0] bg-white p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-arclogi-primary" />
              <h1 className="carbon-heading mt-4 text-2xl">
                {tier?.id === 'enterprise'
                  ? 'Enterprise pricing is custom-quoted.'
                  : 'Pick a tier first.'}
              </h1>
              <p className="carbon-body mt-3">
                {tier?.id === 'enterprise'
                  ? 'Tell us your forecast volume and use case — our team will counter-sign the MSA and onboard you within 14 business days.'
                  : 'We could not find that tier. Head back to the pricing page and pick one.'}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link to="/pricing" className="carbon-button-ghost">
                  <ArrowLeft className="h-4 w-4" />
                  Back to pricing
                </Link>
                {tier?.id === 'enterprise' && (
                  <Link to="/contact?tier=enterprise" className="carbon-button">
                    Talk to sales
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </section>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        {/* Hero ----------------------------------------------------- */}
        <section className="relative border-b border-[#e0e0e0] bg-white py-10 md:py-14">
          <div className="carbon-container">
            <Link
              to="/pricing"
              className="mb-6 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.32px] text-arclogi-primary hover:text-[#161616]"
            >
              <ArrowLeft className="h-3 w-3" />
              Change tier
            </Link>
            <div className="carbon-label mb-3 text-arclogi-primary">Review &amp; confirm</div>
            <h1 className="carbon-display text-3xl md:text-4xl">
              You're starting <span className="text-arclogi-primary">{tier.name}</span>
            </h1>
            <p className="carbon-body carbon-readable mt-4">
              Everything below is what you'll be billed for. Switch the cadence to compare
              monthly vs annual; click <strong>Confirm</strong> when you're ready to activate.
            </p>
          </div>
        </section>

        {/* Two-column review --------------------------------------- */}
        <section className="bg-white py-10 md:py-14">
          <div className="carbon-container grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] lg:grid-cols-12">
            {/* Left: tier card ----------------------------------- */}
            <div className="bg-white p-6 md:p-8 lg:col-span-7">
              <ScrollReveal>
                <TierReview tier={tier} billing={billing} />
              </ScrollReveal>
            </div>

            {/* Right: order summary + CTA ------------------------ */}
            <div className="bg-[#f4f4f4] p-6 md:p-8 lg:col-span-5">
              <ScrollReveal delay={0.06}>
                <OrderSummary
                  tier={tier}
                  billing={billing}
                  submitting={submitting}
                  done={done}
                  onConfirm={async () => {
                    setSubmitting(true);
                    // Mock subscription request. Replace with the real
                    // payment integration once it lands; until then we
                    // record the intent client-side so the next page
                    // load reflects the selection.
                    await new Promise((r) => setTimeout(r, 700));
                    try {
                      localStorage.setItem(
                        'arclogi_pending_subscription',
                        JSON.stringify({ tier: tier.id, billing, at: new Date().toISOString() }),
                      );
                    } catch {
                      // localStorage may be full / disabled — ignore.
                    }
                    setSubmitting(false);
                    setDone(true);
                  }}
                  onChangeBilling={(next) => {
                    const sp = new URLSearchParams(params);
                    sp.set('billing', next);
                    navigate(`/checkout?${sp.toString()}`, { replace: true });
                  }}
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Reassurance row ---------------------------------------- */}
        <section className="border-t border-[#e0e0e0] bg-white py-8 md:py-10">
          <div className="carbon-container">
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              <Reassurance
                icon={ShieldCheck}
                title="Counter-signed DPA on request"
                body="Builder + Scale customers can request a signed Data Processing Agreement before processing any user PII."
              />
              <Reassurance
                icon={BadgeCheck}
                title="Cancel any time"
                body="Annual plans pro-rate on cancellation; monthly plans stop at the next renewal."
              />
              <Reassurance
                icon={Wallet}
                title="Local payment methods"
                body="eSewa, Khalti, NIBL / NMB / Standard Chartered transfers, and international cards in NPR or USD."
              />
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

// ─── Subcomponents ─────────────────────────────────────────────────────────

const TierReview = ({ tier, billing }: { tier: Tier; billing: Billing }) => {
  const Icon = tier.icon;
  return (
    <>
      <div className="mb-4 flex items-center gap-3 border-b border-[#e0e0e0] pb-4">
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center ${
            tier.highlight ? 'bg-arclogi-primary text-white' : 'bg-[#f4f4f4] text-arclogi-primary'
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-[#161616]">{tier.name}</div>
          <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
            {tier.audience} · billed {billing}
          </div>
        </div>
        {tier.highlight && (
          <span className="ml-auto inline-flex items-center gap-1.5 border border-arclogi-primary bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">
            <BadgeCheck className="h-3 w-3" />
            Most teams
          </span>
        )}
      </div>

      <p className="text-sm leading-6 text-[#525252]">{tier.tagline}</p>

      <div className="carbon-label mt-6 mb-3">What's included</div>
      <ul className="space-y-3">
        {tier.features.map((f) => (
          <li key={f.label} className="flex items-start gap-2.5">
            <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${tier.highlight ? 'text-arclogi-primary' : 'text-[#24a148]'}`} />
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
    </>
  );
};

const OrderSummary = ({
  tier,
  billing,
  submitting,
  done,
  onConfirm,
  onChangeBilling,
}: {
  tier: Tier;
  billing: Billing;
  submitting: boolean;
  done: boolean;
  onConfirm: () => void;
  onChangeBilling: (next: Billing) => void;
}) => {
  const monthly = tier.priceMonthly ?? 0;
  const annual = tier.priceAnnual ?? 0;
  const headlineMonthly = billing === 'monthly' ? monthly : annual;
  const yearlyTotal = useMemo(
    () => (billing === 'monthly' ? monthly * 12 : annual * 12),
    [billing, monthly, annual],
  );
  const yearlySavings = useMemo(
    () => Math.max(0, (monthly - annual) * 12),
    [monthly, annual],
  );
  const isFree = monthly === 0 && annual === 0;

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center bg-[#24a148] text-white">
          <Sparkles className="h-5 w-5" />
        </div>
        <h3 className="carbon-heading mt-4 text-xl">
          Selection saved — your {tier.name} plan is queued.
        </h3>
        <p className="carbon-body mt-3">
          Payment integration is rolling out next. In the meantime our team will reach out at the
          email on your account within 1 business day to confirm and switch your tier on.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link to="/dashboard" className="carbon-button justify-center">
            Back to workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/tokens" className="carbon-button-ghost justify-center">
            Mint your first API token
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="carbon-label mb-3">Order summary</div>

      {/* Billing toggle (so the user can change without going back) */}
      {!isFree && (
        <div className="mb-5 grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
          {(['monthly', 'annual'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => onChangeBilling(b)}
              className={`px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.32px] transition-colors ${
                billing === b
                  ? 'bg-arclogi-primary text-white'
                  : 'bg-white text-[#161616] hover:bg-[#ececec]'
              }`}
            >
              {b === 'monthly' ? 'Monthly' : 'Annual · save'}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3 border border-[#e0e0e0] bg-white p-4">
        <Row left={`${tier.name} plan`} right={isFree ? 'Free' : `NPR ${formatNpr(headlineMonthly)} /mo`} />
        <Row
          left={billing === 'annual' && !isFree ? 'Billed once a year' : 'Billed monthly'}
          right={isFree ? '—' : `NPR ${formatNpr(yearlyTotal)} /yr`}
        />
        {billing === 'annual' && yearlySavings > 0 && (
          <Row
            left={<span className="text-[#24a148]">Annual saving</span>}
            right={<span className="text-[#24a148]">−NPR {formatNpr(yearlySavings)}</span>}
          />
        )}
        <div className="border-t border-[#e0e0e0] pt-3">
          <Row
            left={<strong className="text-[#161616]">Due today</strong>}
            right={
              <strong className="font-mono text-lg text-[#161616]">
                {isFree ? 'NPR 0' : `NPR ${formatNpr(yearlyTotal)}`}
              </strong>
            }
          />
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
          {billing === 'annual'
            ? 'One charge, twelve months of service.'
            : 'Recurring monthly until you cancel.'}
        </p>
      </div>

      <button
        type="button"
        onClick={onConfirm}
        disabled={submitting}
        className="carbon-button mt-5 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Confirming…
          </>
        ) : (
          <>
            <Wallet className="h-4 w-4" />
            Confirm &amp; activate {tier.name}
          </>
        )}
      </button>

      <p className="mt-3 text-xs leading-5 text-[#6f6f6f]">
        By confirming you agree to the{' '}
        <Link to="/terms" className="text-arclogi-primary underline-offset-4 hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link to="/privacy" className="text-arclogi-primary underline-offset-4 hover:underline">
          Privacy Policy
        </Link>
        . Payment integration (eSewa / Khalti / cards) is rolling out — we'll confirm by email
        and switch your tier on within 1 business day.
      </p>
    </>
  );
};

const Row = ({ left, right }: { left: React.ReactNode; right: React.ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 text-sm text-[#525252]">
    <span>{left}</span>
    <span className="font-mono text-[#161616]">{right}</span>
  </div>
);

const Reassurance = ({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof ShieldCheck;
  title: string;
  body: string;
}) => (
  <div className="bg-white p-5">
    <div className="flex h-9 w-9 items-center justify-center bg-arclogi-primary text-white">
      <Icon className="h-4 w-4" />
    </div>
    <div className="mt-3 text-sm font-semibold text-[#161616]">{title}</div>
    <div className="mt-1 text-xs leading-5 text-[#525252]">{body}</div>
  </div>
);

// Keep the explicit TIERS import alive so tree-shaking doesn't drop the
// shared module when this page is the only consumer (helps the bundle
// stay deterministic across builds).
void TIERS;

export default Checkout;
