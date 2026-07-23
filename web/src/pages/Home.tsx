import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';
import { CoinsIcon } from '../components/CoinsIcon';
import { AsrIcon, TtsIcon, TelemetryIcon, RegistryIcon, GlobeIcon, WaveIcon, ShieldIcon, CpuIcon, FileTextIcon } from '../components/icons';
import { API_BASE_URL } from '../utils/config';


const GREETING_VOICES = [
  { id: 'Sita',    label: 'Sita Voice' },
  { id: 'Gita',    label: 'Gita Voice' },
  { id: 'Bibek',   label: 'Bibek Voice' },
  { id: 'Prakash', label: 'Prakash Voice' },
];

/* Personalized greeting demo — type your name, pick a voice, hear it live. */
const VoiceDemoStrip = () => {
  const [name, setName] = useState('');
  const [voiceId, setVoiceId] = useState('Sita');
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  // Cancel a running poll + free the blob URL if the visitor leaves the page
  // mid-demo (audit H17).
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const handlePlay = async () => {
    if (status === 'loading') return;

    if (status === 'playing' && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      return;
    }

    setStatus('loading');
    try {
      // Unmetered public demo: the server builds the greeting and debits no
      // credits, so visitors and free-tier users can preview voices freely.
      // No Authorization header on purpose — the job is owned by guest:<ip>
      // and polled the same way.
      const res = await fetch(`${API_BASE_URL}/tts/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), voice: voiceId }),
      });
      if (!res.ok) throw new Error('demo enqueue failed');
      const { job_id: jobId } = await res.json();
      if (!jobId) throw new Error('no job id');

      // Poll the shared status endpoint until the WAV is ready (it streams
      // JSON status frames while PENDING, then the audio blob on SUCCESS).
      cancelledRef.current = false;
      const deadline = Date.now() + 30_000;
      const poll = async () => {
        if (cancelledRef.current) return;
        try {
          const r = await fetch(`${API_BASE_URL}/tts/status/${jobId}`);
          if (cancelledRef.current) return;
          const ct = r.headers.get('content-type') || '';
          if (r.ok && ct.includes('audio/wav')) {
            const blob = await r.blob();
            if (cancelledRef.current) return;
            if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
            blobUrlRef.current = URL.createObjectURL(blob);
            if (audioRef.current) {
              audioRef.current.src = blobUrlRef.current;
              // Leave the 'loading' state as soon as playback resolves OR is
              // rejected. Relying only on the onPlay event left the button stuck
              // on "Generating…" when a browser blocked autoplay (audit H17).
              audioRef.current.play()
                .then(() => setStatus('playing'))
                .catch(() => setStatus('idle'));
            } else {
              setStatus('idle');
            }
            return;
          }
          if (ct.includes('application/json')) {
            const data = await r.json();
            if (data.status === 'FAILURE') throw new Error('synthesis failed');
          }
          if (Date.now() < deadline) {
            pollTimerRef.current = setTimeout(poll, 1200);
          } else {
            throw new Error('timeout');
          }
        } catch {
          setStatus('idle');
        }
      };
      poll();
    } catch {
      setStatus('idle');
    }
  };

  return (
    <div className="border-b border-[#393939] bg-[#161616]">
      <audio
        ref={audioRef}
        onPlay={() => setStatus('playing')}
        onPause={() => setStatus('idle')}
        onEnded={() => setStatus('idle')}
      />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#393939] px-5 py-2.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#8d8d8d]">Voice demo</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-arclogi-primary">
          {status === 'playing' ? 'speaking…' : 'नेपाली'}
        </span>
      </div>

      {/* Greeting text with inline name field */}
      <div className="px-5 pt-4 pb-3">
        <p className="text-sm leading-[2] text-white/80">
          नमस्ते,{' '}
          <span className="relative inline-flex items-center">
            <input
              type="text"
              placeholder="your name"
              maxLength={32}
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-28 rounded-sm border-b border-arclogi-primary bg-arclogi-primary/20 px-2 py-0.5 text-sm text-white placeholder-arclogi-primary/50 outline-none transition-colors focus:border-arclogi-primary focus:bg-arclogi-primary/30"
            />
          </span>
          {' '}जी! गुञ्ज परिवारमा तपाईंलाई हार्दिक स्वागत छ। तपाईंको विश्वासका लागि धन्यवाद। हामी तपाईंलाई उत्कृष्ट सेवा प्रदान गर्न प्रतिबद्ध छौं। कुनै सहायता आवश्यक परेमा निःसंकोच सम्पर्क गर्नुहोस्। तपाईंको दिन मङ्गलमय रहोस्।
        </p>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between border-t border-[#393939] px-4 py-3">
        <select
          value={voiceId}
          onChange={e => setVoiceId(e.target.value)}
          className="cursor-pointer rounded-sm border border-[#393939] bg-[#262626] px-3 py-1.5 text-xs text-white outline-none transition-colors hover:border-[#525252]"
        >
          {GREETING_VOICES.map(v => (
            <option key={v.id} value={v.id}>{v.label}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={handlePlay}
          disabled={status === 'loading'}
          className="flex items-center gap-2 bg-arclogi-primary px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0353e9] disabled:opacity-60"
        >
          {status === 'loading' ? (
            <>
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Generating…
            </>
          ) : status === 'playing' ? (
            <>
              <Pause className="h-3.5 w-3.5 fill-current" />
              Stop
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 translate-x-px fill-current" />
              Play sample
            </>
          )}
        </button>
      </div>

      {/* CTA */}
      <Link
        to="/dashboard"
        className="flex items-center justify-center gap-1.5 border-t border-[#393939] py-2.5 text-[11px] text-[#8d8d8d] transition-colors hover:text-white"
      >
        View our workspace <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
};

const Home = () => {
  const [isLoggedIn] = useState(() => !!localStorage.getItem('arclogi_token'));

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <section className="relative flex min-h-[calc(100vh-3.5rem)] items-center border-b border-[#e0e0e0] bg-white py-16 md:py-20">
          <div className="carbon-container grid w-full gap-8 lg:grid-cols-12 lg:items-stretch">
            <ScrollReveal y={12} className="flex flex-col justify-center lg:col-span-8">
              <div>
                <div className="carbon-label mb-6 text-[#0043ce]">Enterprise Nepali Speech Intelligence</div>
                <h1 className="carbon-display text-5xl md:text-6xl xl:text-7xl">
                  Gunj is the operational voice platform for Nepali ASR, TTS, and model governance.
                </h1>
                <p className="carbon-body carbon-readable mt-8 text-lg leading-8">
                  Built by ArcLogi for high-fidelity speech recognition, neural synthesis, live telemetry, and production model operations.
                </p>
                <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                  <Link to="/dashboard#asr" className="carbon-button">
                    Try ASR
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/dashboard#tts" className="carbon-button">
                    Try TTS
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1} y={12} className="flex flex-col lg:col-span-4">
              <div className="carbon-card flex h-full flex-col overflow-hidden">
                {/* Card header */}
                <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-2.5">
                  <span className="carbon-label">Gunj · platform</span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#24a148]" />
                    <span className="font-mono text-[10px] text-[#525252]">live</span>
                  </span>
                </div>

                {/* Platform capability stats */}
                <div className="flex flex-1 border-b border-[#e0e0e0]">
                  <div className="flex flex-1 flex-col justify-center border-r border-[#e0e0e0] px-5 py-4">
                    <div className="font-mono text-3xl font-normal leading-none text-[#000000]">ASR + TTS</div>
                    <div className="carbon-label mt-2">3 speech engines</div>
                  </div>
                  <div className="flex flex-col justify-center px-4 py-4">
                    <div className="font-mono text-xl font-normal text-[#000000]">Nepali</div>
                    <div className="carbon-label mt-1">Language</div>
                    <div className="mt-3 border-t border-[#e0e0e0] pt-3">
                      <div className="font-mono text-base font-semibold text-[#000000]">16kHz</div>
                      <div className="carbon-label mt-0.5">Sample rate</div>
                    </div>
                  </div>
                </div>

                {/* Model stack */}
                <div className="border-b border-[#e0e0e0] px-5 py-3">
                  <div className="carbon-label mb-2">Model stack</div>
                  <div className="space-y-1.5">
                    {[
                      ['ASR', 'Wav2Vec2 MMS-300M'],
                      ['LM', 'KenLM 4-gram unpruned'],
                      ['TTS', 'VITS · VoxCPM2'],
                      ['Infra', 'Celery queue-backed'],
                    ].map(([layer, detail]) => (
                      <div key={layer} className="flex items-baseline gap-3">
                        <span className="w-8 shrink-0 font-mono text-xs font-semibold uppercase tracking-wider text-[#8d8d8d]">{layer}</span>
                        <span className="font-mono text-sm text-[#161616]">{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <VoiceDemoStrip />

                {/* Runtime — 3-col compact grid */}
                <div className="grid grid-cols-3 divide-x divide-[#e0e0e0]">
                  <div className="px-4 py-3">
                    <div className="carbon-label">ASR</div>
                    <div className="mt-1 font-mono text-xs font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="carbon-label">TTS</div>
                    <div className="mt-1 font-mono text-xs font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="carbon-label">Deck</div>
                    <div className="mt-1 font-mono text-xs font-medium text-arclogi-primary">secured</div>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* How it works — connected 3-step pipeline (Input → Process → Output) */}
        <section className="bg-white py-20">
          <div className="carbon-container">
            <div className="mb-12 flex items-end justify-between gap-4">
              <div className="carbon-label">How it works</div>
              <div className="hidden font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f] md:block">
                Input → Process → Output
              </div>
            </div>

            {/* gap-px + shared bg paints the hairline dividers. The flow arrows
                are rendered as an overlay on this wrapper (NOT inside the cards)
                so they can straddle each divider without being clipped by the
                next card's stacking context. Desktop only — on the mobile
                vertical stack the cards read top-to-bottom on their own. */}
            <div className="relative">
              <div className="grid grid-cols-1 gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
                {[
                  { num: '01', eyebrow: 'INPUT', title: 'Provide input', body: 'Upload audio, record from the microphone, or enter Nepali text for synthesis.', Icon: WaveIcon },
                  { num: '02', eyebrow: 'PROCESS', title: 'Run inference', body: 'The ASR or TTS engine processes the request with telemetry and queue awareness.', Icon: CpuIcon },
                  { num: '03', eyebrow: 'OUTPUT', title: 'Use output', body: 'Copy transcription, play synthesized audio, or download the generated WAV asset.', Icon: FileTextIcon },
                ].map((step, index) => (
                  <ScrollReveal key={step.num} y={16} delay={index * 0.12}>
                    <div className="group flex h-full flex-col bg-white p-6 transition-colors duration-200 hover:bg-[#fafafa] md:p-8">
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center bg-[#f4f4f4] text-arclogi-primary transition-colors duration-200 group-hover:bg-arclogi-primary group-hover:text-white">
                          <step.Icon className="h-5 w-5" />
                        </div>
                        <span className="select-none font-mono text-4xl font-normal leading-none text-[#e0e0e0] transition-colors duration-200 group-hover:text-[#c6c6c6] md:text-5xl">
                          {step.num}
                        </span>
                      </div>

                      <div className="carbon-label mt-6 text-arclogi-primary">{step.eyebrow}</div>
                      <h3 className="mt-1.5 font-sans text-xl font-semibold leading-tight text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary md:text-2xl">
                        {step.title}
                      </h3>
                      <p className="carbon-body mt-3 text-base leading-relaxed">{step.body}</p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>

              {/* Flow connectors — centred on the two column dividers (1/3, 2/3) */}
              {[1, 2].map((n) => (
                <span
                  key={n}
                  aria-hidden
                  style={{ left: `${(n / 3) * 100}%` }}
                  className="pointer-events-none absolute top-1/2 z-10 hidden h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#e0e0e0] bg-white text-arclogi-primary md:flex"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture — 3-row grid: ASR | TTS-suite (full-width), Telemetry | MLOps */}
        <section id="tech-specs" className="bg-[#f4f4f4] py-20">
          <div className="carbon-container mb-10">
            <div className="carbon-label">Architecture</div>
          </div>
          <div className="carbon-container grid grid-cols-1 gap-px bg-[#e0e0e0] md:grid-cols-2">

            {/* ASR tile */}
            <ScrollReveal y={16} delay={0}>
              <div className="group h-full bg-white p-6 md:p-8 transition-all duration-200 hover:bg-[#fafafa]">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4] text-[#000] transition-colors duration-200 group-hover:bg-arclogi-primary/10">
                  <AsrIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />
                </div>
                <div className="carbon-label mb-1 transition-colors duration-200 group-hover:text-arclogi-primary">ASR</div>
                <h3 className="mb-2 font-sans text-xl font-semibold text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">Wav2Vec2 MMS-300M · v1.4.0</h3>
                <p className="carbon-body text-sm leading-relaxed">Fine-tuned Nepali speech recognition with KenLM 4-gram rescoring — 9.01% WER, 2.35% CER on a 3,947-utterance held-out test set.</p>
                <div className="mt-4 space-y-1">
                  {[['Base model', 'facebook/mms-300m'], ['Decoder', 'KenLM 4-gram unpruned'], ['Test set', '3,947 utterances'], ['WER', '9.01%'], ['CER', '2.35%']].map(([k, v]) => (
                    <div key={k} className="flex items-baseline gap-2">
                      <span className="w-24 shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{k}</span>
                      <span className="font-mono text-xs text-[#525252]">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 bg-[#f4f4f4] px-3 py-2.5 font-mono text-xs tracking-wide text-[#6f6f6f] transition-colors duration-200 group-hover:bg-arclogi-primary/5 group-hover:text-arclogi-primary">
                  MODEL&nbsp; wav2vec2-mms300m-nepali&nbsp; WER 9.01%
                </div>
              </div>
            </ScrollReveal>

            {/* Telemetry tile — right of ASR */}
            <ScrollReveal y={16} delay={0.08}>
              <div className="group h-full bg-white p-6 md:p-8 transition-all duration-200 hover:bg-[#fafafa]">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4] text-[#000] transition-colors duration-200 group-hover:bg-arclogi-primary/10">
                  <TelemetryIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />
                </div>
                <div className="carbon-label mb-1 transition-colors duration-200 group-hover:text-arclogi-primary">Telemetry</div>
                <h3 className="mb-2 font-sans text-xl font-semibold text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">Live Runtime Signals</h3>
                <p className="carbon-body text-sm leading-relaxed">Real-time compute, latency, queue, memory, and model usage observability through the control plane.</p>
              </div>
            </ScrollReveal>

            {/* TTS Engine Suite — full-width tile spanning 2 cols */}
            <ScrollReveal y={16} delay={0.16} className="md:col-span-2">
              <div className="group bg-white p-6 md:p-8 transition-all duration-200 hover:bg-[#fafafa]">
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center bg-[#f4f4f4] text-[#000] transition-colors duration-200 group-hover:bg-arclogi-primary/10">
                    <TtsIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />
                  </div>
                  <div>
                    <div className="carbon-label transition-colors duration-200 group-hover:text-arclogi-primary">TTS Engine Suite</div>
                    <h3 className="font-sans text-xl font-semibold text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">Dual Neural Synthesis — VITS · VoxCPM2</h3>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-px bg-[#e0e0e0] md:grid-cols-2">
                  {/* VITS card */}
                  <div className="bg-white p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="bg-arclogi-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-arclogi-primary">VITS</span>
                      <span className="font-mono text-xs text-[#8d8d8d]">arclogi-vits-v1</span>
                    </div>
                    <p className="carbon-body mb-4 text-sm leading-relaxed">Multi-speaker neural Nepali TTS trained end-to-end on studio-quality Nepali speech corpora. Delivers natural prosody with four selectable voice personas — two female, two male — directly from text input.</p>
                    <div className="space-y-1">
                      {[
                        ['Architecture', 'VITS (end-to-end)'],
                        ['Speakers', '4 voices (2F · 2M)'],
                        ['Sample rate', '22,050 Hz'],
                        ['Parameters', '86.4 M'],
                        ['Inference', 'Local GPU (CUDA)'],
                        ['Output', 'WAV · browser playback'],
                      ].map(([k, v]) => (
                        <div key={k} className="flex items-baseline gap-2">
                          <span className="w-24 shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{k}</span>
                          <span className="font-mono text-xs text-[#525252]">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 bg-[#f4f4f4] px-3 py-2.5 font-mono text-xs tracking-wide text-[#6f6f6f]">
                      ENGINE&nbsp; vits-nepali-multispeaker&nbsp; VOICES 4
                    </div>
                  </div>
                  {/* VoxCPM2 card */}
                  <div className="bg-white p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="bg-[#a56eff]/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#a56eff]">VoxCPM2</span>
                      <span className="font-mono text-xs text-[#8d8d8d]">openbmb/VoxCPM2</span>
                    </div>
                    <p className="carbon-body mb-4 text-sm leading-relaxed">Large-scale multilingual TTS foundation model from OpenBMB with zero-shot voice cloning capability. Runs as a dedicated sidecar service, giving Gunj high-expressiveness synthesis without retraining.</p>
                    <div className="space-y-1">
                      {[
                        ['Architecture', 'Diffusion-based LLM TTS'],
                        ['Capability', 'Zero-shot voice cloning'],
                        ['Languages', 'Multilingual (incl. Nepali)'],
                        ['Dtype', 'auto (bf16 / fp16)'],
                        ['Inference', 'Sidecar · port 8200'],
                        ['Output', 'WAV · streaming-ready'],
                      ].map(([k, v]) => (
                        <div key={k} className="flex items-baseline gap-2">
                          <span className="w-24 shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{k}</span>
                          <span className="font-mono text-xs text-[#525252]">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 bg-[#f4f4f4] px-3 py-2.5 font-mono text-xs tracking-wide text-[#6f6f6f]">
                      ENGINE&nbsp; VoxCPM2&nbsp; MODE zero-shot-clone
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* MLOps tile */}
            <ScrollReveal y={16} delay={0.24} className="md:col-span-2">
              <div className="group h-full bg-white p-6 md:p-8 transition-all duration-200 hover:bg-[#fafafa]">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4] text-[#000] transition-colors duration-200 group-hover:bg-arclogi-primary/10">
                  <RegistryIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />
                </div>
                <div className="carbon-label mb-1 transition-colors duration-200 group-hover:text-arclogi-primary">MLOps</div>
                <h3 className="mb-2 font-sans text-xl font-semibold text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">Dataset And Model Registry</h3>
                <p className="carbon-body text-sm leading-relaxed">Training jobs, model version promotion, rollback, artifacts, and dataset governance for research teams.</p>
                <div className="mt-4 bg-[#f4f4f4] px-3 py-2.5 font-mono text-xs tracking-wide text-[#6f6f6f] transition-colors duration-200 group-hover:bg-arclogi-primary/5 group-hover:text-arclogi-primary">
                  QUEUE&nbsp; training_queue&nbsp; POOL&nbsp; solo
                </div>
              </div>
            </ScrollReveal>

          </div>
        </section>

        {/* Command Ready — full-width header + bento grid */}
        <section className="bg-[#161616] py-20">
          <div className="carbon-container">
            <div className="mb-12">
              <div className="carbon-label mb-4 text-[#78a9ff]">Command Ready</div>
              <h2 className="mb-4 font-sans text-4xl font-semibold leading-tight text-white md:text-5xl">
                Start with the workspace. Scale through the command deck.
              </h2>
              <p className="carbon-body max-w-2xl text-base leading-relaxed text-[#a8a8a8]">
                Researchers and operators can use the same platform surface for everyday speech work and deeper model lifecycle tasks.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-px bg-[#2a2a2a] sm:grid-cols-2">
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 md:p-8 flex flex-col justify-between min-h-[180px] md:min-h-[220px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0, duration: 0.4 }}
              >
                <div>
                  <GlobeIcon className="mb-4 h-6 w-6 text-arclogi-primary" />
                  <h3 className="mb-2 font-sans text-xl font-semibold text-white">Public Services</h3>
                  <p className="carbon-body text-sm leading-relaxed text-[#a8a8a8]">Build Nepali language voice access for government and enterprise workflows.</p>
                </div>
                <Link
                  to="/dashboard"
                  className="group/vla mt-auto flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs uppercase tracking-widest text-arclogi-primary transition-colors duration-150 hover:text-white"
                >
                  Voice Access Layer
                  <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover/vla:translate-x-1" />
                </Link>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 flex items-center min-h-[140px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.1, duration: 0.4 }}
              >
                <div className="flex items-center gap-4">
                  <WaveIcon className="h-5 w-5 shrink-0 text-arclogi-primary" />
                  <div>
                    <h3 className="font-sans text-base font-semibold text-white">Media Operations</h3>
                    <p className="carbon-body mt-1 text-sm text-[#a8a8a8]">Transcripts and generated speech for Nepali content pipelines.</p>
                  </div>
                </div>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 flex items-center min-h-[140px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.2, duration: 0.4 }}
              >
                <div className="flex items-center gap-4">
                  <ShieldIcon className="h-5 w-5 shrink-0 text-arclogi-primary" />
                  <div>
                    <h3 className="font-sans text-base font-semibold text-white">Secure Admin</h3>
                    <p className="carbon-body mt-1 text-sm text-[#a8a8a8]">2FA, roles, audit logs, and live feature controls for governed deployment.</p>
                  </div>
                </div>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 md:p-8 flex flex-col justify-between min-h-[180px] md:min-h-[220px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.3, duration: 0.4 }}
              >
                <div>
                  <CoinsIcon className="mb-4 h-6 w-6 text-arclogi-primary" />
                  <h3 className="mb-2 font-sans text-xl font-semibold text-white">Fast Prototyping</h3>
                  <p className="carbon-body text-sm leading-relaxed text-[#a8a8a8]">Test speech recognition and synthesis quickly from a browser workspace.</p>
                </div>
                {isLoggedIn && (
                  <Link
                    to="/dashboard"
                    className="group/bw mt-auto flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs uppercase tracking-widest text-arclogi-primary transition-colors duration-150 hover:text-white"
                  >
                    Browser Workspace
                    <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover/bw:translate-x-1" />
                  </Link>
                )}
              </motion.div>
            </div>
          </div>
        </section>

        <section className="bg-white py-12 md:py-16">
          <div className="carbon-container flex flex-col justify-between gap-6 border-t border-[#e0e0e0] pt-8 md:flex-row md:items-center">
            <div>
              <div className="carbon-label mb-2">Next step</div>
              <h2 className="carbon-heading text-3xl">Run a Nepali speech job.</h2>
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
};

export default Home;
