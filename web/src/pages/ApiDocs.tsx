import { PageTransition, ScrollReveal, NeuralGrid, FloatingOrbs, NoiseTexture } from '../components/VisualElements';
import { BookOpen, Key, Link as LinkIcon, Code, AlertCircle, Shield, Activity, Settings, HelpCircle, Layers, ArrowRight } from 'lucide-react';

const SectionHeader = ({ icon: Icon, title, id }: { icon: any; title: string; id: string }) => (
  <div id={id} className="flex items-center space-x-3 mb-6 pt-10">
    <div className="bg-arclogi-primary/10 p-2.5 rounded-xl border border-arclogi-primary/20">
      <Icon className="h-5 w-5 text-arclogi-primary" />
    </div>
    <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
  </div>
);

const CodeBlock = ({ language, code }: { language: string; code: string }) => (
  <div className="relative mt-4 mb-6 rounded-xl overflow-hidden bg-[#0d1117] border border-slate-700">
    <div className="flex items-center px-4 py-2 bg-[#161b22] border-b border-slate-700">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{language}</span>
    </div>
    <pre className="p-4 text-sm font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap">
      <code>{code}</code>
    </pre>
  </div>
);

const ApiDocs = () => {
  return (
    <PageTransition>
      <div className="min-h-screen pt-28 pb-20 px-4 relative flex justify-center bg-[#FDFDFF] scroll-smooth">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />

        {/* Content Wrapper */}
        <div className="max-w-4xl w-full relative z-10 text-slate-600">
          
          <ScrollReveal>
            <div className="text-center mb-16">
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-6">
                <BookOpen className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-arclogi-primary">Developer API Reference</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900 mb-6">Gunj API Documentation</h1>
            </div>
          </ScrollReveal>

          {/* 1. Overview */}
          <ScrollReveal delay={0.1}>
            <SectionHeader id="overview" icon={Layers} title="1. Overview" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm text-sm leading-relaxed mb-12">
              <p className="mb-4">
                The Gunj API provides programmatic access to our underlying neural <strong>Automatic Speech Recognition (ASR)</strong> and <strong>Text-To-Speech (TTS)</strong> engines for the Nepali language.
              </p>
              <p>
                <strong>Target Audience:</strong> Designed for software developers, data scientists, and ML researchers looking to seamlessly integrate Nepali linguistic features into enterprise applications, mobile platforms, or telephony workflows.
              </p>
            </div>
          </ScrollReveal>

          {/* 2. Base URL */}
          <ScrollReveal delay={0.15}>
            <SectionHeader id="base-url" icon={LinkIcon} title="2. Base URL" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm mb-12">
              <p className="text-sm mb-3 text-slate-500 font-medium">All API requests route through the following production base URL:</p>
              <code className="block p-4 bg-slate-50 border border-slate-100 rounded-xl text-arclogi-primary font-mono font-bold select-all">
                https://gunj.arclogi.com/api/v1
              </code>
            </div>
          </ScrollReveal>

          {/* 3. Authentication */}
          <ScrollReveal delay={0.2}>
            <SectionHeader id="authentication" icon={Key} title="3. Authentication" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm mb-12">
              <p className="text-sm mb-4 leading-relaxed">
                Most operational API queries are protected by robust JWT (JSON Web Token) authentication. You must supply your token as a Bearer token inside the <code className="font-mono text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded">Authorization</code> header for every request.
              </p>
              <CodeBlock language="HTTP Header" code="Authorization: Bearer <your_jwt_token>" />
              <p className="text-xs text-slate-400 mt-2">Tokens are generated via the <code className="font-mono bg-slate-100 px-1 rounded">/auth/login</code> endpoint flow.</p>
            </div>
          </ScrollReveal>

          {/* 4. Endpoints */}
          <ScrollReveal delay={0.25}>
            <SectionHeader id="endpoints" icon={Settings} title="4. Core Endpoints" />
            <div className="space-y-8 mb-12">
              
              {/* Transcribe */}
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="px-2 py-1 bg-green-100 text-green-700 font-black text-[10px] rounded uppercase tracking-widest">POST</span>
                    <span className="font-mono font-bold text-gray-800">/asr/transcribe</span>
                  </div>
                </div>
                <div className="p-6 text-sm">
                  <p className="mb-4 text-slate-500">Initiates an asynchronous request to process an audio file for text extraction. It returns a Celery background Job ID.</p>
                  
                  <h4 className="font-bold text-gray-900 mb-2 mt-6">Request Structure</h4>
                  <ul className="list-disc pl-5 mb-4 text-slate-600 space-y-1">
                    <li><strong>Headers:</strong> <code className="font-mono bg-slate-100 px-1">Authorization: Bearer &lt;token&gt;</code></li>
                    <li><strong>Body:</strong> multipart/form-data</li>
                    <li><strong>Field:</strong> <code className="font-mono bg-slate-100 px-1">file</code> (Binary File - wav, mp3, flac)</li>
                  </ul>

                  <h4 className="font-bold text-gray-900 mb-2 mt-6">Success Response (200 OK)</h4>
                  <CodeBlock language="JSON" code={`{\n  "status": "enqueued",\n  "job_id": "c1f7a2db-..."\n}`} />

                  <h4 className="font-bold text-gray-900 mb-2 mt-6">Error Response (400 Bad Request)</h4>
                  <CodeBlock language="JSON" code={`{\n  "detail": "Invalid audio format. Please upload WAV or MP3."\n}`} />
                </div>
              </div>

              {/* Synthesize */}
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="px-2 py-1 bg-green-100 text-green-700 font-black text-[10px] rounded uppercase tracking-widest">POST</span>
                    <span className="font-mono font-bold text-gray-800">/tts/synthesize</span>
                  </div>
                </div>
                <div className="p-6 text-sm">
                  <p className="mb-4 text-slate-500">Submits a structural Nepali string payload to be processed into an audio wave by our VITS models. Operates asynchronously.</p>
                  
                  <h4 className="font-bold text-gray-900 mb-2 mt-6">Request Structure</h4>
                  <ul className="list-disc pl-5 mb-4 text-slate-600 space-y-1">
                    <li><strong>Headers:</strong> <code className="font-mono bg-slate-100 px-1">Authorization: Bearer &lt;token&gt;</code>, <code className="font-mono bg-slate-100 px-1">Content-Type: application/json</code></li>
                    <li><strong>Body:</strong> JSON</li>
                  </ul>
                  <CodeBlock language="JSON" code={`{\n  "text": "तपाईंलाई कस्तो छ?",\n  "voice": "Kriti-Neural-v1",\n  "tempo": 1.0\n}`} />

                  <h4 className="font-bold text-gray-900 mb-2 mt-6">Success Response (200 OK)</h4>
                  <CodeBlock language="JSON" code={`{\n  "status": "enqueued",\n  "job_id": "8e3b-..."\n}`} />
                </div>
              </div>

            </div>
          </ScrollReveal>

          {/* 5. Code Examples */}
          <ScrollReveal delay={0.3}>
            <SectionHeader id="examples" icon={Code} title="5. Code Examples" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm mb-12">
              <p className="text-sm text-slate-500 mb-6">Explore practical implementation footprints below.</p>
              
              <h4 className="font-bold text-gray-900 mb-2">Python (Requests) — Synthesize TTS</h4>
              <CodeBlock language="Python" code={`import requests\n\nurl = "https://gunj.arclogi.com/api/v1/tts/synthesize"\nheaders = {"Authorization": "Bearer YOUR_TOKEN"}\npaylaod = {"text": "नमस्ते संसार"}\n\nresponse = requests.post(url, json=paylaod, headers=headers)\nprint(response.json())`} />

              <h4 className="font-bold text-gray-900 mb-2 mt-8">JavaScript (Fetch) — Transcribe ASR</h4>
              <CodeBlock language="JavaScript" code={`const formData = new FormData();\nformData.append("file", fileInput.files[0]);\n\nfetch("https://gunj.arclogi.com/api/v1/asr/transcribe", {\n  method: "POST",\n  headers: { "Authorization": "Bearer YOUR_TOKEN" },\n  body: formData\n})\n.then(res => res.json())\n.then(data => console.log(data));`} />

              <h4 className="font-bold text-gray-900 mb-2 mt-8">cURL — Status Polling</h4>
              <CodeBlock language="Bash" code={`curl -X GET "https://gunj.arclogi.com/api/v1/asr/status/{job_id}" \\\n     -H "Authorization: Bearer YOUR_TOKEN"`} />
            </div>
          </ScrollReveal>

          {/* 6. Error Handling */}
          <ScrollReveal delay={0.35}>
            <SectionHeader id="errors" icon={AlertCircle} title="6. Error Handling" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm mb-12 text-sm">
              <p className="mb-4">The API heavily relies on standard HTTP status protocol codes to depict the result of incoming operational requests.</p>
              
              <div className="space-y-4">
                <div className="flex gap-4 items-start p-3 bg-red-50/50 rounded-xl border border-red-100">
                  <span className="font-mono font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded">400 Bad Request</span>
                  <p className="text-slate-600 flex-1">Incorrect parameters presented. E.g. Missing audio payload or invalid formatting wrapper.</p>
                </div>
                <div className="flex gap-4 items-start p-3 bg-orange-50/50 rounded-xl border border-orange-100">
                  <span className="font-mono font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded">401 Unauthorized</span>
                  <p className="text-slate-600 flex-1">Bearer token is missing, expired, or invalid.</p>
                </div>
                <div className="flex gap-4 items-start p-3 bg-red-50/50 rounded-xl border border-red-100">
                  <span className="font-mono font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded">403 Forbidden</span>
                  <p className="text-slate-600 flex-1">Guest rate limit exceeded (25 parallel requests / 2H block) or lack of operational permissions.</p>
                </div>
                <div className="flex gap-4 items-start p-3 bg-purple-50/50 rounded-xl border border-purple-100">
                  <span className="font-mono font-bold text-purple-600 bg-purple-100 px-2 py-0.5 rounded">500 Server Error</span>
                  <p className="text-slate-600 flex-1">An internal failure transpired inside the neural nodes or DB pipelines.</p>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* 7. Rate Limits */}
          <ScrollReveal delay={0.4}>
            <SectionHeader id="limits" icon={Shield} title="7. Limits & Constraints" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm mb-12">
              <ul className="list-disc pl-5 text-sm text-slate-600 space-y-2">
                <li><strong>Max File Size (ASR):</strong> 50 Megabytes per distinct transmission.</li>
                <li><strong>Anonymous Guest Quota:</strong> 25 inference requests natively buffered per IPv4 block per two hours.</li>
                <li><strong>Permitted Codecs:</strong> <code className="font-mono">audio/wav</code>, <code className="font-mono">audio/mpeg</code>, <code className="font-mono">audio/flac</code>, <code className="font-mono">audio/ogg</code>.</li>
                <li><strong>Text Cap (TTS):</strong> A strict hard limit of 2,000 Unicode characters per payload body is enforced to prevent GPU OOM scenarios.</li>
              </ul>
            </div>
          </ScrollReveal>

          {/* 8. Use Cases & Workflow */}
          <ScrollReveal delay={0.45}>
            <SectionHeader id="workflow" icon={Activity} title="8. Asynchronous Workflow" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm mb-12">
               <p className="text-sm text-slate-500 mb-6 font-medium">Because neural synthesis takes compute overhead, requests return a Job ID linking to an async polling pathway.</p>
               
               <div className="flex flex-col md:flex-row items-center justify-center gap-4 text-center px-4 py-8 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="p-4 rounded-xl bg-white shadow-sm font-bold text-sm text-gray-800">
                    1. POST /asr/transcribe
                    <div className="text-[10px] text-slate-400 font-normal uppercase mt-1">Submit Audio</div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-arclogi-primary hidden md:block" />
                  <div className="p-4 rounded-xl bg-white shadow-sm font-bold text-sm text-gray-800">
                    2. Receive Job ID
                    <div className="text-[10px] text-slate-400 font-normal uppercase mt-1">Status: Enqueued</div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-arclogi-primary hidden md:block" />
                  <div className="p-4 rounded-xl bg-arclogi-primary/10 border border-arclogi-primary/20 font-bold text-sm text-arclogi-primary">
                    3. GET /asr/status/&#123;id&#125;
                    <div className="text-[10px] text-arclogi-primary/60 font-normal uppercase mt-1">Poll Context</div>
                  </div>
               </div>
            </div>
          </ScrollReveal>

          {/* 9. Interactive Docs */}
          <ScrollReveal delay={0.5}>
            <SectionHeader id="swagger" icon={BookOpen} title="9. Interactive OpenAPI (Swagger)" />
            <div className="bg-gradient-to-r from-arclogi-primary/10 to-cyan-50 border border-arclogi-primary/20 rounded-3xl p-6 md:p-8 shadow-sm mb-12 flex flex-col md:flex-row items-center gap-6 justify-between">
               <div>
                  <p className="text-sm text-gray-800 font-medium mb-2">Powered natively by FastAPI.</p>
                  <p className="text-xs text-slate-500">You can simulate queries, read complex semantic schemas effortlessly, and interact with the endpoints directly leveraging standard Swagger bounds.</p>
               </div>
               <div className="flex gap-4">
                  <a href="/api/docs" target="_blank" className="px-6 py-2.5 bg-arclogi-primary text-white text-xs font-bold uppercase tracking-widest rounded-full hover:shadow-lg transition-all whitespace-nowrap">Swagger UI</a>
                  <a href="/api/redoc" target="_blank" className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-widest rounded-full hover:shadow-sm transition-all whitespace-nowrap">ReDoc</a>
               </div>
            </div>
          </ScrollReveal>

          {/* 10. Versioning & Support */}
          <ScrollReveal delay={0.55}>
            <SectionHeader id="support" icon={HelpCircle} title="10. Support & Versioning" />
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm mb-12 text-sm leading-relaxed text-slate-600">
               <p className="mb-4">
                 Our endpoints are actively governed beneath the <code className="font-mono font-bold">/v1/</code> protocol constraint. Any radical shifts, deprecations, or data requirement modifications will be distinctly segregated into <code className="font-mono font-bold">/v2/</code> paths in upcoming cycles.
               </p>
               <p>
                 Should operational discrepancies occur beyond your codebase bounds, submit error matrices or issue inquiries directed immediately towards:
               </p>
               <a href="mailto:support@arclogi.com" className="inline-flex items-center text-arclogi-primary font-bold mt-2 hover:underline">support@arclogi.com</a>
            </div>
          </ScrollReveal>

        </div>
      </div>
    </PageTransition>
  );
};

export default ApiDocs;
