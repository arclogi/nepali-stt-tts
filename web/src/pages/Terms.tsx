import { ScrollText, Gavel, AlertOctagon, Activity, Mail, ArrowRight, Shield, Database, Globe, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const heroStats = [
  { value: 'v1.4', label: 'Terms version' },
  { value: new Date().getFullYear().toString(), label: 'Last updated' },
  { value: 'Nepal', label: 'Governing law' },
  { value: '30d', label: 'Notice window' },
];

const obligations = [
  { icon: <ScrollText className="h-5 w-5" />, label: '01', title: 'Acceptable Use', body: 'Use Gunj for legitimate transcription and synthesis. Voice cloning, fraud, impersonation, and politically deceptive synthesis are prohibited.' },
  { icon: <Activity className="h-5 w-5" />, label: '02', title: 'Operational Health', body: 'Respect rate limits, queue ordering, and concurrency caps. Automated abuse, scraping, and load probing are grounds for revocation.' },
  { icon: <Gavel className="h-5 w-5" />, label: '03', title: 'Lawful Inputs', body: 'You confirm you have the right to upload audio and submit text. ArcLogi is not liable for content you do not own or are not licensed to process.' },
  { icon: <AlertOctagon className="h-5 w-5" />, label: '04', title: 'No Warranty', body: 'Models can hallucinate or mistranscribe. Production deployments must include human review where accuracy is critical.' },
];

const tocSections = [
  { id: 'service-usage', label: '01', title: 'Service Usage' },
  { id: 'service-modifications', label: '02', title: 'Modifications' },
  { id: 'liability', label: '03', title: 'Liability' },
  { id: 'account-security', label: '04', title: 'Account Security' },
  { id: 'intellectual-property', label: '05', title: 'IP' },
  { id: 'termination', label: '06', title: 'Termination' },
  { id: 'governing-law', label: '07', title: 'Governing Law' },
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
    body: 'ArcLogi preserves the right to suspend, throttle, or rate-limit access to the API and workspace dashboards for maintenance, capacity protection, or abuse mitigation. Material changes to pricing, quotas, or access posture will be communicated to active accounts at least 30 days before they take effect.',
  },
  {
    id: 'liability',
    label: '03',
    title: 'Liability',
    body: 'Neural transcriptions and synthesized audio may contain confidence distortions, mishearings, or inaccurate prosody. ArcLogi bears no liability for operational damages resulting from transcription inaccuracies, synthesis artifacts, or downstream automation built on top of model output beyond the SLA tier purchased by an enterprise customer.',
  },
  {
    id: 'account-security',
    label: '04',
    title: 'Account Security',
    body: 'You are responsible for safeguarding your credentials, API tokens, and 2FA recovery codes. ArcLogi will never request your password by email. Compromised tokens should be revoked immediately from the workspace settings panel. ArcLogi is not liable for activity originating from credentials you fail to protect.',
  },
  {
    id: 'intellectual-property',
    label: '05',
    title: 'Intellectual Property',
    body: 'The Gunj platform, model weights, training infrastructure, telemetry pipelines, and the ArcLogi name remain the exclusive property of ArcLogi. You retain ownership of audio you upload, text you submit, and synthesized assets generated within your account, subject to the Acceptable Use policy.',
  },
  {
    id: 'termination',
    label: '06',
    title: 'Termination',
    body: 'You may close your account at any time via workspace settings or by emailing support@arclogi.com. ArcLogi may suspend accounts that violate these terms or fail to settle outstanding balances on enterprise plans. Upon termination, your data is retained for 30 days for export, then permanently erased.',
  },
  {
    id: 'governing-law',
    label: '07',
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
                <h2 className="carbon-heading text-3xl md:text-4xl">Seven sections covering usage, liability, and termination.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Read the full policy or jump to the section that applies to your account context.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-3">
            {sections.map((s, i) => {
              const isLast = i === sections.length - 1;
              const mdSpan = sections.length % 2 === 1 && isLast ? 'md:col-span-2' : '';
              const xlSpan = sections.length % 3 !== 0 && isLast ? 'xl:col-span-3' : '';
              const span = [mdSpan, xlSpan].filter(Boolean).join(' ');
              return (
                <article
                  key={s.id}
                  id={s.id}
                  className={`scroll-mt-28 bg-white p-6 md:p-8 ${span}`}
                >
                  <div className="flex items-center justify-between border-b border-[#e0e0e0] pb-3">
                    <div className="font-mono text-sm text-arclogi-primary">Section {s.label}</div>
                    <CheckCircle2 className="h-4 w-4 text-[#24a148]" />
                  </div>
                  <h3 className="mt-4 text-xl font-semibold text-[#161616]">{s.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#525252]">{s.body}</p>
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

          <div className="grid gap-px border border-[#393939] bg-[#393939] md:grid-cols-2 lg:grid-cols-4">
            <a href="mailto:support@arclogi.com" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Mail className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Email Support</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">support@arclogi.com</p>
              </div>
            </a>
            <Link to="/privacy" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Shield className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">Privacy Policy</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Data handling and retention.</p>
              </div>
            </Link>
            <Link to="/api-docs" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Database className="h-5 w-5" /></div>
              <div>
                <h3 className="text-base font-semibold text-white">API Reference</h3>
                <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Endpoints, errors, and quotas.</p>
              </div>
            </Link>
            <Link to="/contact" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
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
