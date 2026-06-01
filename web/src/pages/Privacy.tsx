import { Shield, Database, Eye, Lock, FileText, UserCheck, Globe, Mail, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const heroStats = [
  { value: 'v1.4', label: 'Policy version' },
  { value: new Date().getFullYear().toString(), label: 'Last updated' },
  { value: 'TLS 1.2+', label: 'Transport security' },
  { value: '30d', label: 'Deletion SLA' },
];

const principles = [
  { icon: <Shield className="h-5 w-5" />, label: '01', title: 'Data Minimization', body: 'Only the data needed for transcription, synthesis, telemetry, and account access is stored. Audio is purged the moment results are returned.' },
  { icon: <Lock className="h-5 w-5" />, label: '02', title: 'Encryption In Transit', body: 'All requests to gunj.arclogi.com are TLS 1.2+ secured. Tokens are issued from hashed credentials and never logged in plaintext.' },
  { icon: <Eye className="h-5 w-5" />, label: '03', title: 'No Silent Training', body: 'Audio and text are never used to fine-tune our public models without explicit opt-in through the workspace consent flow.' },
  { icon: <UserCheck className="h-5 w-5" />, label: '04', title: 'User Control', body: 'Export or deletion requests for your account, transcripts, and synthesized assets are honored within 30 days.' },
];

const tocSections = [
  { id: 'data-processing', label: '01', title: 'Data Processing' },
  { id: 'identity-information', label: '02', title: 'Identity Information' },
  { id: 'telemetry', label: '03', title: 'Operational Telemetry' },
  { id: 'cookies', label: '04', title: 'Cookies & Sessions' },
  { id: 'billing-data', label: '05', title: 'Billing Data' },
  { id: 'credit-ledger', label: '06', title: 'Credit Ledger' },
  { id: 'retention', label: '07', title: 'Retention Windows' },
  { id: 'rights', label: '08', title: 'Your Rights' },
];

const sections = [
  {
    id: 'data-processing',
    label: '01',
    title: 'Data Processing',
    body: 'Audio samples uploaded for Speech-to-Text extraction are temporarily retained in the active GPU pool during inference and immediately purged from active memory upon result delivery, unless you explicitly opt in to model fine-tuning. Synthesized TTS audio is generated on demand and is not retained beyond the active session window.',
  },
  {
    id: 'identity-information',
    label: '02',
    title: 'Identity Information',
    body: 'We store your email address, hashed credentials, role assignment, billing tier (starter / builder / scale / enterprise), billing cadence (monthly or annual where applicable), and basic profile preferences to provide service access, enforce rate limits, and route administrative permissions. We never sell, lease, or expose this data to third parties.',
  },
  {
    id: 'telemetry',
    label: '03',
    title: 'Operational Telemetry',
    body: 'We collect anonymized platform telemetry — request counts, queue depth, model latency, hardware utilization — to audit performance and debug regressions. Telemetry payloads contain no audio bodies, transcript text, or user-identifiable content.',
  },
  {
    id: 'cookies',
    label: '04',
    title: 'Cookies & Session State',
    body: 'A first-party session cookie maintains your authenticated session inside the workspace. We do not use third-party advertising cookies, fingerprinting beacons, or cross-site tracking pixels.',
  },
  {
    id: 'billing-data',
    label: '05',
    title: 'Billing & Subscription Data',
    body: 'For paid tiers (Builder, Scale, Enterprise) we record your tier, billing cadence (monthly or annual), subscription start and renewal dates, invoice history (line items, amounts, currency, status), and per-billing-cycle metered usage — ASR minutes consumed and TTS characters consumed — needed to calculate bundle overages and invoices. For Starter accounts we record the NPR 500 signup credit balance, pay-as-you-go debits (ASR minutes and TTS characters per request), and remaining credit. Payment-method data — eSewa / Khalti account identifiers, card last-4 + expiry, bank reference numbers — is held only as much as the law requires for accounting. Full card numbers (PAN), CVV, and bank login credentials are never sent to or stored by ArcLogi; they live with the payment processor (eSewa, Khalti, Stripe). Failed-payment timestamps and grace-window state are kept to drive the 7-day suspension flow described in the Terms.',
  },
  {
    id: 'credit-ledger',
    label: '06',
    title: 'Credit Ledger & API Token Metadata',
    body: 'We keep a per-user usage ledger recording the current billing period\'s ASR minutes consumed and TTS characters consumed (for bundle tracking and overage billing), the period boundaries, and the last-debit timestamp. For Starter accounts the ledger also records the remaining NPR credit balance. For each API token you mint on /tokens we store the display prefix, a SHA-256 hash of the secret (never the plaintext), service scope (asr / tts / both), per-token quota limits (in ASR minutes and TTS characters) and consumed counters, creation + expiry dates, last-used timestamp, and revoked flag. This metadata persists for as long as the token exists; revoked tokens stay in the table for audit but reject all subsequent requests. None of this data is shared with third parties.',
  },
  {
    id: 'retention',
    label: '07',
    title: 'Retention Windows',
    body: 'Account records persist for the lifetime of the account. Audit logs are retained 90 days. Inference job artifacts are retained 24 hours unless flagged for incident review. Subscription and invoice records are retained for 7 years to satisfy local tax-reporting requirements (Nepal IRD § 81). Credit ledger and API-token rows are retained 30 days after account termination, then permanently erased. Deletion requests for personal data are honored within 30 calendar days; tax-mandated billing records remain on file for the statutory period and are excluded from on-demand erasure.',
  },
  {
    id: 'rights',
    label: '08',
    title: 'Your Rights',
    body: 'You may request access, rectification, export, or erasure of your personal data. Email info@arclogi.com from the address registered on the account. We respond within 30 days and confirm completion of the request. Billing records held under tax-reporting obligations (see Retention) cannot be erased ahead of the statutory period, but are otherwise available for export on request.',
  },
];

const Privacy = () => (
  <PageTransition>
    <div className="carbon-page relative overflow-hidden">
      <NeuralGrid />
      <NoiseTexture />

      <section className="relative border-b border-[#e0e0e0] bg-white py-12 md:py-16">
        <div className="carbon-container">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <ScrollReveal y={12} className="lg:col-span-7">
              <div className="mb-6 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                <Shield className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Legal &middot; Privacy</span>
              </div>
              <h1 className="carbon-display text-4xl md:text-5xl">Privacy at Gunj. Built for trust, governed by ArcLogi.</h1>
              <p className="carbon-body mt-6">
                How we process audio, text, account information, and operational telemetry across the Gunj speech intelligence platform.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.08} y={12} className="lg:col-span-5">
              <div className="grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                {heroStats.map((s) => (
                  <div key={s.label} className="bg-white p-5 md:p-6">
                    <div className="font-mono text-2xl font-normal text-[#161616] md:text-3xl">{s.value}</div>
                    <div className="carbon-label mt-2">{s.label}</div>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <section className="carbon-band border-b border-[#e0e0e0] py-6">
        <div className="carbon-container flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="carbon-label">Jump to section</div>
          <nav className="flex flex-wrap gap-2">
            {tocSections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="inline-flex items-center gap-2 border border-[#c6c6c6] bg-white px-3 py-2 text-sm transition-colors hover:bg-arclogi-primary hover:text-white"
              >
                <span className="font-mono text-xs text-arclogi-primary">{s.label}</span>
                <span className="font-medium text-[#161616]">{s.title}</span>
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="bg-white py-12 md:py-16">
        <div className="carbon-container">
          <ScrollReveal y={12}>
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Operating Principles</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Four guarantees that shape how we hold your data.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                These principles guide every engineering decision in the Gunj inference, telemetry, and identity surfaces.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-4">
            {principles.map((tile) => (
              <div key={tile.title} className="carbon-tile bg-[#f4f4f4] p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center bg-white text-arclogi-primary">{tile.icon}</div>
                  <div className="font-mono text-xs uppercase tracking-[0.32px] text-arclogi-primary">{tile.label}</div>
                </div>
                <h3 className="text-xl font-semibold text-[#161616]">{tile.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#525252]">{tile.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="carbon-band py-12 md:py-16">
        <div className="carbon-container">
          <ScrollReveal y={12}>
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Detailed Sections</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Eight sections covering processing, identity, billing data, and your rights.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Read the full policy or jump to the section that applies to your account context.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] xl:grid-cols-3">
            {sections.map((s, i) => {
              // Asymmetric spans: [2,1], [1,1,1], [1,2], [3]
              const xlSpans = [2, 1, 1, 1, 1, 1, 2, 3];
              const xlSpan = xlSpans[i] === 2 ? 'xl:col-span-2' : xlSpans[i] === 3 ? 'xl:col-span-3' : '';
              const paddings = ['p-9 md:p-11', 'p-6 md:p-8', 'p-5 md:p-7', 'p-7 md:p-9', 'p-6 md:p-8', 'p-5 md:p-7', 'p-8 md:p-10', 'p-10 md:p-12'];
              return (
                <article
                  key={s.id}
                  id={s.id}
                  className={`scroll-mt-28 bg-white ${paddings[i] ?? 'p-6 md:p-8'} ${xlSpan}`}
                >
                  <div className="flex items-center justify-between border-b border-[#e0e0e0] pb-3">
                    <div className="font-mono text-sm text-arclogi-primary">Section {s.label}</div>
                    <CheckCircle2 className="h-4 w-4 text-[#24a148]" />
                  </div>
                  <h3 className="mt-4 text-xl font-semibold text-[#0a0a0a]">{s.title}</h3>
                  <p className="carbon-body mt-3 text-sm leading-6">{s.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="carbon-dark py-12 md:py-16">
        <div className="carbon-container">
          <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <div className="carbon-label mb-4 text-[#78a9ff]">Privacy Inquiries</div>
              <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
                Need clarification, an export, or a deletion?
              </h2>
            </div>
            <p className="text-base leading-7 text-[#c6c6c6] md:col-span-5">
              ArcLogi answers every privacy ticket within 30 days. Reach the team directly with your account email and the action you would like us to take.
            </p>
          </div>

          <div className="grid gap-px border border-[#393939] bg-[#393939] lg:grid-cols-12">
            <a href="mailto:info@arclogi.com" className="flex items-start gap-4 bg-[#262626] p-8 transition-colors hover:bg-[#393939] lg:col-span-4">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Mail className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Email Support</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">info@arclogi.com</p>
              </div>
            </a>
            <Link to="/terms" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939] lg:col-span-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><FileText className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Read the Terms</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Service usage and obligations.</p>
              </div>
            </Link>
            <Link to="/api-docs" className="flex items-start gap-4 bg-[#1a1a1a] p-5 transition-colors hover:bg-[#393939] lg:col-span-2">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Database className="h-4 w-4" /></div>
              <div>
                <h3 className="text-sm font-semibold text-white">API Docs</h3>
                <p className="mt-1 text-xs leading-5 text-[#6f6f6f]">Endpoints &amp; quotas.</p>
              </div>
            </Link>
            <Link to="/contact" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939] lg:col-span-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Globe className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Contact ArcLogi</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Direct routes for partnerships.</p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white py-10">
        <div className="carbon-container flex flex-col justify-between gap-4 border-t border-[#e0e0e0] pt-6 md:flex-row md:items-center">
          <div>
            <div className="carbon-label mb-2">Next step</div>
            <h2 className="carbon-heading text-2xl">Open the workspace or read the Terms.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/terms" className="carbon-button-ghost">
              <FileText className="h-4 w-4" />
              Read terms
            </Link>
            <Link to="/dashboard" className="carbon-button">
              Open workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  </PageTransition>
);

export default Privacy;
