import { ScrollText, Gavel, AlertOctagon, Activity, Layers, Mail, ArrowRight, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const obligations = [
  {
    icon: <ScrollText className="h-5 w-5" />,
    label: '01',
    title: 'Acceptable Use',
    body: 'Use Gunj for legitimate transcription and synthesis. Voice cloning, fraud, impersonation, and politically deceptive synthesis are prohibited.',
  },
  {
    icon: <Activity className="h-5 w-5" />,
    label: '02',
    title: 'Operational Health',
    body: 'Respect rate limits, queue ordering, and concurrency caps. Automated abuse, scraping, and load probing are grounds for revocation.',
  },
  {
    icon: <Gavel className="h-5 w-5" />,
    label: '03',
    title: 'Lawful Inputs',
    body: 'You confirm you have the right to upload audio and submit text. ArcLogi is not liable for content you do not own or are not licensed to process.',
  },
  {
    icon: <AlertOctagon className="h-5 w-5" />,
    label: '04',
    title: 'No Warranty',
    body: 'Models can hallucinate, mistranscribe, or output imperfect prosody. Production deployments must include a human review layer where accuracy is critical.',
  },
];

const sections = [
  {
    id: 'service-usage',
    label: 'Section 01',
    title: 'Service Usage Guidelines',
    body: 'You agree not to use the Text-to-Speech (TTS) models to generate deceptive, harmful, or maliciously cloned audio intended to defraud or impersonate individuals without authorization. You agree not to use the Speech-to-Text (ASR) models to process audio you have not been licensed to transcribe. Violations result in immediate suspension and may be reported to relevant authorities.',
  },
  {
    id: 'service-modifications',
    label: 'Section 02',
    title: 'Service Modifications',
    body: 'ArcLogi preserves the right to suspend, throttle, or rate-limit access to the API and workspace dashboards for maintenance, capacity protection, or abuse mitigation. Material changes to pricing, quotas, or access posture will be communicated to active accounts at least 30 days before they take effect.',
  },
  {
    id: 'liability',
    label: 'Section 03',
    title: 'Liability',
    body: 'Neural transcriptions and synthesized audio may contain confidence distortions, mishearings, or inaccurate prosody. ArcLogi bears no liability for operational damages resulting from transcription inaccuracies, synthesis artifacts, downstream automation built on top of model output, or service interruption beyond the SLA tier purchased by an enterprise customer.',
  },
  {
    id: 'account-security',
    label: 'Section 04',
    title: 'Account Security',
    body: 'You are responsible for safeguarding your credentials, API tokens, and 2FA recovery codes. ArcLogi will never request your password by email. Compromised tokens should be revoked immediately from the workspace settings panel. ArcLogi is not liable for activity originating from credentials you fail to protect.',
  },
  {
    id: 'intellectual-property',
    label: 'Section 05',
    title: 'Intellectual Property',
    body: 'The Gunj platform, model weights, training infrastructure, telemetry pipelines, and the ArcLogi name remain the exclusive property of ArcLogi. You retain ownership of audio you upload, text you submit, and synthesized assets generated within your account, subject to the Acceptable Use policy.',
  },
  {
    id: 'termination',
    label: 'Section 06',
    title: 'Termination',
    body: 'You may close your account at any time via the workspace settings or by emailing support@arclogi.com. ArcLogi may suspend or terminate accounts that violate these terms, abuse the platform, or fail to settle outstanding balances on enterprise plans. Upon termination, your data is retained for 30 days for export, then permanently erased.',
  },
  {
    id: 'governing-law',
    label: 'Section 07',
    title: 'Governing Law',
    body: 'These terms are governed by the laws of Nepal. Disputes will be resolved through good-faith negotiation, then binding arbitration in Lalitpur, Bagmati, before any litigation is initiated. Enterprise contracts may stipulate alternative jurisdiction and arbitration venues.',
  },
];

const Terms = () => (
  <PageTransition>
    <div className="carbon-page relative overflow-hidden">
      <NeuralGrid />
      <NoiseTexture />

      <section className="relative border-b border-[#e0e0e0] bg-white py-16 md:py-20">
        <div className="carbon-container grid gap-10 lg:grid-cols-12 lg:items-end">
          <ScrollReveal y={12} className="lg:col-span-7">
            <div className="max-w-[920px]">
              <div className="mb-4 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                <ScrollText className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Legal &middot; Terms of Service</span>
              </div>
              <h1 className="carbon-display text-4xl md:text-6xl">
                Terms governing access to Gunj and the ArcLogi speech platform.
              </h1>
              <p className="carbon-body carbon-readable mt-6">
                The contractual obligations between ArcLogi and accounts using the Gunj ASR, TTS, telemetry, and command surfaces.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.1} y={12} className="lg:col-span-5">
            <div className="carbon-card">
              <div className="grid grid-cols-2 border-b border-[#e0e0e0]">
                <div className="border-r border-[#e0e0e0] p-6">
                  <div className="font-mono text-3xl font-normal text-[#161616]">v1.4</div>
                  <div className="carbon-label mt-2">Terms version</div>
                </div>
                <div className="p-6">
                  <div className="font-mono text-3xl font-normal text-[#161616]">{new Date().getFullYear()}</div>
                  <div className="carbon-label mt-2">Last updated</div>
                </div>
              </div>
              <div className="p-6">
                <div className="carbon-label mb-3">Coverage Surface</div>
                <div className="space-y-3 font-mono text-sm text-[#525252]">
                  <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>Public workspace</span><span className="text-[#24a148]">covered</span></div>
                  <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>API endpoints</span><span className="text-[#24a148]">covered</span></div>
                  <div className="flex justify-between"><span>Command deck</span><span className="text-arclogi-primary">covered</span></div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="carbon-band py-12 md:py-16">
        <div className="carbon-container">
          <div className="mb-8 grid gap-4 md:grid-cols-12">
            <div className="md:col-span-7">
              <div className="carbon-label mb-3">User Obligations</div>
              <h2 className="carbon-heading text-3xl md:text-4xl">Four obligations every Gunj account agrees to.</h2>
            </div>
            <p className="carbon-body md:col-span-5">
              By accessing the workspace or any API endpoint you confirm you understand and accept the operational obligations below.
            </p>
          </div>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-4">
            {obligations.map((tile) => (
              <div key={tile.title} className="carbon-tile bg-[#f4f4f4] p-6">
                <div className="mb-6 flex h-10 w-10 items-center justify-center bg-white text-arclogi-primary">{tile.icon}</div>
                <div className="carbon-label text-arclogi-primary">{tile.label}</div>
                <h3 className="mt-3 text-xl font-semibold text-[#161616]">{tile.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#525252]">{tile.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-12 md:py-16">
        <div className="carbon-container grid gap-10 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="sticky top-28 border border-[#e0e0e0] bg-[#f4f4f4] p-6">
              <div className="carbon-label mb-4">On this page</div>
              <nav className="space-y-3 font-mono text-sm">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="flex justify-between border-b border-[#e0e0e0] pb-2 text-[#525252] transition-colors hover:text-arclogi-primary"
                  >
                    <span>{section.title}</span>
                    <span className="text-arclogi-primary">{section.label.replace('Section ', '')}</span>
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="lg:col-span-8">
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
              {sections.map((section) => (
                <article key={section.id} id={section.id} className="bg-white p-6 md:p-8 scroll-mt-28">
                  <div className="font-mono text-sm text-arclogi-primary">{section.label}</div>
                  <h3 className="mt-4 text-2xl font-semibold text-[#161616]">{section.title}</h3>
                  <p className="mt-4 text-base leading-7 text-[#525252]">{section.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="carbon-dark py-12 md:py-16">
        <div className="carbon-container grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="carbon-label mb-4 text-[#78a9ff]">Questions or Disputes</div>
            <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
              Reach ArcLogi before escalating any operational dispute.
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-7 text-[#c6c6c6]">
              Most concerns resolve through direct support. Please contact us before pursuing arbitration so the team can investigate logs and route your account to the right specialist.
            </p>
          </div>
          <div className="grid gap-px border border-[#393939] bg-[#393939] sm:grid-cols-2 lg:col-span-5">
            <a href="mailto:support@arclogi.com" className="bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="mb-5 flex h-10 w-10 items-center justify-center bg-[#393939] text-[#78a9ff]">
                <Mail className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">Email Support</h3>
              <p className="mt-3 text-sm leading-6 text-[#c6c6c6]">support@arclogi.com</p>
            </a>
            <Link to="/privacy" className="bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="mb-5 flex h-10 w-10 items-center justify-center bg-[#393939] text-[#78a9ff]">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">Privacy Policy</h3>
              <p className="mt-3 text-sm leading-6 text-[#c6c6c6]">How we hold your data and process consent.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 md:py-16">
        <div className="carbon-container flex flex-col justify-between gap-6 border-t border-[#e0e0e0] pt-8 md:flex-row md:items-center">
          <div>
            <div className="carbon-label mb-2">Next step</div>
            <h2 className="carbon-heading text-2xl">Read the API reference or open the workspace.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/api-docs" className="carbon-button-ghost">
              <Layers className="h-4 w-4" />
              API documentation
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

export default Terms;
