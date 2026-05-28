import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ActivitySquare,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Code2,
  HelpCircle,
  Key,
  Layers,
  Link as LinkIcon,
  Settings2,
  ShieldCheck,
  Terminal,
  Zap,
  Globe,
  FileText,
} from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const heroStats = [
  { value: 'v1', label: 'API version' },
  { value: 'REST', label: 'Protocol' },
  { value: 'JWT', label: 'Auth scheme' },
  { value: 'JSON', label: 'Payload type' },
];

const tocSections = [
  { id: 'overview', label: '01', title: 'Overview' },
  { id: 'base-url', label: '02', title: 'Base URL' },
  { id: 'authentication', label: '03', title: 'Auth' },
  { id: 'tokens', label: '04', title: 'API Tokens' },
  { id: 'endpoints', label: '05', title: 'Endpoints' },
  { id: 'examples', label: '06', title: 'Examples' },
  { id: 'errors', label: '07', title: 'Errors' },
  { id: 'limits', label: '08', title: 'Limits' },
  { id: 'workflow', label: '09', title: 'Workflow' },
  { id: 'support', label: '10', title: 'Support' },
];

const errorCodes = [
  { code: '400', title: 'Bad Request', tone: 'text-[#da1e28]', body: 'Incorrect parameters. Missing audio payload or invalid format wrapper.' },
  { code: '401', title: 'Unauthorized', tone: 'text-[#f1c21b]', body: 'Bearer token is missing, expired, or invalid.' },
  { code: '403', title: 'Forbidden', tone: 'text-[#da1e28]', body: 'Guest rate limit exceeded (25 requests / 2 hours) or insufficient role permissions.' },
  { code: '500', title: 'Server Error', tone: 'text-[#8a3ffc]', body: 'Internal failure inside the inference nodes or database pipelines.' },
];

const limits = [
  ['Max File Size (ASR)', '50 MB per transmission'],
  ['Anonymous Quota', '1 ASR + 1 TTS / IP / 24 hours'],
  ['Free workspace grant', '5 ASR + 5 TTS · resets monthly'],
  ['Builder workspace grant', '3,000 ASR + 5,000 TTS · resets weekly'],
  ['Scale workspace grant', '20,000 ASR + 50,000 TTS · resets weekly'],
  ['API token quota', 'separate per-token quota you choose at mint time'],
  ['Permitted Codecs', 'audio/wav, audio/mpeg, audio/flac, audio/ogg'],
  ['Text Cap (TTS)', '2,000 Unicode characters per payload'],
  ['Concurrency Cap', '8 parallel jobs per authenticated account'],
  ['Polling Interval', '1 request / 2 seconds per job_id'],
];

const workflowSteps = [
  { step: '01', title: 'POST /asr/transcribe', body: 'Submit audio multipart' },
  { step: '02', title: 'Receive job_id', body: 'Status enqueued' },
  { step: '03', title: 'GET /asr/status/{id}', body: 'Poll until complete' },
];

const SectionHead = ({ id, label, icon: Icon, title }: { id: string; label: string; icon: LucideIcon; title: string }) => (
  <div id={id} className="scroll-mt-28">
    <div className="mb-6 flex items-center gap-4 border-b border-[#e0e0e0] pb-4">
      <div className="flex h-10 w-10 items-center justify-center bg-[#f4f4f4] text-arclogi-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.32px] text-arclogi-primary">Section {label}</div>
        <h2 className="text-2xl font-semibold text-[#161616] md:text-3xl">{title}</h2>
      </div>
    </div>
  </div>
);

const CodeBlock = ({ language, code }: { language: string; code: string }) => (
  <div className="mt-4 mb-2 border border-[#393939] bg-[#161616]">
    <div className="flex items-center justify-between border-b border-[#393939] px-4 py-2">
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#78a9ff]">{language}</span>
      <Terminal className="h-3.5 w-3.5 text-[#78a9ff]" />
    </div>
    <pre className="overflow-x-auto p-4 font-mono text-sm leading-6 text-[#f4f4f4]">
      <code>{code}</code>
    </pre>
  </div>
);

