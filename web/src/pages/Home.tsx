import { Activity, ArrowRight, Database, Globe, Mic, Shield, Volume2, Waves, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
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

const Home = () => {
  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <section className="relative border-b border-[#e0e0e0] bg-white py-16 md:py-24">
          <div className="carbon-container grid gap-10 lg:grid-cols-12 lg:items-end">
            <ScrollReveal y={12} className="lg:col-span-7">
              <div className="max-w-[920px]">
                <div className="carbon-label mb-6 text-arclogi-primary">Enterprise Nepali Speech Intelligence</div>
                <h1 className="carbon-display text-5xl md:text-6xl">
                  Gunj is the operational voice platform for Nepali ASR, TTS, and model governance.
                </h1>
                <p className="carbon-body carbon-readable mt-8">
                  Built by ArcLogi for high-fidelity speech recognition, neural synthesis, live telemetry, and production model operations.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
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

            <ScrollReveal delay={0.1} y={12} className="lg:col-span-5">
              <div className="carbon-card">
                <div className="grid grid-cols-2 border-b border-[#e0e0e0]">
                  <div className="border-r border-[#e0e0e0] p-6">
                    <div className="font-mono text-4xl font-normal text-[#161616]">300M+</div>
                    <div className="carbon-label mt-2">ASR parameters</div>
                  </div>
                  <div className="p-6">
                    <div className="font-mono text-4xl font-normal text-[#161616]">16kHz</div>
                    <div className="carbon-label mt-2">Audio pipeline</div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="carbon-label mb-3">Runtime Surface</div>
                  <div className="space-y-3 font-mono text-sm text-[#525252]">
                    <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>ASR engine</span><span className="text-[#24a148]">ready</span></div>
                    <div className="flex justify-between border-b border-[#e0e0e0] pb-2"><span>TTS engine</span><span className="text-[#24a148]">ready</span></div>
                    <div className="flex justify-between"><span>Command deck</span><span className="text-arclogi-primary">secured</span></div>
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
