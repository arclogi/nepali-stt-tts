import { Shield, Database, Eye, Lock, FileText, UserCheck, Globe, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const principles = [
  {
    icon: <Shield className="h-5 w-5" />,
    label: '01',
    title: 'Data Minimization',
    body: 'Only the data needed for transcription, synthesis, telemetry, and account access is stored. Audio uploads are purged from inference memory the moment results are returned.',
  },
  {
    icon: <Lock className="h-5 w-5" />,
    label: '02',
    title: 'Encryption In Transit',
    body: 'All requests to gunj.arclogi.com are TLS 1.2+ secured. Tokens are issued through hashed credentials and never logged in plaintext.',
  },
  {
    icon: <Eye className="h-5 w-5" />,
    label: '03',
    title: 'No Silent Training',
    body: 'Your audio and text are not used to fine-tune our public models unless you explicitly opt in through the workspace consent flow.',
  },
  {
    icon: <UserCheck className="h-5 w-5" />,
    label: '04',
    title: 'User Control',
    body: 'You can request export or deletion of your account, transcripts, and synthesized assets at any time via support@arclogi.com.',
  },
];

const sections = [
  {
    id: 'data-processing',
    label: 'Section 01',
    title: 'Data Processing',
    body: 'Audio samples uploaded for Speech-to-Text extraction are temporarily retained in the active GPU pool during inference and immediately purged from active memory upon result delivery, unless you explicitly opt in to model fine-tuning. Synthesized TTS audio is generated on demand and is not retained beyond the active session window.',
  },
  {
    id: 'identity-information',
    label: 'Section 02',
    title: 'Identity Information',
    body: 'We store your email address, hashed credentials, role assignment, and basic profile preferences to provide service access, enforce rate limits, and route administrative permissions. We never sell, lease, or expose this data to third parties.',
  },
  {
    id: 'telemetry',
    label: 'Section 03',
    title: 'Operational Telemetry',
    body: 'We collect anonymized platform telemetry — request counts, queue depth, model latency, hardware utilization — to audit system performance and debug regressions. Telemetry payloads do not contain audio bodies, transcript text, or user-identifiable content.',
  },
  {
    id: 'cookies',
    label: 'Section 04',
    title: 'Cookies & Session State',
    body: 'A first-party session cookie maintains your authenticated session inside the workspace. We do not use third-party advertising cookies, fingerprinting beacons, or cross-site tracking pixels.',
  },
  {
    id: 'retention',
    label: 'Section 05',
    title: 'Retention Windows',
    body: 'Account records persist for the lifetime of the account. Audit logs are retained for 90 days. Inference job artifacts are retained for 24 hours unless flagged for incident review. Deletion requests are honored within 30 calendar days.',
  },
  {
    id: 'rights',
    label: 'Section 06',
    title: 'Your Rights',
    body: 'You may request access, rectification, export, or erasure of your personal data. Direct requests to support@arclogi.com with the registered email on the account. We will respond within 30 days and confirm completion of the request.',
  },
];

const Privacy = () => (
  <PageTransition>
    <div className="carbon-page relative overflow-hidden">
      <NeuralGrid />
      <NoiseTexture />

      <section className="relative border-b border-[#e0e0e0] bg-white py-16 md:py-20">
        <div className="carbon-container grid gap-10 lg:grid-cols-12 lg:items-end">
          <ScrollReveal y={12} className="lg:col-span-7">
            <div className="max-w-[920px]">
              <div className="mb-4 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                <Shield className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Legal &middot; Privacy</span>
              </div>
              <h1 className="carbon-display text-4xl md:text-6xl">
                Privacy at Gunj. Built for trust, governed by ArcLogi.
              </h1>
              <p className="carbon-body carbon-readable mt-6">
                How we process audio, text, account information, and operational telemetry across the Gunj speech intelligence platform.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.1} y={12} className="lg:col-span-5">
            <div className="carbon-card">
              <div className="grid grid-cols-2 border-b border-[#e0e0e0]">
                <div className="border-r border-[#e0e0e0] p-6">
                  <div className="font-mono text-3xl font-normal text-[#161616]">v1.2</div>
                  <div className="carbon-label mt-2">Policy version</div>
                </div>
                <div className="p-6">
                  <div className="font-mono text-3xl font-normal text-[#161616]">{new Date().getFullYear()}</div>
                  <div className="carbon-label mt-2">Last updated</div>
                </div>
              </div>
              <div className="p-6">
                <div className="carbon-label mb-3">Compliance Posture</div>
                <div className="space-y-3 font-mono text-sm text-[#525252]">
                  <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>TLS 1.2+ in transit</span><span className="text-[#24a148]">enforced</span></div>
                  <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>Audio retention</span><span className="text-[#24a148]">ephemeral</span></div>
                  <div className="flex justify-between"><span>Data sale</span><span className="text-arclogi-primary">never</span></div>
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
              <div className="carbon-label mb-3">Operating Principles</div>
              <h2 className="carbon-heading text-3xl md:text-4xl">Four guarantees that shape how we hold your data.</h2>
            </div>
            <p className="carbon-body md:col-span-5">
              These principles guide every engineering decision in the Gunj inference, telemetry, and identity surfaces.
            </p>
          </div>

          <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-4">
            {principles.map((tile) => (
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
            <div className="carbon-label mb-4 text-[#78a9ff]">Privacy Inquiries</div>
            <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
              Need clarification, an export, or a deletion request?
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-7 text-[#c6c6c6]">
              ArcLogi answers every privacy ticket within 30 days. Reach the team directly with your account email and the action you would like us to take.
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
            <Link to="/terms" className="bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
              <div className="mb-5 flex h-10 w-10 items-center justify-center bg-[#393939] text-[#78a9ff]">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-white">Read the Terms</h3>
              <p className="mt-3 text-sm leading-6 text-[#c6c6c6]">Service usage and operational obligations.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 md:py-16">
        <div className="carbon-container flex flex-col justify-between gap-6 border-t border-[#e0e0e0] pt-8 md:flex-row md:items-center">
          <div>
            <div className="carbon-label mb-2">Reference</div>
            <h2 className="carbon-heading text-2xl">More about ArcLogi and Gunj.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/api-docs" className="carbon-button-ghost">
              <Database className="h-4 w-4" />
              API documentation
            </Link>
            <Link to="/contact" className="carbon-button">
              <Globe className="h-4 w-4" />
              Contact ArcLogi
            </Link>
          </div>
        </div>
      </section>
    </div>
  </PageTransition>
);

export default Privacy;