const Endpoint = ({ method, path, description, children }: { method: string; path: string; description: string; children: React.ReactNode }) => (
  <div className="border border-[#e0e0e0] bg-white">
    <div className="flex flex-wrap items-center gap-3 border-b border-[#e0e0e0] bg-[#f4f4f4] px-5 py-3">
      <span className="border border-[#24a148] bg-white px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#24a148]">
        {method}
      </span>
      <span className="font-mono text-sm font-semibold text-[#161616]">{path}</span>
    </div>
    <div className="p-5 md:p-6">
      <p className="mb-4 text-sm leading-6 text-[#525252]">{description}</p>
      {children}
    </div>
  </div>
);

const ApiDocs = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden scroll-smooth">
        <NeuralGrid />
        <NoiseTexture />

        <section className="relative border-b border-[#e0e0e0] bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <ScrollReveal y={12} className="lg:col-span-7">
                <div className="mb-6 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                  <BookOpen className="h-4 w-4 text-arclogi-primary" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Developer Reference</span>
                </div>
                <h1 className="carbon-display text-4xl md:text-5xl">Gunj API documentation. Build voice intelligence into your stack.</h1>
                <p className="carbon-body mt-6">
                  REST endpoints for Nepali ASR, neural TTS, and asynchronous job orchestration on the ArcLogi inference grid.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <a href="#endpoints" className="carbon-button">
                    Browse endpoints
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a href="#examples" className="carbon-button-ghost">
                    <Code2 className="h-4 w-4" />
                    Code examples
                  </a>
                </div>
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
            <div className="carbon-label">Reference Index</div>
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
          <div className="carbon-container space-y-12">
            <ScrollReveal>
              <SectionHead id="overview" label="01" icon={Layers} title="Overview" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">What it is</div>
                  <p className="text-sm leading-7 text-[#525252]">
                    The Gunj API provides programmatic access to the underlying neural <strong className="text-[#161616]">Automatic Speech Recognition</strong> and <strong className="text-[#161616]">Text-to-Speech</strong> engines for the Nepali language.
                  </p>
                </div>
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">Who it's for</div>
                  <p className="text-sm leading-7 text-[#525252]">
                    Developers, data scientists, and ML researchers integrating Nepali linguistic capabilities into enterprise applications, mobile platforms, IVR, or telephony workflows.
                  </p>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.05}>
              <SectionHead id="base-url" label="02" icon={LinkIcon} title="Base URL" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">Production root</div>
                  <code className="block select-all border border-[#393939] bg-[#161616] p-4 font-mono text-sm text-[#78a9ff]">
                    https://gunj.arclogi.com/api/v1
                  </code>
                </div>
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">Notes</div>
                  <p className="text-sm leading-7 text-[#525252]">
                    All endpoints share the same prefix. Use HTTPS only — plain HTTP is rejected at the ingress. Cloudflare is in <code className="font-mono text-arclogi-primary">Full (strict)</code> mode.
                  </p>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <SectionHead id="authentication" label="03" icon={Key} title="Authentication" />
              <div className="border border-[#e0e0e0] bg-white p-6 md:p-8">
                <p className="text-sm leading-7 text-[#525252]">
                  Operational endpoints are protected with JWT (JSON Web Token) authentication. Supply the token as a Bearer token inside the <code className="border border-[#e0e0e0] bg-[#f4f4f4] px-1.5 py-0.5 font-mono text-xs text-arclogi-primary">Authorization</code> header on every request.
                </p>
                <CodeBlock language="HTTP Header" code="Authorization: Bearer <your_jwt_token>" />
                <p className="mt-2 text-xs text-[#6f6f6f]">
                  Tokens are issued by the <code className="font-mono text-arclogi-primary">/auth/login</code> endpoint and refreshed via <code className="font-mono text-arclogi-primary">/auth/refresh</code>.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12}>
              <SectionHead id="tokens" label="04" icon={Key} title="API Tokens (premium)" />
              <div className="space-y-6">
                <div className="border border-[#e0e0e0] bg-white p-6 md:p-8">
                  <p className="text-sm leading-7 text-[#525252]">
                    Long-lived API tokens are for <strong>your own server-side code</strong> — cURL
                    scripts, Python services, mobile backends, anywhere a stable credential is
                    cleaner than the workspace JWT. They are <strong>never injected into the
                    gunj.arclogi.com workspace</strong>; the workspace authenticates with your
                    session and is billed against your weekly (paid) or monthly (free) credit
                    grant. Tokens have their own quota that you pick at mint time, independent of
                    the workspace counter. <strong>Minting requires a paid tier</strong> (Builder,
                    Scale, or Enterprise).
                  </p>
                  <div className="mt-5 grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
                    <div className="bg-white p-4">
                      <div className="carbon-label mb-2">Format</div>
                      <code className="block break-all font-mono text-xs text-[#161616]">
                        gunj_&lt;service&gt;_&lt;40-hex-chars&gt;
                      </code>
                      <p className="mt-2 text-xs leading-5 text-[#525252]">
                        Service: <code className="font-mono text-arclogi-primary">asr</code>,{' '}
                        <code className="font-mono text-arclogi-primary">tts</code>, or{' '}
                        <code className="font-mono text-arclogi-primary">both</code>.
                      </p>
                    </div>
                    <div className="bg-white p-4">
                      <div className="carbon-label mb-2">Usage</div>
                      <code className="block break-all font-mono text-xs text-[#161616]">
                        Authorization: Bearer gunj_…
                      </code>
                      <p className="mt-2 text-xs leading-5 text-[#525252]">
                        Send the token in the same Bearer header the JWT uses. Every call debits
                        one unit from the token's quota.
                      </p>
                    </div>
                    <div className="bg-white p-4">
                      <div className="carbon-label mb-2">Lifecycle</div>
                      <p className="text-xs leading-5 text-[#525252]">
                        Plaintext is shown once at mint or rotate; we only store SHA-256 + a display
                        prefix. Revoke from the dashboard and the key stops working within seconds.
                      </p>
                    </div>
                  </div>
                </div>

                <Endpoint
                  method="GET"
                  path="/tokens/billing"
                  description="Inspect the caller's billing tier and whether they may mint tokens. Used by the workspace to switch between the upgrade prompt and the generation modal."
                >
                  <h4 className="mt-2 font-semibold text-[#161616]">Success (200 OK)</h4>
                  <CodeBlock
                    language="JSON"
                    code={`{\n  "tier": "builder",\n  "role": "staff",\n  "can_mint_tokens": true,\n  "paid_tiers": ["builder","enterprise","scale"],\n  "asr": { "used": 137, "total": 3000, "remaining": 2863 },\n  "tts": { "used": 4012, "total": 5000, "remaining": 988 },\n  "period_started_at": "2026-05-01T00:00:00+00:00",\n  "period_ends_at":   "2026-05-31T00:00:00+00:00"\n}`}
                  />
                  <p className="mt-3 text-xs leading-5 text-[#525252]">
                    The workspace credit badge and the gate on{' '}
                    <code className="font-mono text-arclogi-primary">/asr/transcribe</code> /{' '}
                    <code className="font-mono text-arclogi-primary">/tts/synthesize</code> both
                    read from this endpoint, so they can never disagree on whether a call is
                    allowed. The 30-day window refreshes lazily on first request after rollover.
                  </p>
                </Endpoint>

                <Endpoint
                  method="POST"
                  path="/tokens"
                  description="Mint a new API token. Requires a paid tier or super_admin. Plaintext is returned ONCE in the response — save it immediately."
                >
                  <h4 className="mt-2 font-semibold text-[#161616]">Request body</h4>
                  <CodeBlock
                    language="JSON"
                    code={`{\n  "name": "mobile-backend-prod",\n  "service": "both",\n  "quota_total": 10000,\n  "expires_in_days": 90\n}`}
                  />
                  <div className="mt-4 grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Success (201)</h4>
                      <CodeBlock
                        language="JSON"
                        code={`{\n  "id": 42,\n  "name": "mobile-backend-prod",\n  "service": "both",\n  "token_prefix": "gunj_both_ab12cd...",\n  "token": "gunj_both_ab12cd34...",\n  "quota_total": 10000,\n  "quota_used": 0,\n  "quota_remaining": 10000,\n  "expires_at": "2026-08-19T00:00:00",\n  "revoked": false\n}`}
                      />
                    </div>
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Free tier (402)</h4>
                      <CodeBlock
                        language="JSON"
                        code={`{\n  "detail": {\n    "code": "tier_required",\n    "message": "API token minting requires a paid plan.",\n    "upgrade_to": "/pricing"\n  }\n}`}
                      />
                    </div>
                  </div>
                </Endpoint>

                <Endpoint
                  method="GET"
                  path="/tokens"
                  description="List every (non-deleted) token the caller owns, newest first. Returns the display prefix only — plaintext is never echoed back."
                >
                  <CodeBlock
                    language="JSON"
                    code={`[\n  {\n    "id": 42,\n    "name": "mobile-backend-prod",\n    "service": "both",\n    "token_prefix": "gunj_both_ab12cd...",\n    "quota_total": 10000,\n    "quota_used": 137,\n    "quota_remaining": 9863,\n    "created_at": "2026-05-21T14:22:00",\n    "expires_at": "2026-08-19T14:22:00",\n    "last_used_at": "2026-05-21T15:01:33",\n    "revoked": false,\n    "expired": false\n  }\n]`}
                  />
                </Endpoint>

                <Endpoint
                  method="POST"
                  path="/tokens/{id}/regenerate"
                  description="Rotate the secret on an existing token. Preserves the row's name, service, quota total, and expiry; resets quota_used to 0. The old secret stops working immediately."
                >
                  <p className="mt-2 text-xs leading-5 text-[#525252]">
                    Refuses to regenerate revoked tokens — that preserves the audit trail when a
                    key is killed because it leaked. Create a new one instead.
                  </p>
                </Endpoint>

                <Endpoint
                  method="DELETE"
                  path="/tokens/{id}"
                  description="Soft-revoke a token. The row stays for audit; subsequent calls bearing the key get 401."
                >
                  <CodeBlock language="HTTP" code={`HTTP/1.1 204 No Content`} />
                </Endpoint>

                <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-5 md:p-6">
                  <div className="carbon-label mb-3">Service binding · quota debit · scope</div>
                  <ul className="space-y-2 text-sm leading-7 text-[#525252]">
                    <li>
                      An <code className="font-mono text-arclogi-primary">asr</code> token cannot
                      call <code className="font-mono text-arclogi-primary">/tts/synthesize</code> (and
                      vice-versa). Use <strong>both</strong> if you want one key for everything.
                    </li>
                    <li>
                      Every authenticated inference call atomically debits one unit from the
                      token's quota. When <code className="font-mono text-arclogi-primary">quota_remaining</code> hits 0 the next call returns{' '}
                      <code className="font-mono text-arclogi-primary">429 quota_exhausted</code>.
                    </li>
                    <li>
                      API tokens cannot reach admin / training / mlops endpoints — those require a
                      session JWT. A leaked key minted for ASR cannot escalate to "promote a model".
                    </li>
                  </ul>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.15}>
              <SectionHead id="endpoints" label="05" icon={Settings2} title="Core Endpoints" />
              <div className="space-y-6">
                <Endpoint
                  method="POST"
                  path="/asr/transcribe"
                  description="Initiates an asynchronous request to process an audio file for text extraction. Returns a Celery background job identifier."
                >
                  <h4 className="mt-2 font-semibold text-[#161616]">Request Structure</h4>
                  <ul className="mt-3 space-y-2 border-l-2 border-[#e0e0e0] pl-4 text-sm text-[#525252]">
                    <li><strong className="text-[#161616]">Headers:</strong> <code className="font-mono bg-[#f4f4f4] px-1">Authorization: Bearer &lt;token&gt;</code></li>
                    <li><strong className="text-[#161616]">Body:</strong> multipart/form-data</li>
                    <li><strong className="text-[#161616]">Field:</strong> <code className="font-mono bg-[#f4f4f4] px-1">file</code> (binary - wav, mp3, flac, ogg)</li>
                  </ul>
                  <div className="mt-6 grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Success (200 OK)</h4>
                      <CodeBlock language="JSON" code={`{\n  "status": "enqueued",\n  "job_id": "c1f7a2db-..."\n}`} />
                    </div>
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Error (400 Bad Request)</h4>
                      <CodeBlock language="JSON" code={`{\n  "detail": "Invalid audio format. Please upload WAV or MP3."\n}`} />
                    </div>
                  </div>
                </Endpoint>

                <Endpoint
                  method="POST"
                  path="/tts/synthesize"
                  description="Submits a Nepali string payload to be processed into an audio waveform by the multi-speaker VITS voice model (arclogi-vits-v1). Voices: Sita, Gita, Bibek, Prakash. Operates asynchronously."
                >
                  <h4 className="mt-2 font-semibold text-[#161616]">Request Structure</h4>
                  <ul className="mt-3 space-y-2 border-l-2 border-[#e0e0e0] pl-4 text-sm text-[#525252]">
                    <li><strong className="text-[#161616]">Headers:</strong> <code className="font-mono bg-[#f4f4f4] px-1">Authorization: Bearer &lt;token&gt;</code>, <code className="font-mono bg-[#f4f4f4] px-1">Content-Type: application/json</code></li>
                    <li><strong className="text-[#161616]">Body:</strong> JSON</li>
                  </ul>
                  <div className="mt-6 grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Request payload</h4>
                      <CodeBlock language="JSON" code={`{\n  "text": "तपाईंलाई कस्तो छ?",\n  "voice": "Sita",\n  "tempo": 1.0\n}`} />
                    </div>
                    <div className="bg-white p-4">
                      <h4 className="font-semibold text-[#161616]">Success (200 OK)</h4>
                      <CodeBlock language="JSON" code={`{\n  "status": "enqueued",\n  "job_id": "8e3b-..."\n}`} />
                    </div>
                  </div>
                </Endpoint>

                <Endpoint
                  method="GET"
                  path="/asr/status/{job_id}"
                  description="Poll an ASR or TTS job by identifier. Returns runtime state, completion timestamps, and the result payload when ready."
                >
                  <h4 className="mt-2 font-semibold text-[#161616]">Success Response (200 OK)</h4>
                  <CodeBlock
                    language="JSON"
                    code={`{\n  "job_id": "c1f7a2db-...",\n  "status": "complete",\n  "transcript": "नमस्ते संसार",\n  "duration_ms": 1843\n}`}
                  />
                </Endpoint>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <SectionHead id="examples" label="06" icon={Code2} title="Code Examples" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                <div className="bg-white p-6 md:p-8">
                  <h4 className="font-semibold text-[#161616]">Python (Requests) — Synthesize TTS</h4>
                  <CodeBlock
                    language="Python"
                    code={`import requests\n\nurl = "https://gunj.arclogi.com/api/v1/tts/synthesize"\nheaders = {"Authorization": "Bearer YOUR_TOKEN"}\npayload = {"text": "नमस्ते संसार"}\n\nresponse = requests.post(url, json=payload, headers=headers)\nprint(response.json())`}
                  />
                </div>
                <div className="bg-white p-6 md:p-8">
                  <h4 className="font-semibold text-[#161616]">JavaScript (Fetch) — Transcribe ASR</h4>
                  <CodeBlock
                    language="JavaScript"
                    code={`const formData = new FormData();\nformData.append("file", fileInput.files[0]);\n\nfetch("https://gunj.arclogi.com/api/v1/asr/transcribe", {\n  method: "POST",\n  headers: { "Authorization": "Bearer YOUR_TOKEN" },\n  body: formData\n})\n  .then(res => res.json())\n  .then(data => console.log(data));`}
                  />
                </div>
                <div className="bg-white p-6 md:p-8 md:col-span-2">
                  <h4 className="font-semibold text-[#161616]">cURL — Status Polling</h4>
                  <CodeBlock
                    language="Bash"
                    code={`curl -X GET "https://gunj.arclogi.com/api/v1/asr/status/{job_id}" \\\n     -H "Authorization: Bearer YOUR_TOKEN"`}
                  />
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.25}>
              <SectionHead id="errors" label="07" icon={AlertCircle} title="Error Handling" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] sm:grid-cols-2 xl:grid-cols-4">
                {errorCodes.map((err) => (
                  <div key={err.code} className="bg-white p-5">
                    <div className="flex items-baseline justify-between border-b border-[#e0e0e0] pb-2">
                      <div className={`font-mono text-2xl font-semibold ${err.tone}`}>{err.code}</div>
                      <div className={`font-mono text-xs uppercase tracking-[0.32px] ${err.tone}`}>{err.title}</div>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[#525252]">{err.body}</p>
                  </div>
                ))}
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <SectionHead id="limits" label="08" icon={ShieldCheck} title="Limits & Constraints" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 lg:grid-cols-3">
                {limits.map(([label, value]) => (
                  <div key={label} className="bg-white p-5">
                    <div className="font-mono text-xs uppercase tracking-[0.32px] text-[#525252]">{label}</div>
                    <div className="mt-3 font-mono text-sm font-semibold text-[#161616]">{value}</div>
                  </div>
                ))}
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.35}>
              <SectionHead id="workflow" label="09" icon={ActivitySquare} title="Asynchronous Workflow" />
              <div className="border border-[#e0e0e0] bg-white p-6 md:p-8">
                <p className="mb-6 text-sm leading-7 text-[#525252]">
                  Inference is queued. Endpoints return a <code className="font-mono text-arclogi-primary">job_id</code> immediately, and clients poll the status endpoint until the job reports <code className="font-mono text-arclogi-primary">complete</code>.
                </p>
                <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
                  {workflowSteps.map((s, i) => (
                    <div key={s.step} className={`p-5 ${i === 2 ? 'bg-[#f4f4f4]' : 'bg-white'}`}>
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-sm text-arclogi-primary">{s.step}</div>
                        {i < 2 ? <ArrowRight className="h-4 w-4 text-[#c6c6c6]" /> : <Zap className="h-4 w-4 text-[#24a148]" />}
                      </div>
                      <div className="mt-3 font-mono text-sm font-semibold text-[#161616]">{s.title}</div>
                      <div className="mt-2 text-xs uppercase tracking-[0.32px] text-[#525252]">{s.body}</div>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.4}>
              <SectionHead id="support" label="10" icon={HelpCircle} title="Support & Versioning" />
              <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">Versioning Policy</div>
                  <p className="text-sm leading-7 text-[#525252]">
                    Endpoints are governed beneath the <code className="font-mono font-semibold text-arclogi-primary">/v1/</code> path. Breaking changes ship under a new <code className="font-mono font-semibold text-arclogi-primary">/v2/</code> path with at least a 90-day migration window.
                  </p>
                </div>
                <div className="bg-white p-6 md:p-8">
                  <div className="carbon-label mb-3">Developer Support</div>
                  <p className="text-sm leading-7 text-[#525252]">
                    For integration support, error matrices, or escalations, contact the ArcLogi developer team:
                  </p>
                  <a
                    href="mailto:support@arclogi.com"
                    className="mt-4 inline-flex items-center gap-2 border-b border-arclogi-primary pb-1 font-mono text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary"
                  >
                    support@arclogi.com
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        <section className="carbon-dark py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-4 text-[#78a9ff]">Build with Gunj</div>
                <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
                  Open the workspace, generate a token, and ship Nepali speech features.
                </h2>
              </div>
              <p className="text-base leading-7 text-[#c6c6c6] md:col-span-5">
                Authenticated users can issue tokens directly from the workspace settings panel. Enterprise customers can request scoped service tokens through ArcLogi support.
              </p>
            </div>

            <div className="grid gap-px border border-[#393939] bg-[#393939] md:grid-cols-2 lg:grid-cols-4">
              <Link to="/dashboard" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Terminal className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-base font-semibold text-white">Open workspace</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Issue a token and try inference.</p>
                </div>
              </Link>
              <Link to="/contact" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><Globe className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-base font-semibold text-white">Contact ArcLogi</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Enterprise quotas and partnerships.</p>
                </div>
              </Link>
              <Link to="/privacy" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><ShieldCheck className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-base font-semibold text-white">Privacy Policy</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Data handling and retention.</p>
                </div>
              </Link>
              <Link to="/terms" className="flex items-start gap-4 bg-[#262626] p-6 transition-colors hover:bg-[#393939]">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#393939] text-[#78a9ff]"><FileText className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-base font-semibold text-white">Terms of Service</h3>
                  <p className="mt-1 text-sm leading-6 text-[#c6c6c6]">Usage and obligations.</p>
                </div>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default ApiDocs;
