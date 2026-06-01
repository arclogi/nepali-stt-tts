import { useRef, useState } from 'react';
import {
  Activity, ArrowRight, Database, Globe, Mic,
  Pause, Play, Shield, Volume2, Waves, Zap,
  Radio, Cpu,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { NeuralGrid, NoiseTexture, PageTransition, ScrollReveal } from '../components/VisualElements';

const architectureTiles = [
  {
    icon: <Mic className="h-5 w-5" />,
    label: 'ASR',
    title: 'Wav2Vec2 MMS-300M · v1.4.0',
    body: 'Fine-tuned Nepali speech recognition with KenLM 4-gram rescoring — 9.01% WER, 2.35% CER on a 3,947-utterance held-out test set.',
  },
  {
    icon: <Volume2 className="h-5 w-5" />,
    label: 'TTS',
    title: 'VITS Multi-Speaker · arclogi-vits-v1',
    body: 'Multi-speaker neural Nepali text-to-speech with four selectable voices — two female, two male — browser playback, and downloadable WAV output.',
  },
  {
    icon: <Activity className="h-5 w-5" />,
    label: 'Telemetry',
    title: 'Live Runtime Signals',
    body: 'Real-time compute, latency, queue, memory, and model usage observability through the control plane.',
  },
  {
    icon: <Database className="h-5 w-5" />,
    label: 'MLOps',
    title: 'Dataset And Model Registry',
    body: 'Training jobs, model version promotion, rollback, artifacts, and dataset governance for research teams.',
  },
];

const useCases = [
  { icon: <Globe className="h-5 w-5" />, title: 'Public Services', body: 'Build Nepali language voice access for government and enterprise workflows.' },
  { icon: <Waves className="h-5 w-5" />, title: 'Media Operations', body: 'Create transcripts and generated speech for Nepali content pipelines.' },
  { icon: <Shield className="h-5 w-5" />, title: 'Secure Admin', body: 'Use 2FA, roles, audit logs, and live feature controls for governed deployment.' },
  { icon: <Zap className="h-5 w-5" />, title: 'Fast Prototyping', body: 'Test speech recognition and synthesis quickly from a browser workspace.' },
];

/* Equalizer bar params — computed once at module load (no per-render randomness). */
const EQ_BARS = Array.from({ length: 28 }, (_, i) => {
  const idle = 3 + Math.round(Math.abs(Math.sin(i * 1.3)) * 6);
  const peak = 14 + Math.round(Math.abs(Math.sin(i * 0.6 + 0.8)) * 28);
  return {
    idleSeq: [idle, idle + 3, idle, idle + 5, idle],
    peakSeq: [peak * 0.4, peak, peak * 0.55, peak * 0.9, peak * 0.4],
    dur: 0.9 + (i % 6) * 0.14,
    delay: (i % 9) * 0.06,
  };
});

/* Capability chips — marquee row */
const CHIPS = [
  'Wav2Vec2 MMS-300M', 'KenLM 4-gram LM', 'VITS Multi-Speaker',
  '9.01% WER', '2.35% CER', '4 Neural Voices', '22.05 kHz Output',
  'Redis + Celery', 'FastAPI Gateway', 'MLflow Tracking', 'Hot-swap Models',
  'Shadow Deployment', 'Role-based Access', 'JWT + 2FA',
];

/* Status rows for card */
const STATUS_ROWS = [
  { label: 'ASR engine', value: 'ready', color: '#24a148' },
  { label: 'TTS engine', value: 'ready', color: '#24a148' },
  { label: 'Command deck', value: 'secured', color: '#0f62fe' },
  { label: 'Model registry', value: 'arclogi-v1', color: '#78a9ff' },
];

/* Dark voice demo for the card */
const DarkVoiceDemoStrip = () => {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) { a.currentTime = 0; a.play().catch(() => undefined); }
    else { a.pause(); }
  };

  return (
    <div className="border-b border-[#2a2a2a] px-5 py-5">
      <audio
        ref={audioRef}
        src="/gunj-intro.wav"
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="h-3 w-3 text-[#78a9ff]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">Voice Demo</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#78a9ff]">Sita · नेपाली</span>
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-label="Play Nepali voice demo"
        aria-pressed={playing}
        className="group flex w-full items-center gap-3 text-left"
      >
        <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center transition-colors ${playing ? 'bg-[#0353e9]' : 'bg-arclogi-primary group-hover:bg-[#0353e9]'}`}>
          {playing
            ? <Pause className="h-4 w-4 fill-current text-white" />
            : <Play className="h-4 w-4 translate-x-[1px] fill-current text-white" />}
        </span>
        <span className="flex h-9 flex-1 items-center gap-[2.5px]" aria-hidden>
          {EQ_BARS.map((b, i) => (
            <motion.span
              key={i}
              className="flex-1 rounded-full"
              style={{ backgroundColor: playing ? '#0f62fe' : '#2a2a2a' }}
              animate={{ height: playing ? b.peakSeq : b.idleSeq }}
              transition={{
                duration: playing ? b.dur * 0.55 : b.dur * 1.8,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: b.delay,
              }}
            />
          ))}
        </span>
      </button>

      <div className="mt-3 flex justify-between font-mono text-[11px]">
        <span className="text-[#525252]">{playing ? 'Synthesizing Nepali…' : 'Hear Gunj speak'}</span>
        <span className={playing ? 'text-[#24a148]' : 'text-arclogi-primary'}>
          {playing ? '● live' : 'tap to play'}
        </span>
      </div>
    </div>
  );
};

/* Pulsing live dot */
const LiveDot = ({ color = '#24a148' }: { color?: string }) => (
  <span className="relative flex h-2 w-2">
    <motion.span
      className="absolute inline-flex h-full w-full rounded-full"
      style={{ backgroundColor: color }}
      animate={{ scale: [1, 2.2, 1], opacity: [0.8, 0, 0.8] }}
      transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
    />
    <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
  </span>
);

const Home = () => {
  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        {/* ── HERO ─────────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden border-b border-[#e0e0e0] bg-white">

          {/* Animated scan line */}
          <motion.div
            className="pointer-events-none absolute left-0 right-0 z-0 h-[1px]"
            style={{ background: 'linear-gradient(90deg, transparent, #0f62fe22, #0f62fe55, #0f62fe22, transparent)' }}
            animate={{ top: ['8%', '92%'] }}
            transition={{ duration: 14, repeat: Infinity, repeatType: 'reverse', ease: 'linear' }}
          />

          {/* Vertical rule at container midpoint (decorative) */}
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#f0f0f0]" />

          <div className="carbon-container relative z-10">

            {/* ── Top overline */}
            <div className="flex items-center gap-2.5 border-b border-[#e0e0e0] py-5">
              <LiveDot />
              <span className="carbon-label text-arclogi-primary">Enterprise Nepali Speech Intelligence</span>
              <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.32px] text-[#c6c6c6]">ArcLogi · gunj.arclogi.com</span>
            </div>

            {/* ── Main grid */}
            <div className="grid gap-0 lg:grid-cols-12 lg:items-stretch">

              {/* Left: Headline + description + stats + CTAs */}
              <div className="flex flex-col justify-between gap-10 border-b border-[#e0e0e0] py-14 pr-0 lg:col-span-7 lg:border-b-0 lg:border-r lg:py-16 lg:pr-12 xl:py-20 xl:pr-16">

                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }}
                >
                  {/* Headline — Syne ExtraBold */}
                  <h1
                    style={{ fontFamily: "'Syne', 'IBM Plex Sans', sans-serif", fontWeight: 800 }}
                    className="text-[52px] leading-[0.92] tracking-[-0.02em] text-[#161616] md:text-[68px] xl:text-[82px]"
                  >
                    <span className="block">Gunj is the</span>
                    <span className="block text-arclogi-primary">operational</span>
                    <span className="block">voice platform</span>
                    <span className="block text-[#8d8d8d]">for Nepali ASR,</span>
                    <span className="block text-[#8d8d8d]">TTS &amp; governance.</span>
                  </h1>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
                  className="space-y-8"
                >
                  <p className="carbon-body max-w-lg text-[15px] leading-[1.7]">
                    Built by ArcLogi — a fine-tuned Wav2Vec2 acoustic model with KenLM 4-gram rescoring for ASR, and a multi-speaker VITS neural engine for TTS, served through a production FastAPI + Celery platform with live telemetry and MLOps controls.
                  </p>

                  {/* 4-stat grid */}
                  <div className="grid grid-cols-4 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                    {[
                      ['300M+', 'Parameters'],
                      ['9.01%', 'WER'],
                      ['4', 'Voices'],
                      ['22kHz', 'Output'],
                    ].map(([val, label]) => (
                      <div key={label} className="bg-white px-4 py-4">
                        <div className="font-mono text-xl font-semibold text-[#161616]">{val}</div>
                        <div className="carbon-label mt-1.5">{label}</div>
                      </div>
                    ))}
                  </div>

                  {/* CTAs */}
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link to="/dashboard#asr" className="carbon-button">
                      Try ASR
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link to="/dashboard#tts" className="carbon-button">
                      Try TTS
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link to="/pricing" className="carbon-button-ghost">
                      View pricing
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              </div>

              {/* Right: Live Command Card */}
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.7, delay: 0.15, ease: [0.25, 0.1, 0.25, 1] }}
                className="flex flex-col lg:col-span-5 lg:pl-10 xl:pl-12"
              >
                <div className="my-auto py-14 xl:py-20">
                  {/* Card — dark terminal */}
                  <div className="relative overflow-hidden border border-[#232323] bg-[#161616]">

                    {/* Subtle glow top edge */}
                    <div className="pointer-events-none absolute left-0 right-0 top-0 h-px bg-gradient-to-r from-transparent via-[#0f62fe55] to-transparent" />

                    {/* Card header */}
                    <div className="flex items-center justify-between border-b border-[#2a2a2a] px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <LiveDot />
                        <span className="font-mono text-[10px] uppercase tracking-[0.4px] text-[#6f6f6f]">
                          Live Intelligence Engine
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Cpu className="h-3 w-3 text-[#393939]" />
                        <span className="font-mono text-[10px] text-[#393939]">v1.4.0</span>
                      </div>
                    </div>

                    {/* Metric strip */}
                    <div className="grid grid-cols-3 border-b border-[#2a2a2a]">
                      {[
                        ['300M+', 'ASR params'],
                        ['9.01%', 'WER'],
                        ['16kHz', 'Pipeline'],
                      ].map(([val, label], i) => (
                        <div
                          key={label}
                          className={`px-5 py-5 ${i < 2 ? 'border-r border-[#2a2a2a]' : ''}`}
                        >
                          <div
                            style={{ fontFamily: "'Syne', monospace", fontWeight: 700 }}
                            className="text-2xl leading-none text-white"
                          >
                            {val}
                          </div>
                          <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.4px] text-[#525252]">
                            {label}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Voice demo */}
                    <DarkVoiceDemoStrip />

                    {/* Status rows */}
                    <div className="px-5 py-5 space-y-0">
                      <div className="mb-3 font-mono text-[9px] uppercase tracking-[0.4px] text-[#393939]">
                        Runtime Surface
                      </div>
                      {STATUS_ROWS.map((row, i) => (
                        <div
                          key={row.label}
                          className={`flex items-center justify-between py-2.5 ${i < STATUS_ROWS.length - 1 ? 'border-b border-[#1e1e1e]' : ''}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[10px] text-[#393939]">—</span>
                            <span className="font-mono text-xs text-[#6f6f6f]">{row.label}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {(row.color === '#24a148') && (
                              <motion.span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: row.color }}
                                animate={{ opacity: [1, 0.4, 1] }}
                                transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.4 }}
                              />
                            )}
                            <span className="font-mono text-xs" style={{ color: row.color }}>
                              {row.value}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Card footer */}
                    <div className="border-t border-[#1e1e1e] px-5 py-3 flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase tracking-[0.4px] text-[#2e2e2e]">
                        arclogi-vits-v1 · mms-300m
                      </span>
                      <Link
                        to="/dashboard"
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.32px] text-arclogi-primary transition-colors hover:text-white"
                      >
                        Open workspace
                        <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Below-card: architecture quick-ref */}
                  <div className="mt-4 grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                    {[
                      [<Mic className="h-3 w-3" />, 'ASR', 'Wav2Vec2 + KenLM'],
                      [<Volume2 className="h-3 w-3" />, 'TTS', 'VITS · 4 voices'],
                      [<Activity className="h-3 w-3" />, 'Telemetry', 'WebSocket live'],
                      [<Database className="h-3 w-3" />, 'MLOps', 'Registry + versioning'],
                    ].map(([icon, label, detail]) => (
                      <div key={String(label)} className="flex items-center gap-3 bg-[#f4f4f4] px-4 py-3">
                        <span className="text-arclogi-primary">{icon}</span>
                        <div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.32px] text-arclogi-primary">{String(label)}</div>
                          <div className="font-mono text-[10px] text-[#525252]">{String(detail)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>

            {/* ── Capability ticker */}
            <div className="border-t border-[#e0e0e0] py-4 overflow-hidden">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.4px] text-[#c6c6c6]">Stack</span>
              </div>
              <div className="relative flex overflow-hidden">
                <motion.div
                  className="flex flex-shrink-0 gap-3"
                  animate={{ x: ['0%', '-50%'] }}
                  transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
                >
                  {[...CHIPS, ...CHIPS].map((chip, i) => (
                    <span
                      key={i}
                      className="flex-shrink-0 border border-[#e0e0e0] bg-[#f4f4f4] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.32px] text-[#525252]"
                    >
                      {chip}
                    </span>
                  ))}
                </motion.div>
              </div>
            </div>

          </div>
        </section>

        {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
        <section className="carbon-band py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-8 grid gap-4 md:grid-cols-12">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">How it works</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">A compact speech workflow for Nepali audio teams.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Upload, record, or type Nepali language input. Gunj processes it through the neural pipeline and returns transcription or synthesized speech with operational metadata.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              {[
                ['01', 'Provide input', 'Upload audio, record from the microphone, or enter Nepali text for synthesis.'],
                ['02', 'Run inference', 'The ASR or TTS engine processes the request with telemetry and queue awareness.'],
                ['03', 'Use output', 'Copy transcription, play synthesized audio, or download the generated WAV asset.'],
              ].map(([step, title, body]) => (
                <div key={step} className="bg-white p-6">
                  <div className="font-mono text-sm text-arclogi-primary">{step}</div>
                  <h3 className="mt-6 text-xl font-semibold text-[#161616]">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#525252]">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── ARCHITECTURE ─────────────────────────────────────────────────── */}
        <section id="tech-specs" className="bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-8 grid gap-4 md:grid-cols-12">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Architecture</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Speech AI infrastructure with MLOps controls.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                The product surface supports public workspace use, authenticated command operations, model lifecycle work, and hardware observability.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 xl:grid-cols-4">
              {architectureTiles.map((tile) => (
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

        {/* ── DARK CTA ─────────────────────────────────────────────────────── */}
        <section className="carbon-dark py-12 md:py-16">
          <div className="carbon-container grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="carbon-label mb-4 text-[#78a9ff]">Command Ready</div>
              <h2 className="text-4xl font-light leading-tight text-white md:text-5xl">
                Start with the workspace. Scale through the command deck.
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-7 text-[#c6c6c6]">
                Researchers and operators can use the same platform surface for everyday speech work and deeper model lifecycle tasks.
              </p>
            </div>
            <div className="grid gap-px border border-[#393939] bg-[#393939] sm:grid-cols-2 lg:col-span-5">
              {useCases.map((item) => (
                <div key={item.title} className="bg-[#262626] p-6">
                  <div className="mb-5 flex h-10 w-10 items-center justify-center bg-[#393939] text-[#78a9ff]">{item.icon}</div>
                  <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#c6c6c6]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── BOTTOM CTA ───────────────────────────────────────────────────── */}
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
