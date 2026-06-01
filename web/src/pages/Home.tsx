import { useRef, useState } from 'react';
import { Activity, ArrowRight, Database, Globe, Mic, Pause, Play, Shield, Volume2, Waves, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';


/* Equalizer bar params — computed once at module load (no per-render randomness). */
const EQ_BARS = Array.from({ length: 20 }, (_, i) => {
  const idle = 4 + Math.round(Math.abs(Math.sin(i * 1.3)) * 7);
  const peak = 12 + Math.round(Math.abs(Math.sin(i * 0.6 + 0.8)) * 22);
  return {
    idleSeq: [idle, idle + 3, idle, idle + 5, idle],
    peakSeq: [peak * 0.4, peak, peak * 0.55, peak * 0.9, peak * 0.4],
    dur: 1.0 + (i % 6) * 0.16,
    delay: (i % 9) * 0.07,
  };
});

/* Voice-demo strip — a section inside the hero card; plays a pre-rendered Sita intro. */
const VoiceDemoStrip = () => {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      a.currentTime = 0;
      a.play().catch(() => undefined);
    } else {
      a.pause();
    }
  };

  return (
    <div className="border-b border-[#e0e0e0] px-7 py-6">
      <audio
        ref={audioRef}
        src="/gunj-intro.wav"
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="mb-3 flex items-center justify-between">
        <span className="carbon-label">Voice demo</span>
        <span className="carbon-label text-arclogi-primary">Sita · नेपाली</span>
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label="Play Nepali voice demo"
        aria-pressed={playing}
        className="group flex w-full items-center gap-3 text-left"
      >
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-arclogi-primary text-white transition-colors group-hover:bg-[#0353e9]">
          {playing
            ? <Pause className="h-4 w-4 fill-current" />
            : <Play className="h-4 w-4 translate-x-[1px] fill-current" />}
        </span>
        <span className="flex h-8 flex-1 items-center gap-[3px]" aria-hidden>
          {EQ_BARS.map((b, i) => (
            <motion.span
              key={i}
              className="flex-1 rounded-full bg-arclogi-primary"
              animate={{ height: playing ? b.peakSeq : b.idleSeq }}
              transition={{
                duration: playing ? b.dur * 0.6 : b.dur * 1.7,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: b.delay,
              }}
            />
          ))}
        </span>
      </button>
      <div className="mt-2.5 flex justify-between font-mono text-xs text-[#525252]">
        <span>{playing ? 'Playing — Gunj speaking' : 'Hear Gunj speak'}</span>
        <span className="text-arclogi-primary">{playing ? 'live' : 'tap to play'}</span>
      </div>
    </div>
  );
};

