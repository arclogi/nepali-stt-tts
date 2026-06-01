import { useRef, useState } from 'react';
import { Activity, ArrowRight, Database, Globe, Mic, Pause, Play, Shield, Volume2, Waves, Zap } from 'lucide-react';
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
          <div className="carbon-container grid w-full gap-8 lg:grid-cols-12 lg:items-stretch">
            <ScrollReveal y={12} className="flex flex-col justify-center lg:col-span-6">
              <div>
                <div className="carbon-label mb-6 text-arclogi-primary">Enterprise Nepali Speech Intelligence</div>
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
                  <div className="flex flex-1 items-baseline gap-2.5 px-5 py-4">
                    <span className="font-mono text-3xl font-semibold text-[#000000]">9.01%</span>
                    <span className="carbon-label">WER</span>
                  </div>
                  <div className="flex flex-1 items-baseline gap-2.5 px-5 py-4">
                    <span className="font-mono text-3xl font-semibold text-[#000000]">4</span>
                    <span className="carbon-label">Neural voices</span>
                  </div>
                  <div className="flex items-center px-5 py-4">
                    <span className="font-mono text-sm font-semibold text-[#000000]">Nepal Made</span>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1} y={12} className="flex flex-col lg:col-span-6">
              <div className="carbon-card flex h-full flex-col overflow-hidden">
                {/* Card header */}
                <div className="flex items-center justify-between border-b border-[#e0e0e0] px-8 py-4">
                  <span className="carbon-label">Gunj · platform</span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#24a148]" />
                    <span className="font-mono text-[10px] text-[#525252]">live</span>
                  </span>
                </div>

                {/* Platform capability stats */}
                <div className="flex border-b border-[#e0e0e0]">
                  <div className="flex flex-1 flex-col justify-center border-r border-[#e0e0e0] px-8 py-8">
                    <div className="font-mono text-5xl font-normal leading-none text-[#000000]">ASR + TTS</div>
                    <div className="carbon-label mt-3">Dual speech engines</div>
                  </div>
                  <div className="flex flex-col justify-center px-7 py-8">
                    <div className="font-mono text-2xl font-normal text-[#000000]">Nepali</div>
                    <div className="carbon-label mt-2">Language</div>
                  </div>
                </div>

                {/* Metrics strip */}
                <div className="flex divide-x divide-[#e0e0e0] border-b border-[#e0e0e0]">
                  {[
                    ['9.01%', 'WER · test set'],
                    ['< 2s', 'Avg. synthesis'],
                    ['REST', 'API access'],
                  ].map(([val, label]) => (
                    <div key={val} className="flex-1 px-5 py-4">
                      <div className="font-mono text-lg font-semibold text-[#000000]">{val}</div>
                      <div className="carbon-label mt-1">{label}</div>
                    </div>
                  ))}
                </div>

                {/* Voice cards */}
                <div className="border-b border-[#e0e0e0] px-8 py-5">
                  <div className="carbon-label mb-3">Available voices</div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { name: 'Sita', native: 'सिता', gender: 'Female' },
                      { name: 'Gita', native: 'गीता', gender: 'Female' },
                      { name: 'Bibek', native: 'विवेक', gender: 'Male' },
                      { name: 'Prakash', native: 'प्रकाश', gender: 'Male' },
                    ].map((v) => (
                      <div key={v.name} className="border border-[#e0e0e0] bg-[#f4f4f4] px-3 py-3">
                        <div className="text-sm font-semibold text-[#000000]">{v.name}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#525252]">{v.native}</div>
                        <div className="mt-2 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{v.gender}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <VoiceDemoStrip />

                {/* Runtime — 3-col compact grid */}
                <div className="grid grid-cols-3 divide-x divide-[#e0e0e0]">
                  <div className="px-6 py-5">
                    <div className="carbon-label">ASR</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-6 py-5">
                    <div className="carbon-label">TTS</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-[#24a148]">ready</div>
                  </div>
                  <div className="px-6 py-5">
                    <div className="carbon-label">Deck</div>
                    <div className="mt-1.5 font-mono text-sm font-medium text-arclogi-primary">secured</div>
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
