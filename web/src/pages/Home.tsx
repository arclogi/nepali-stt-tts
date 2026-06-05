import { useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';
import { CoinsIcon } from '../components/CoinsIcon';
import { AsrIcon, TtsIcon, TelemetryIcon, RegistryIcon, GlobeIcon, WaveIcon, ShieldIcon, CpuIcon, FileTextIcon } from '../components/icons';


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
        <span className="carbon-label text-arclogi-primary">Gita · नेपाली</span>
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
                    <div className="carbon-label mt-2">Dual speech engines</div>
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
                      ['TTS', 'VITS multi-speaker'],
                      ['Infra', 'Celery queue-backed'],
                    ].map(([layer, detail]) => (
                      <div key={layer} className="flex items-baseline gap-3">
                        <span className="w-8 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{layer}</span>
                        <span className="font-mono text-xs text-[#161616]">{detail}</span>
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
                      <p className="carbon-body mt-3 text-sm leading-relaxed">{step.body}</p>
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

        {/* Architecture — symmetric 2×2 equal tile grid */}
        <section id="tech-specs" className="bg-[#f4f4f4] py-20">
          <div className="carbon-container mb-10">
            <div className="carbon-label">Architecture</div>
          </div>
          <div className="carbon-container grid grid-cols-1 gap-px bg-[#e0e0e0] md:grid-cols-2">
            {[
              { icon: <AsrIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />, label: 'ASR', title: 'Wav2Vec2 MMS-300M · v1.4.0', body: 'Fine-tuned Nepali speech recognition with KenLM 4-gram rescoring — 9.01% WER, 2.35% CER on a 3,947-utterance held-out test set.', note: 'MODEL  wav2vec2-mms300m-nepali  WER 9.01%', delay: 0 },
              { icon: <TtsIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />, label: 'TTS', title: 'VITS Multi-Speaker · arclogi-vits-v1', body: 'Multi-speaker neural Nepali text-to-speech with four selectable voices — two female, two male — browser playback, and downloadable WAV output.', note: '', delay: 0.08 },
              { icon: <TelemetryIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />, label: 'Telemetry', title: 'Live Runtime Signals', body: 'Real-time compute, latency, queue, memory, and model usage observability through the control plane.', note: '', delay: 0.16 },
              { icon: <RegistryIcon className="h-4 w-4 transition-colors duration-200 group-hover:text-arclogi-primary" />, label: 'MLOps', title: 'Dataset And Model Registry', body: 'Training jobs, model version promotion, rollback, artifacts, and dataset governance for research teams.', note: 'QUEUE  training_queue  POOL  solo', delay: 0.24 },
            ].map((tile) => (
              <ScrollReveal key={tile.label} y={16} delay={tile.delay}>
                <div className="group h-full bg-white p-6 md:p-8 transition-all duration-200 hover:bg-[#fafafa]">
                  <div className="mb-4 flex h-8 w-8 items-center justify-center bg-[#f4f4f4] text-[#000] transition-colors duration-200 group-hover:bg-arclogi-primary/10">
                    {tile.icon}
                  </div>
                  <div className="carbon-label mb-1 transition-colors duration-200 group-hover:text-arclogi-primary">{tile.label}</div>
                  <h3 className="mb-2 font-sans text-lg font-semibold text-[#000000] transition-colors duration-200 group-hover:text-arclogi-primary">{tile.title}</h3>
                  <p className="carbon-body text-xs leading-relaxed">{tile.body}</p>
                  {tile.note && (
                    <div className="mt-4 bg-[#f4f4f4] px-3 py-2 font-mono text-[10px] tracking-wide text-[#6f6f6f] transition-colors duration-200 group-hover:bg-arclogi-primary/5 group-hover:text-arclogi-primary">
                      {tile.note}
                    </div>
                  )}
                </div>
              </ScrollReveal>
            ))}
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
            <div className="grid grid-cols-1 gap-px bg-[#2a2a2a] sm:grid-cols-2">
              <motion.div
                className="border border-white/10 bg-[#1c1c1c] p-6 md:p-8 flex flex-col justify-between min-h-[180px] md:min-h-[220px]"
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: 0, duration: 0.4 }}
              >
                <div>
                  <GlobeIcon className="mb-4 h-6 w-6 text-arclogi-primary" />
                  <h3 className="mb-2 font-sans text-xl font-semibold text-white">Public Services</h3>
                  <p className="carbon-body text-xs leading-relaxed text-[#a8a8a8]">Build Nepali language voice access for government and enterprise workflows.</p>
                </div>
                <Link
                  to="/dashboard"
                  className="group/vla mt-auto flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-widest text-arclogi-primary transition-colors duration-150 hover:text-white"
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
                  <ShieldIcon className="h-5 w-5 shrink-0 text-arclogi-primary" />
                  <div>
                    <h3 className="font-sans text-base font-semibold text-white">Secure Admin</h3>
                    <p className="carbon-body mt-1 text-xs text-[#a8a8a8]">2FA, roles, audit logs, and live feature controls for governed deployment.</p>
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
                  <p className="carbon-body text-xs leading-relaxed text-[#a8a8a8]">Test speech recognition and synthesis quickly from a browser workspace.</p>
                </div>
                {isLoggedIn && (
                  <Link
                    to="/dashboard"
                    className="group/bw mt-auto flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-widest text-arclogi-primary transition-colors duration-150 hover:text-white"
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
