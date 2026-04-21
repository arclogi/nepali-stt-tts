import React from 'react';
import { PageTransition, ScrollReveal, NeuralGrid, FloatingOrbs, NoiseTexture } from '../components/VisualElements';
import { BookOpen, Shield, Code, Server, Zap, Lock, Terminal, Activity, Key, CheckCircle, Database } from 'lucide-react';
import clsx from 'clsx';

const EndpointCard = ({ method, path, description, secured = true }: { method: string; path: string; description: string; secured?: boolean }) => {
  const methodColors: Record<string, string> = {
    GET: 'bg-blue-100 text-blue-700 border-blue-200',
    POST: 'bg-green-100 text-green-700 border-green-200',
    PATCH: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    DELETE: 'bg-red-100 text-red-700 border-red-200',
    WS: 'bg-purple-100 text-purple-700 border-purple-200',
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6 mb-4 hover:shadow-lg hover:border-arclogi-primary/30 transition-all group">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4 overflow-hidden">
          <span className={clsx("px-3 py-1 font-black text-[10px] uppercase tracking-widest rounded-lg border", methodColors[method] || "bg-slate-100 text-slate-700")}>
            {method}
          </span>
          <code className="text-sm md:text-base font-mono font-bold text-gray-800 truncate select-all">{path}</code>
        </div>
        <div className="flex items-center justify-between md:justify-end min-w-[200px]">
          <span className="text-xs font-semibold text-slate-500 truncate mr-3">{description}</span>
          {secured ? (
             <div className="p-1.5 rounded-md bg-slate-50 border border-slate-100 text-slate-400 group-hover:text-arclogi-primary group-hover:bg-arclogi-primary/5 transition-all" title="Requires Bearer Token">
                <Lock className="h-4 w-4" />
             </div>
          ) : (
             <div className="p-1.5 rounded-md bg-slate-50 border border-slate-100 text-green-500" title="Public Access">
                <Shield className="h-4 w-4" />
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ApiDocs = () => {
  return (
    <PageTransition>
      <div className="min-h-screen pt-28 pb-20 px-4 relative overflow-hidden bg-[#FDFDFF]">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />

        <div className="max-w-5xl mx-auto relative z-10">
          <ScrollReveal>
            <div className="text-center mb-16">
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-6">
                <BookOpen className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-arclogi-primary">Developer Guide</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900 mb-6">
                Gunj API Reference
              </h1>
              <p className="text-slate-500 font-medium max-w-2xl mx-auto leading-relaxed">
                Integrate high-accuracy Nepali ASR and TTS capabilities directly into your applications. All endpoints exist under the <code className="bg-slate-100 px-2 py-0.5 rounded text-arclogi-primary font-mono text-sm">/api/v1/</code> namespace.
              </p>
            </div>
          </ScrollReveal>

          {/* Authentication Section */}
          <ScrollReveal delay={0.1}>
            <div className="mb-12">
              <div className="flex items-center space-x-3 mb-6">
                <div className="bg-arclogi-primary/10 p-2.5 rounded-xl border border-arclogi-primary/20">
                  <Key className="h-5 w-5 text-arclogi-primary" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Authentication Layer</h2>
              </div>
              <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 mb-6 shadow-sm overflow-hidden relative">
                <div className="absolute top-0 right-0 w-32 h-32 bg-arclogi-primary/5 rounded-bl-[100px] -z-10" />
                <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                  Most API routes are locked behind a cryptographic JWT barrier. Authenticate via <code className="font-mono text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded">/api/v1/auth/login</code> to receive an access token. For users with stringent security protocols, solving the 2FA constraint at <code className="font-mono text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded">verify-2fa</code> is required before the final valid token is dispatched. Provide it via the <code className="font-mono font-bold">Authorization: Bearer &lt;token&gt;</code> header.
                </p>
                <div className="space-y-4">
                  <EndpointCard method="POST" path="/auth/login" description="Initial credential check" secured={false} />
                  <EndpointCard method="POST" path="/auth/verify-2fa" description="Challenge resolution for TOTP" secured={false} />
                  <EndpointCard method="GET" path="/auth/me" description="Retrieve profile metadata" />
                  <EndpointCard method="PATCH" path="/auth/me" description="Update name or bio parameters" />
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Core AI Engines */}
          <ScrollReveal delay={0.2}>
            <div className="mb-12">
              <div className="flex items-center space-x-3 mb-6">
                <div className="bg-arclogi-primary/10 p-2.5 rounded-xl border border-arclogi-primary/20">
                  <Cpu className="h-5 w-5 text-arclogi-primary" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Core Neural Engines</h2>
              </div>
              
              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-4 ml-2">Speech Recognition (ASR)</h3>
              <EndpointCard method="POST" path="/asr/transcribe" description="Submit multiparty audio for text extraction" />
              <EndpointCard method="GET" path="/asr/status/{job_id}" description="Poll Celery queue for async transcription results" />

              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-4 ml-2 mt-8">Text Synthesis (TTS)</h3>
              <EndpointCard method="POST" path="/tts/synthesize" description="Submit Unicode payload for audio generation" />
              <EndpointCard method="GET" path="/tts/status/{job_id}" description="Poll and download WAV payload when complete" />
            </div>
          </ScrollReveal>

          {/* MLOps */}
          <ScrollReveal delay={0.3}>
            <div className="mb-12">
              <div className="flex items-center space-x-3 mb-6">
                <div className="bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20">
                  <Database className="h-5 w-5 text-blue-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">MLOps & Lifecycle</h2>
              </div>
              <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm">
                <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                  Manage the lifecycle of the inference models, view active datasets, and issue hot-swaps of neural architectures without incurring downtime.
                </p>
                <EndpointCard method="POST" path="/training/start" description="Dispatch automated fine-tuning routine" />
                <EndpointCard method="GET" path="/training/jobs" description="Audit ongoing GPU tasks" />
                <EndpointCard method="GET" path="/mlops/versions/{type}" description="List registry models" />
                <EndpointCard method="POST" path="/mlops/versions/{id}/action" description="Promote or demote active model weights" />
              </div>
            </div>
          </ScrollReveal>

          {/* Telemetry and Health */}
          <ScrollReveal delay={0.4}>
            <div>
              <div className="flex items-center space-x-3 mb-6">
                <div className="bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                  <Activity className="h-5 w-5 text-emerald-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Health & Telemetry</h2>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 md:p-8">
                 <EndpointCard method="GET" path="/health" description="Deep probe of DB, Redis, and ML containers" secured={false} />
                 <EndpointCard method="GET" path="/ready" description="Liveness probe for orchestrators like Kubernetes" secured={false} />
                 <div className="mt-6 border-t border-slate-200 pt-6">
                   <div className="flex items-center justify-between">
                     <span className="font-mono text-sm font-bold text-purple-700 bg-purple-100 border border-purple-200 rounded-lg px-3 py-1 uppercase">ws://</span>
                     <code className="text-sm md:text-base font-mono font-bold text-gray-800 flex-1 ml-4 truncate">/ws/telemetry</code>
                     <span className="text-xs font-semibold text-slate-500">Live GPU/CPU/RAM stream</span>
                   </div>
                 </div>
              </div>
            </div>
          </ScrollReveal>

        </div>
      </div>
    </PageTransition>
  );
};

export default ApiDocs;