const Home = () => {
  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <section className="relative flex min-h-[calc(100vh-3.5rem)] items-center border-b border-[#e0e0e0] bg-white py-16 md:py-20">
          <div className="carbon-container grid w-full gap-8 lg:grid-cols-12 lg:items-start">
            <ScrollReveal y={12} className="flex flex-col justify-center lg:col-span-6">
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
                <div className="mt-12 flex divide-x divide-[#e0e0e0] border border-[#e0e0e0] bg-[#f4f4f4]">
                  <div className="flex flex-1 flex-col items-center gap-0.5 px-5 py-4 md:flex-row md:items-baseline md:gap-2.5">
                    <span className="font-mono text-3xl font-semibold text-[#000000]">9.01%</span>
                    <span className="carbon-label">WER</span>
                  </div>
                  <div className="flex flex-1 flex-col items-center gap-0.5 px-5 py-4 md:flex-row md:items-baseline md:gap-2.5">
                    <span className="font-mono text-3xl font-semibold text-[#000000]">4</span>
                    <span className="carbon-label">Neural voices</span>
                  </div>
                  <div className="flex flex-1 items-center justify-center px-5 py-4 md:justify-start">
                    <span className="font-mono text-sm font-semibold text-[#000000]">Nepal Made</span>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1} y={12} className="flex flex-col lg:col-span-6">
              <div className="carbon-card overflow-hidden">
                {/* Card header */}
                <div className="flex items-center justify-between border-b border-[#e0e0e0] px-8 py-3">
                  <span className="carbon-label">Gunj · platform</span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#24a148]" />
                    <span className="font-mono text-[10px] text-[#525252]">live</span>
                  </span>
                </div>

                {/* Platform capability stats */}
                <div className="flex border-b border-[#e0e0e0]">
                  <div className="flex flex-1 flex-col justify-center border-r border-[#e0e0e0] px-8 py-6">
                    <div className="font-mono text-5xl font-normal leading-none text-[#000000]">ASR + TTS</div>
                    <div className="carbon-label mt-3">Dual speech engines</div>
                  </div>
                  <div className="flex flex-col justify-center px-7 py-6">
                    <div className="font-mono text-2xl font-normal text-[#000000]">Nepali</div>
                    <div className="carbon-label mt-1.5">Language</div>
                    <div className="mt-4 border-t border-[#e0e0e0] pt-4">
                      <div className="font-mono text-lg font-semibold text-[#000000]">16kHz</div>
                      <div className="carbon-label mt-1">Sample rate</div>
                    </div>
                  </div>
                </div>

                {/* Model stack */}
                <div className="border-b border-[#e0e0e0] px-8 py-4">
                  <div className="carbon-label mb-2.5">Model stack</div>
                  <div className="space-y-2">
                    {[
                      ['ASR', 'Wav2Vec2 MMS-300M'],
                      ['LM', 'KenLM 4-gram unpruned'],
                      ['TTS', 'VITS multi-speaker'],
                      ['Infra', 'Celery queue-backed'],
                    ].map(([layer, detail]) => (
                      <div key={layer} className="flex items-baseline gap-3">
                        <span className="w-10 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{layer}</span>
                        <span className="font-mono text-sm text-[#161616]">{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <VoiceDemoStrip />

                {/* Runtime — 3-col compact grid */}
                <div className="grid grid-cols-3 divide-x divide-[#e0e0e0]">
                  <div className="px-6 py-4">
                    <div className="carbon-label">ASR</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-6 py-4">
                    <div className="carbon-label">TTS</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-6 py-4">
                    <div className="carbon-label">Deck</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-arclogi-primary">secured</div>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* How it works — symmetric 3-col editorial rows */}
        <section className="bg-white py-20">
          <div className="carbon-container">
            <div className="carbon-label mb-12">How it works</div>
            {[
              { num: '01', eyebrow: 'INPUT', title: 'Provide input', body: 'Upload audio, record from the microphone, or enter Nepali text for synthesis.' },
              { num: '02', eyebrow: 'PROCESS', title: 'Run inference', body: 'The ASR or TTS engine processes the request with telemetry and queue awareness.' },
              { num: '03', eyebrow: 'OUTPUT', title: 'Use output', body: 'Copy transcription, play synthesized audio, or download the generated WAV asset.' },
            ].map((step, index) => (
              <ScrollReveal key={step.num} y={16} delay={index * 0.12}>
                <div className={`group grid grid-cols-3 items-start gap-8 py-10 border-l-2 border-l-transparent pl-4 -ml-4 transition-all duration-200 hover:border-l-arclogi-primary hover:bg-[#fafafa]${index < 2 ? ' border-b border-[#e0e0e0]' : ''}`}>
                  {/* Zone 1 — number + eyebrow (equal third) */}
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-[4rem] font-normal leading-none select-none text-[#e0e0e0] transition-colors duration-200 group-hover:text-[#c6c6c6]">
                      {step.num}
                    </span>
                    <div className="carbon-label text-arclogi-primary">{step.eyebrow}</div>
                  </div>
                  {/* Zone 2 — title (equal third) */}
                  <div className="pt-1">
                    <h3 className="font-sans text-2xl font-semibold leading-tight text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">
                      {step.title}
                    </h3>
                  </div>
                  {/* Zone 3 — body (equal third) */}
                  <div className="flex items-start gap-2 pt-1">
                    <ArrowRight className="mt-[3px] h-4 w-4 shrink-0 text-arclogi-primary transition-transform duration-200 group-hover:translate-x-1" />
                    <p className="carbon-body text-sm leading-relaxed">{step.body}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Architecture — asymmetric 2-row tile grid */}
        <section id="tech-specs" className="bg-[#f4f4f4] py-20">
          <div className="carbon-container mb-10">
            <div className="carbon-label">Architecture</div>
          </div>
          <div className="carbon-container grid grid-cols-12 gap-px bg-[#e0e0e0]">
            <ScrollReveal y={16} delay={0} className="col-span-12 md:col-span-7">
              <div className="h-full border-t-2 border-t-arclogi-primary bg-white p-8">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4]"><Mic className="h-4 w-4 text-[#000]" /></div>
                <div className="carbon-label mb-1">ASR</div>
                <h3 className="mb-2 font-sans text-lg font-semibold text-[#000000]">Wav2Vec2 MMS-300M · v1.4.0</h3>
                <p className="carbon-body text-xs leading-relaxed">Fine-tuned Nepali speech recognition with KenLM 4-gram rescoring — 9.01% WER, 2.35% CER on a 3,947-utterance held-out test set.</p>
                <div className="mt-4 bg-[#f4f4f4] px-3 py-2 font-mono text-[10px] tracking-wide text-[#6f6f6f]">
                  MODEL&nbsp;&nbsp;wav2vec2-mms300m-nepali&nbsp;&nbsp;WER 9.01%
                </div>
              </div>
            </ScrollReveal>
            <ScrollReveal y={16} delay={0.08} className="col-span-12 md:col-span-5">
              <div className="h-full border-t-2 border-t-arclogi-primary bg-white p-8">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4]"><Volume2 className="h-4 w-4 text-[#000]" /></div>
                <div className="carbon-label mb-1">TTS</div>
                <h3 className="mb-2 font-sans text-lg font-semibold text-[#000000]">VITS Multi-Speaker · arclogi-vits-v1</h3>
                <p className="carbon-body text-xs leading-relaxed">Multi-speaker neural Nepali text-to-speech with four selectable voices — two female, two male — browser playback, and downloadable WAV output.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal y={16} delay={0.16} className="col-span-12 md:col-span-5">
              <div className="h-full border-t-2 border-t-[#8d8d8d] bg-white p-8">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4]"><Activity className="h-4 w-4 text-[#000]" /></div>
                <div className="carbon-label mb-1">Telemetry</div>
                <h3 className="mb-2 font-sans text-lg font-semibold text-[#000000]">Live Runtime Signals</h3>
                <p className="carbon-body text-xs leading-relaxed">Real-time compute, latency, queue, memory, and model usage observability through the control plane.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal y={16} delay={0.24} className="col-span-12 md:col-span-7">
              <div className="h-full border-t-2 border-t-[#8d8d8d] bg-white p-8">
                <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4]"><Database className="h-4 w-4 text-[#000]" /></div>
                <div className="carbon-label mb-1">MLOps</div>
                <h3 className="mb-2 font-sans text-lg font-semibold text-[#000000]">Dataset And Model Registry</h3>
                <p className="carbon-body text-xs leading-relaxed">Training jobs, model version promotion, rollback, artifacts, and dataset governance for research teams.</p>
                <div className="mt-4 bg-[#f4f4f4] px-3 py-2 font-mono text-[10px] tracking-wide text-[#6f6f6f]">
                  QUEUE&nbsp;&nbsp;training_queue&nbsp;&nbsp;POOL&nbsp;&nbsp;solo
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
              <p className="carbon-body max-w-2xl text-sm leading-relaxed text-[#a8a8a8]">
                Researchers and operators can use the same platform surface for everyday speech work and deeper model lifecycle tasks.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-px bg-[#2a2a2a]">
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-8 flex flex-col justify-between min-h-[220px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0, duration: 0.4 }}
              >
                <div>
                  <Globe className="mb-4 h-6 w-6 text-arclogi-primary" />
                  <h3 className="mb-2 font-sans text-xl font-semibold text-white">Public Services</h3>
                  <p className="carbon-body text-xs leading-relaxed text-[#a8a8a8]">Build Nepali language voice access for government and enterprise workflows.</p>
                </div>
                <div className="mt-auto border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-widest text-arclogi-primary">Voice Access Layer</div>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 flex items-center min-h-[140px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.1, duration: 0.4 }}
              >
                <div className="flex items-center gap-4">
                  <Waves className="h-5 w-5 shrink-0 text-arclogi-primary" />
                  <div>
                    <h3 className="font-sans text-base font-semibold text-white">Media Operations</h3>
                    <p className="carbon-body mt-1 text-xs text-[#a8a8a8]">Transcripts and generated speech for Nepali content pipelines.</p>
                  </div>
                </div>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 flex items-center min-h-[140px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.2, duration: 0.4 }}
              >
                <div className="flex items-center gap-4">
                  <Shield className="h-5 w-5 shrink-0 text-arclogi-primary" />
                  <div>
                    <h3 className="font-sans text-base font-semibold text-white">Secure Admin</h3>
                    <p className="carbon-body mt-1 text-xs text-[#a8a8a8]">2FA, roles, audit logs, and live feature controls for governed deployment.</p>
                  </div>
                </div>
              </motion.div>
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-8 flex flex-col justify-between min-h-[220px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0.3, duration: 0.4 }}
              >
                <div>
                  <Zap className="mb-4 h-6 w-6 text-arclogi-primary" />
                  <h3 className="mb-2 font-sans text-xl font-semibold text-white">Fast Prototyping</h3>
                  <p className="carbon-body text-xs leading-relaxed text-[#a8a8a8]">Test speech recognition and synthesis quickly from a browser workspace.</p>
                </div>
                <div className="mt-auto border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-widest text-arclogi-primary">Browser Workspace</div>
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
