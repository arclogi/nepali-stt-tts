import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Upload,
  Waves,
} from 'lucide-react';
import axios from 'axios';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { TIERS, findTier, formatNpr, type Billing } from '../lib/pricing';
import { API_BASE_URL, decodeUserFromToken } from '../utils/config';

// ── Payment method config ────────────────────────────────────────────────────
type PayMethod = 'esewa' | 'khalti' | 'bank';

const PAYMENT_METHODS: { id: PayMethod; label: string; subtitle: string }[] = [
  { id: 'esewa',  label: 'eSewa',          subtitle: 'Scan QR & pay, then submit wallet number + transaction code' },
  { id: 'khalti', label: 'Khalti',         subtitle: 'Pay in Khalti, then submit wallet number + transaction ID' },
  { id: 'bank',   label: 'Bank Transfer',  subtitle: 'Transfer to our account, then submit voucher details' },
];

const ESEWA_INFO  = { name: 'ArcLogi Pvt. Ltd.', phone: '9800000000' };
const KHALTI_INFO = { name: 'ArcLogi Pvt. Ltd.', phone: '9800000000' };
const BANK_INFO   = { bank: 'Nabil Bank', account: '0000000000000', name: 'ArcLogi Pvt. Ltd.' };

// ── Main component ───────────────────────────────────────────────────────────
const Checkout = () => {
  const [params] = useSearchParams();
  const tierParam   = params.get('tier');
  const billingParam = (params.get('billing') ?? 'annual') as Billing;
  const tier = findTier(tierParam);
  const [billing, setBilling] = useState<Billing>(billingParam === 'monthly' ? 'monthly' : 'annual');

  // Decode email from JWT
  const userEmail = (() => {
    const t = localStorage.getItem('arclogi_token');
    if (!t) return '';
    return decodeUserFromToken(t)?.email ?? '';
  })();

  const [method, setMethod]       = useState<PayMethod>('esewa');
  const [fields, setFields]       = useState({
    wallet_number:  '',
    transaction_id: '',
    depositor_name: '',
    voucher_number: '',
    reference_id:   '',
    note:           '',
  });
  const [receipt, setReceipt]     = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone]           = useState(false);
  const [error, setError]         = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  if (!tier || tier.id === 'enterprise') {
    return (
      <PageTransition>
        <div className="carbon-page relative overflow-hidden">
          <NeuralGrid /><NoiseTexture />
          <section className="carbon-container py-16 md:py-24">
            <div className="mx-auto max-w-xl border border-[#e0e0e0] bg-white p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-arclogi-primary" />
              <h1 className="carbon-heading mt-4 text-2xl">
                {tier?.id === 'enterprise' ? 'Enterprise pricing is custom-quoted.' : 'Pick a tier first.'}
              </h1>
              <p className="carbon-body mt-3">
                {tier?.id === 'enterprise'
                  ? 'Contact us for a custom quote tailored to your volume and use case.'
                  : 'We could not find that tier. Head back to the pricing page.'}
              </p>
              <Link to="/pricing" className="carbon-button mt-6 inline-flex">
                <ArrowLeft className="h-4 w-4" /> Back to pricing
              </Link>
            </div>
          </section>
        </div>
      </PageTransition>
    );
  }

  const price =
    billing === 'annual'
      ? (tier.priceAnnual ?? 0) * 12   // total annual charge
      : tier.priceMonthly ?? 0;         // per-month charge

  const f = (k: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields(prev => ({ ...prev, [k]: e.target.value }));

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setReceipt(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const token = localStorage.getItem('arclogi_token');
    if (!token) { setError('Please log in to continue.'); return; }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('tier', tier.id);
      fd.append('billing_cycle', billing);
      fd.append('amount_npr', String(price));
      fd.append('payment_method', method);
      if (fields.wallet_number)  fd.append('wallet_number', fields.wallet_number);
      if (fields.transaction_id) fd.append('transaction_id', fields.transaction_id);
      if (fields.depositor_name) fd.append('depositor_name', fields.depositor_name);
      if (fields.voucher_number) fd.append('voucher_number', fields.voucher_number);
      if (fields.reference_id)   fd.append('reference_id', fields.reference_id);
      if (fields.note)           fd.append('note', fields.note);
      if (receipt)               fd.append('receipt', receipt);

      await axios.post(`${API_BASE_URL}/billing/upgrade-request`, fd, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
      });
      setDone(true);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Submission failed. Please try again.')
        : 'Network error.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Success state ──────────────────────────────────────────────────────────
  if (done) {
    return (
      <PageTransition>
        <div className="carbon-page relative overflow-hidden">
          <NeuralGrid /><NoiseTexture />
          <section className="carbon-container py-20">
            <div className="mx-auto max-w-lg border border-[#e0e0e0] bg-white p-10 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#24a148]" />
              <h1 className="font-sans mt-5 text-2xl font-semibold text-[#000000]">
                Request submitted
              </h1>
              <p className="carbon-body mt-3">
                Your {tier.name} upgrade request is under review. Our team will
                verify your payment and activate your tier within 1 business day.
                A confirmation email will be sent to <strong>{userEmail}</strong>.
              </p>
              <Link to="/dashboard" className="carbon-button mt-8 inline-flex">
                Back to workspace
              </Link>
            </div>
          </section>
        </div>
      </PageTransition>
    );
  }

  // ── Main checkout ──────────────────────────────────────────────────────────
  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid /><NoiseTexture />
        <section className="carbon-container py-10 md:py-14">

          {/* Back link */}
          <Link to="/pricing" className="carbon-label mb-8 inline-flex items-center gap-1.5 text-[#525252] hover:text-arclogi-primary transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to pricing
          </Link>

          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">

            {/* ── Left: payment form ─────────────────────────────────────── */}
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <div className="carbon-label mb-2 text-arclogi-primary">Billing &amp; Conversion</div>
                <h1 className="font-sans text-3xl font-semibold text-[#000000]">
                  Upgrade to {tier.name}
                </h1>
                <p className="carbon-body mt-2">
                  Pay via eSewa, Khalti, or bank transfer — submit once, request locks until admin review.
                </p>
              </div>

              {/* Payment method selector */}
              <div>
                <div className="carbon-label mb-3">Choose payment method</div>
                <div className="grid gap-px bg-[#e0e0e0] border border-[#e0e0e0] sm:grid-cols-3">
                  {PAYMENT_METHODS.map(pm => (
                    <button
                      key={pm.id} type="button"
                      onClick={() => setMethod(pm.id)}
                      className={`flex flex-col gap-1 p-4 text-left transition-colors ${
                        method === pm.id
                          ? 'bg-arclogi-primary text-white'
                          : 'bg-white text-[#161616] hover:bg-[#f4f4f4]'
                      }`}
                    >
                      <span className="text-sm font-semibold">{pm.label}</span>
                      <span className={`text-[11px] leading-4 ${method === pm.id ? 'text-white/70' : 'text-[#6f6f6f]'}`}>
                        {pm.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* QR + instructions */}
              {(method === 'esewa' || method === 'khalti') && (
                <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-6">
                  <div className="flex flex-col sm:flex-row gap-6 items-start">
                    {/* QR placeholder */}
                    <div className="shrink-0 w-36 h-36 border-2 border-[#e0e0e0] bg-white flex flex-col items-center justify-center">
                      <img
                        src={`/${method}-qr.png`}
                        alt={`${method} QR`}
                        className="w-full h-full object-contain p-2"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                      <span className="font-mono text-[9px] text-[#8d8d8d] uppercase tracking-widest mt-1">
                        {method === 'esewa' ? 'eSewa QR' : 'Khalti QR'}
                      </span>
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="font-sans text-base font-semibold text-[#000000]">
                        {method === 'esewa' ? ESEWA_INFO.name : KHALTI_INFO.name}
                      </div>
                      <div className="font-mono text-lg font-semibold text-arclogi-primary">
                        {method === 'esewa' ? ESEWA_INFO.phone : KHALTI_INFO.phone}
                      </div>
                      <div className="space-y-1.5 pt-2">
                        {[
                          `Scan QR & send NPR ${formatNpr(price)}`,
                          'Fill the details in the form below',
                          'Submit for admin review',
                        ].map((step, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-[#161616]">
                            <span className="font-mono text-[10px] font-semibold text-arclogi-primary mt-0.5 shrink-0">
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            {step}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {method === 'bank' && (
                <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-6">
                  <div className="font-sans text-base font-semibold text-[#000000] mb-3">Bank Details</div>
                  <div className="space-y-2 font-mono text-sm text-[#161616]">
                    <div className="flex justify-between"><span className="text-[#8d8d8d]">Bank</span><span>{BANK_INFO.bank}</span></div>
                    <div className="flex justify-between"><span className="text-[#8d8d8d]">Account</span><span>{BANK_INFO.account}</span></div>
                    <div className="flex justify-between"><span className="text-[#8d8d8d]">Name</span><span>{BANK_INFO.name}</span></div>
                    <div className="flex justify-between border-t border-[#e0e0e0] pt-2 font-semibold text-arclogi-primary">
                      <span>Amount</span><span>NPR {formatNpr(price)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Screenshot upload */}
              <div>
                <div className="carbon-label mb-2">Upload {method === 'bank' ? 'voucher' : 'receipt'} screenshot</div>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-3 border border-dashed border-[#c6c6c6] bg-white p-4 cursor-pointer hover:border-arclogi-primary hover:bg-[#f4f4f4] transition-colors"
                >
                  <Upload className="h-5 w-5 shrink-0 text-[#525252]" />
                  <span className="text-sm text-[#525252]">
                    {receipt ? receipt.name : 'Choose receipt screenshot…'}
                  </span>
                </div>
                <input ref={fileRef} type="file" accept="image/*,.pdf" className="hidden" onChange={handleReceiptChange} />
              </div>

              {/* Form fields */}
              <div className="space-y-4">
                {/* Billing email (read-only from JWT) */}
                <Field label="Billing email" value={userEmail} readOnly />

                {(method === 'esewa' || method === 'khalti') && (
                  <>
                    <Field
                      label={`${method === 'esewa' ? 'eSewa' : 'Khalti'} wallet mobile number`}
                      placeholder="98XXXXXXXX"
                      value={fields.wallet_number}
                      onChange={f('wallet_number')}
                      required
                    />
                    <Field
                      label="Transaction UUID or code"
                      placeholder="e.g. 240508-101430"
                      value={fields.transaction_id}
                      onChange={f('transaction_id')}
                      required
                    />
                  </>
                )}

                {method === 'bank' && (
                  <>
                    <Field
                      label="Depositor name"
                      placeholder="Name on bank slip"
                      value={fields.depositor_name}
                      onChange={f('depositor_name')}
                      required
                    />
                    <Field
                      label="Voucher / reference number"
                      placeholder="From your bank receipt"
                      value={fields.voucher_number}
                      onChange={f('voucher_number')}
                      required
                    />
                  </>
                )}

                <Field
                  label="Reference ID (optional)"
                  placeholder="Merchant or receipt reference if you have it"
                  value={fields.reference_id}
                  onChange={f('reference_id')}
                />

                <div>
                  <label className="carbon-label mb-1.5 block">Verification note (optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Anything that helps our team verify this payment faster"
                    value={fields.note}
                    onChange={f('note')}
                    className="w-full border border-[#c6c6c6] bg-white px-4 py-2.5 text-sm text-[#161616] focus:border-arclogi-primary focus:outline-none resize-none"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 border border-[#da1e28] bg-[#fff1f1] p-3 text-sm text-[#a2191f]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="carbon-button w-full justify-center disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />Submitting…</>
                ) : (
                  <>
                    <Waves className="h-4 w-4" />
                    Submit {method === 'esewa' ? 'eSewa' : method === 'khalti' ? 'Khalti' : 'Bank'} Payment
                  </>
                )}
              </button>

              <p className="text-xs leading-5 text-[#6f6f6f]">
                By submitting you agree to our{' '}
                <Link to="/terms" className="text-arclogi-primary hover:underline underline-offset-4">Terms</Link>
                {' '}and{' '}
                <Link to="/privacy" className="text-arclogi-primary hover:underline underline-offset-4">Privacy Policy</Link>.
                Your tier will be activated within 1 business day after verification.
              </p>
            </form>

            {/* ── Right: order summary ───────────────────────────────────── */}
            <div className="space-y-4">
              <div className="border border-[#e0e0e0] bg-white p-6">
                <div className="carbon-label mb-4">Order summary</div>

                {/* Billing cycle toggle */}
                {tier.priceMonthly !== null && tier.priceAnnual !== null && tier.priceMonthly > 0 && (
                  <div className="mb-4 flex gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                    <button
                      type="button"
                      onClick={() => setBilling('monthly')}
                      className={`flex-1 py-2 text-xs font-semibold uppercase tracking-widest transition-colors ${
                        billing === 'monthly' ? 'bg-[#161616] text-white' : 'bg-white text-[#525252] hover:bg-[#f4f4f4]'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBilling('annual')}
                      className={`flex-1 py-2 text-xs font-semibold uppercase tracking-widest transition-colors ${
                        billing === 'annual' ? 'bg-arclogi-primary text-white' : 'bg-white text-[#525252] hover:bg-[#f4f4f4]'
                      }`}
                    >
                      Annual
                      {tier.priceAnnual < tier.priceMonthly && (
                        <span className={`ml-1.5 text-[9px] ${billing === 'annual' ? 'text-white/70' : 'text-[#24a148]'}`}>
                          save {Math.round((1 - tier.priceAnnual / tier.priceMonthly) * 100)}%
                        </span>
                      )}
                    </button>
                  </div>
                )}

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-sans text-lg font-semibold text-[#000000]">{tier.name}</div>
                    <div className="carbon-body text-xs mt-0.5">{billing === 'annual' ? 'Annual plan · billed once' : 'Monthly plan'}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xl font-semibold text-[#000000]">NPR {formatNpr(price)}</div>
                    <div className="carbon-label mt-0.5">/{billing === 'annual' ? 'year' : 'month'}</div>
                  </div>
                </div>

                {billing === 'annual' && tier.priceAnnual !== null && (
                  <div className="mt-2 font-mono text-[11px] text-[#525252]">
                    NPR {formatNpr(tier.priceAnnual as number)} / month equivalent
                  </div>
                )}

                {tier.features && (
                  <ul className="mt-5 space-y-2 border-t border-[#e0e0e0] pt-4">
                    {tier.features.slice(0, 5).map((feat) => (
                      <li key={feat.label} className="flex items-start gap-2 text-xs text-[#161616]">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#24a148] mt-0.5" />
                        {feat.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Reassurance */}
              <div className="grid gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                {[
                  { Icon: ShieldCheck, title: 'Verified review', body: 'Every payment is manually reviewed by our team before activation.' },
                  { Icon: BadgeCheck, title: '1-day activation', body: 'Tier goes live within one business day of approval.' },
                  { Icon: Building2, title: 'Nepal-native', body: 'eSewa, Khalti, and bank transfer — no card required.' },
                ].map(({ Icon, title, body }) => (
                  <div key={title} className="bg-white p-4 flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-arclogi-primary text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#161616]">{title}</div>
                      <div className="mt-0.5 text-xs leading-5 text-[#525252]">{body}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

// ── Reusable field ────────────────────────────────────────────────────────────
const Field = ({
  label, value, onChange, placeholder, required, readOnly,
}: {
  label: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
}) => (
  <div>
    <label className="carbon-label mb-1.5 block">{label}</label>
    <input
      type="text"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      readOnly={readOnly}
      className={`w-full border px-4 py-2.5 text-sm focus:outline-none focus:border-arclogi-primary ${
        readOnly
          ? 'border-[#e0e0e0] bg-[#f4f4f4] text-[#525252] cursor-default'
          : 'border-[#c6c6c6] bg-white text-[#161616]'
      }`}
    />
  </div>
);

void TIERS;
export default Checkout;
