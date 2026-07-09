import { ScrollText, Gavel, AlertOctagon, Activity, Mail, ArrowRight, Shield, Database, Globe, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const heroStats = [
  { value: 'v1.6', label: 'Terms version' },
  { value: new Date().getFullYear().toString(), label: 'Last updated' },
  { value: 'Nepal', label: 'Governing law' },
  { value: 'NPR', label: 'Billing currency' },
];

const obligations = [
  { icon: <ScrollText className="h-5 w-5" />, label: '01', title: 'Acceptable Use', body: 'Use Gunj for legitimate transcription and synthesis. Voice cloning, fraud, impersonation, and politically deceptive synthesis are prohibited.' },
  { icon: <Activity className="h-5 w-5" />, label: '02', title: 'Operational Health', body: 'Respect rate limits, monthly usage bundles, concurrency caps, and per-token quotas. Automated abuse, scraping, and load probing are grounds for revocation.' },
  { icon: <Gavel className="h-5 w-5" />, label: '03', title: 'Lawful Inputs', body: 'You confirm you have the right to upload audio and submit text. ArcLogi is not liable for content you do not own or are not licensed to process.' },
  { icon: <AlertOctagon className="h-5 w-5" />, label: '04', title: 'No Warranty', body: 'Models can hallucinate or mistranscribe. Production deployments must include human review where accuracy is critical.' },
];

const tocSections = [
  { id: 'service-usage', label: '01', title: 'Service Usage' },
  { id: 'service-modifications', label: '02', title: 'Modifications' },
  { id: 'billing', label: '03', title: 'Billing & Refunds' },
  { id: 'credits-quotas', label: '04', title: 'Credits & Quotas' },
  { id: 'liability', label: '05', title: 'Liability' },
  { id: 'account-security', label: '06', title: 'Account Security' },
  { id: 'intellectual-property', label: '07', title: 'IP' },
  { id: 'termination', label: '08', title: 'Termination' },
  { id: 'governing-law', label: '09', title: 'Governing Law' },
];

const sections = [
  {
    id: 'service-usage',
    label: '01',
    title: 'Service Usage Guidelines',
    body: 'You agree not to use the Text-to-Speech (TTS) models to generate deceptive, harmful, or maliciously cloned audio intended to defraud or impersonate individuals without authorization. You agree not to use the Speech-to-Text (ASR) models to process audio you have not been licensed to transcribe. Violations result in immediate suspension and may be reported to relevant authorities.',
  },
  {
    id: 'service-modifications',
    label: '02',
    title: 'Service Modifications',
    body: 'ArcLogi preserves the right to suspend, throttle, or rate-limit access to the API and workspace dashboards for maintenance, capacity protection, or abuse mitigation. Material changes to pricing, monthly usage bundles, pay-as-you-go rates, concurrency caps, or access posture will be communicated to active accounts at least 30 days before they take effect. Existing annual subscribers keep their original price for the remainder of their pre-paid term.',
  },
  {
    id: 'billing',
    label: '03',
    title: 'Billing, Subscriptions & Refunds',
    body: 'Gunj offers four billing tiers — Starter (pay-as-you-go, NPR 500 free credit on signup), Builder (NPR 4,500/month or NPR 46,800/year, effective NPR 3,900/month), Scale (NPR 24,000/month or NPR 249,600/year, effective NPR 20,800/month), and Enterprise (custom-quoted). All prices are in Nepalese Rupees; international invoicing in USD is available on request. Starter accounts are billed at pay-as-you-go rates — NPR 1.50 per ASR minute (rounded up per second after voice-activity-detection trimming) and NPR 0.60 per 1,000 TTS characters — against the NPR 500 signup credit and any subsequently purchased credit. Builder and Scale subscriptions include a monthly usage bundle (detailed in §04); overages above the monthly bundle cap are billed at the Starter pay-as-you-go rates. Accepted payment methods include eSewa, Khalti, direct bank transfer (NIBL, NMB, Standard Chartered NP), and international cards. Monthly subscriptions renew automatically at the start of each calendar month until you cancel; cancellations stop renewal at the next cycle, with no further charges. Annual subscriptions pre-pay 12 months at the discounted rate; if you cancel mid-term, the unused full months are refunded pro-rata, less a 5% administrative fee. Failed payments trigger a 7-day grace window before service is suspended; you can settle the balance from the workspace at any time. Enterprise customers are invoiced on the schedule set out in their signed order form (typically quarterly or annually).',
  },
  {
    id: 'credits-quotas',
    label: '04',
    title: 'Credits, Quotas & Fair Use',
    body: 'Workspace usage is metered by the minute (ASR) and by the character (TTS). Starter accounts are billed at pay-as-you-go rates (NPR 1.50/min ASR, NPR 0.60/1,000 chars TTS) against an NPR 500 free credit granted on signup, with no monthly commitment. Builder includes 3,000 ASR minutes and 5 million TTS characters per calendar month. Scale includes 20,000 ASR minutes and 50 million TTS characters per calendar month. Both paid bundles reset at the start of each billing cycle; overages above the monthly cap are charged at Starter pay-as-you-go rates. Enterprise grants are sized per the signed contract. Concurrency caps are 2 concurrent jobs (Starter), 5 (Builder), 20 ASR / 10 TTS (Scale), and custom (Enterprise). Result retention windows are 7 days (Starter), 30 days (Builder), 90 days (Scale), and contractually defined (Enterprise). Anonymous (unauthenticated) callers are limited to 1 ASR call and 1 TTS call per source IP per 24 hours, regardless of tier. Exhausting your monthly bundle or API token quota returns HTTP 429 with the next reset date in the response body. API tokens minted on the /tokens workspace page carry their own quota (in ASR minutes and TTS characters) that you choose at creation, and tokens may only be used from your own server-side code — not inside the Gunj workspace. Repeated systematic abuse of the anonymous quota — including IP rotation to evade the per-IP limit — is a violation of these terms and may result in account-wide blocks.',
  },
  {
    id: 'liability',
    label: '05',
    title: 'Liability',
    body: 'Neural transcriptions and synthesized audio may contain confidence distortions, mishearings, or inaccurate prosody. ArcLogi bears no liability for operational damages resulting from transcription inaccuracies, synthesis artifacts, or downstream automation built on top of model output beyond the SLA tier purchased by an enterprise customer. Free and Starter tiers carry no uptime SLA. Builder and Scale carry the published uptime targets; Enterprise terms supersede these where they conflict.',
  },
  {
    id: 'account-security',
    label: '06',
    title: 'Account Security',
    body: 'You are responsible for safeguarding your credentials, API tokens, and 2FA recovery codes. ArcLogi will never request your password by email. Compromised tokens should be revoked immediately from the /tokens workspace page (a revoked token returns 401 within seconds and cannot be regenerated — mint a new one instead). ArcLogi is not liable for activity originating from credentials you fail to protect; quota consumed by a leaked API token is debited against the token\'s quota and is not refunded.',
  },
  {
    id: 'intellectual-property',
    label: '07',
    title: 'Intellectual Property',
    body: 'The Gunj platform, model weights, training infrastructure, telemetry pipelines, and the ArcLogi name remain the exclusive property of ArcLogi. You retain ownership of audio you upload, text you submit, and synthesized assets generated within your account, subject to the Acceptable Use policy.',
  },
  {
    id: 'termination',
    label: '08',
    title: 'Termination',
    body: 'You may close your account at any time via workspace settings or by emailing info@arclogi.com. Monthly subscriptions stop billing at the next renewal; annual subscriptions are refunded pro-rata for unused full months (less the 5% administrative fee). ArcLogi may suspend accounts that violate these terms or fail to settle outstanding balances after the 7-day grace window. Upon termination, your account record, transcripts, audit logs, API tokens, and credit ledger are retained for 30 days for export, then permanently erased. Unused workspace credits are non-transferable and are forfeit at termination.',
  },
  {
    id: 'governing-law',
    label: '09',
    title: 'Governing Law',
    body: 'These terms are governed by the laws of Nepal. Disputes will be resolved through good-faith negotiation, then binding arbitration in Lalitpur, Bagmati, before any litigation is initiated. Enterprise contracts may stipulate alternative jurisdiction and arbitration venues.',
  },
];

const Terms = () => (
  <PageTransition>
    <div className="carbon-page relative overflow-hidden">
      <NeuralGrid />
      <NoiseTexture />

      <section className="relative border-b border-[#e0e0e0] bg-white py-12 md:py-16">
        <div className="carbon-container">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <ScrollReveal y={12} className="lg:col-span-7">
              <div className="mb-6 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                <ScrollText className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Legal &middot; Terms of Service</span>
              </div>
              <h1 className="carbon-display text-4xl md:text-5xl">Terms governing access to Gunj and the ArcLogi speech platform.</h1>
              <p className="carbon-body mt-6">
                The contractual obligations between ArcLogi and accounts using the Gunj ASR, TTS, telemetry, and command surfaces.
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
                <div className="carbon-label mb-3">User Obligations</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Four obligations every Gunj account agrees to.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                By accessing the workspace or any API endpoint you confirm you understand and accept the operational obligations below.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-4">
            {obligations.map((tile) => (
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
                <h2 className="carbon-heading text-3xl md:text-4xl">Nine sections covering usage, billing, credits, liability, and termination.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Read the full policy or jump to the section that applies to your account context.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] xl:grid-cols-3">
            {sections.map((s, i) => {
              // Asymmetric spans: row pattern [2,1], [1,1,1], [2,1], [2,1]
              const xlSpans = [2, 1, 1, 1, 1, 2, 1, 2, 1];
              const xlSpan = xlSpans[i] === 2 ? 'xl:col-span-2' : xlSpans[i] === 3 ? 'xl:col-span-3' : '';
              // Vary padding for visual rhythm
              const paddings = ['p-8 md:p-10', 'p-6 md:p-8', 'p-5 md:p-7', 'p-7 md:p-9', 'p-6 md:p-8', 'p-8 md:p-10', 'p-5 md:p-7', 'p-9 md:p-11', 'p-6 md:p-8'];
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
              <div className="carbon-label mb-4 text-[#78a9ff]">Questions or Disputes</div>
              <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
                Reach ArcLogi before escalating any operational dispute.
              </h2>
            </div>
            <p className="text-base leading-7 text-[#c6c6c6] md:col-span-5">
              Most concerns resolve through direct support. Please contact us before pursuing arbitration so the team can investigate logs and route your account to the right specialist.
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
            <Link to="/privacy" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939] lg:col-span-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Shield className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Privacy Policy</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Data handling and retention.</p>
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
            <h2 className="carbon-heading text-2xl">Open the workspace.</h2>
          </div>
          <Link to="/dashboard" className="carbon-button">
            Open workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  </PageTransition>
);

export default Terms;
