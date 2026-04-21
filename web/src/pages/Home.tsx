
import { Zap, ArrowRight, Play, Sparkles, Cpu, Activity, Waves, Mic, Volume2, Globe, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, FloatingOrbs, NoiseTexture, MagneticButton, ScrollReveal, PageTransition } from '../components/VisualElements';

const Home = () => {
  const scrollToTech = () => {
    document.getElementById('tech-specs')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <PageTransition>
      <div className="relative min-h-screen">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />
        
        {/* ─── Hero Section ─── */}
        <section className="relative pt-24 pb-12 lg:pt-32 lg:pb-20 px-4 flex items-center justify-center">
          <div className="max-w-7xl mx-auto text-center z-10">
            <ScrollReveal>
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-6 font-bold uppercase tracking-widest text-[10px] text-arclogi-primary">
                <Sparkles className="h-4 w-4" />
                <span>Enterprise Speech Intelligence</span>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <h1 className="text-6xl md:text-8xl font-bold tracking-tight mb-6 leading-[1.1] text-gray-900">
                Gunj. <br />
                <span className="text-arclogi-primary">The Nepali Audio Standard.</span>
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mb-10 font-medium leading-relaxed">
                The high-fidelity neural engine for Nepali speech recognition and synthesis. Engineered by ArcLogi for precision, scale, and absolute clarity.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <div className="flex flex-col sm:flex-row justify-center items-center gap-6">
                <Link to="/dashboard" className="block cursor-pointer">
                  <MagneticButton 
                    as="div"
                    className="group relative px-12 py-5 bg-gray-900 text-white rounded-full font-bold text-lg overflow-hidden shadow-lg hover:bg-arclogi-primary transition-all active:scale-95 flex items-center justify-center cursor-pointer"
                  >
                    <span className="relative z-10 flex items-center justify-center whitespace-nowrap">
                      Enter Workspace <ArrowRight className="ml-3 h-6 w-6" />
                    </span>
                  </MagneticButton>
                </Link>
                <button 
                  onClick={scrollToTech}
                  className="group flex items-center px-8 py-5 rounded-full bg-white border border-slate-200 text-lg font-bold text-slate-700 hover:text-arclogi-primary hover:border-arclogi-primary/30 hover:shadow-lg transition-all cursor-pointer"
                >
                  <div className="mr-3 p-2 rounded-full bg-slate-100 group-hover:bg-arclogi-primary/10 transition-all">
                      <Play className="h-4 w-4 fill-current text-slate-600 group-hover:text-arclogi-primary" />
                  </div>
                  Architecture Details
                </button>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ─── How It Works ─── */}
        <section className="py-20 px-4 relative">
          <div className="max-w-5xl mx-auto">
            <ScrollReveal>
              <div className="text-center mb-16">
                <h2 className="text-4xl md:text-5xl font-bold mb-4 text-gray-900 tracking-tight">Get started in 3 easy steps.</h2>
                <p className="text-lg text-slate-500 max-w-xl mx-auto font-medium">
                  From audio to text, or text to voice — our neural pipeline handles everything.
                </p>
              </div>
            </ScrollReveal>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  step: 1,
                  icon: <Mic className="h-7 w-7 text-arclogi-primary" />,
                  title: "Upload, Record, or Type",
                  desc: "Upload a WAV, MP3, or FLAC file, record directly from your microphone—or input your text to synthesize professional Nepali speech."
                },
                {
                  step: 2,
                  icon: <Cpu className="h-7 w-7 text-arclogi-primary" />,
                  title: "Neural Engine Processes",
                  desc: "Our Wav2Vec2 XLSR model and VITS synthesizer process your input with industry-grade precision and low latency."
                },
                {
                  step: 3,
                  icon: <Volume2 className="h-7 w-7 text-arclogi-primary" />,
                  title: "Get Your Results",
                  desc: "Receive accurate Nepali transcription or download studio-quality synthesized WAV audio, ready for use."
                }
              ].map((item) => (
                <ScrollReveal key={item.step} delay={item.step * 0.1}>
                  <div className="relative p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group text-center">
                    {/* Step Number */}
                    <div className="w-12 h-12 rounded-full bg-arclogi-primary text-white flex items-center justify-center text-lg font-black mx-auto mb-6 shadow-lg shadow-arclogi-primary/20 group-hover:scale-110 transition-transform">
                      {item.step}
                    </div>
                    <div className="p-3 rounded-2xl bg-arclogi-primary/5 w-fit mx-auto mb-5">
                      {item.icon}
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-gray-900">{item.title}</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Feature Cards ─── */}
        <section id="tech-specs" className="py-20 px-4 relative bg-white/50 border-t border-slate-100">
           <div className="max-w-7xl mx-auto">
              <ScrollReveal>
                <div className="mb-12 text-center">
                    <h2 className="text-4xl md:text-6xl font-bold mb-4 text-gray-900 tracking-tight">Underlying Architecture.</h2>
                    <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
                      Discover the advanced neural topologies and operational protocols that power the Gunj ecosystem.
                    </p>
                </div>
              </ScrollReveal>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                 {[
                   { icon: <Cpu className="h-5 w-5 text-arclogi-primary" />, title: "Model Architecture", subtitle: "Wav2Vec2 XLSR", desc: "Our core foundation utilizes the Wav2Vec2 XLSR neural architecture, extensively fine-tuned specifically on Nepali speech for high-precision, robust ASR." },
                   { icon: <Zap className="h-5 w-5 text-cyan-600" />, title: "Real-time Processing", subtitle: "Low Latency", desc: "Built with cloud-native, high-throughput concurrency and parallelized tensor inferencing to ensure near-instantaneous audio transcription and generation." },
                   { icon: <Waves className="h-5 w-5 text-arclogi-secondary" />, title: "Studio Quality Input", subtitle: "16kHz Audio", desc: "All incoming audio is automatically and optimally resampled at 16kHz natively within the pipeline to maintain studio-grade fidelity prior to neural inferencing." },
                   { icon: <Activity className="h-5 w-5 text-green-600" />, title: "System Telemetry", subtitle: "Live Metrics", desc: "Low-latency telemetry streams broadcasting real-time compute flux, memory allocation, and neural inference metrics." },
                 ].map((feature, i) => (
                   <ScrollReveal key={i} delay={i * 0.1}>
                    <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                        <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                            {feature.icon}
                        </div>
                        <h3 className="text-xl font-bold mb-1 text-gray-900 text-left">{feature.title}</h3>
                        <p className="text-[10px] font-bold text-arclogi-primary uppercase tracking-widest mb-3 text-left">{feature.subtitle}</p>
                        <p className="text-slate-500 text-sm leading-relaxed text-left">{feature.desc}</p>
                    </div>
                  </ScrollReveal>
                 ))}
              </div>

              {/* ─── Capabilities Section ─── */}
              <ScrollReveal delay={0.15} y={40}>
                <div className="mt-16 grid md:grid-cols-2 gap-6">
                  {/* ASR Feature */}
                  <div className="p-8 lg:p-10 rounded-[2.5rem] bg-white border border-slate-100 hover:shadow-xl transition-all group">
                    <div className="flex items-center space-x-3 mb-6">
                      <div className="p-3 rounded-2xl bg-arclogi-primary/10"><Mic className="h-6 w-6 text-arclogi-primary" /></div>
                      <span className="text-[10px] font-black text-arclogi-primary uppercase tracking-widest">Speech Recognition</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">Explore Nepali ASR Voices</h3>
                    <p className="text-slate-500 text-sm leading-relaxed mb-6">
                      Experience the most realistic and natural sounding Nepali speech-to-text, built using AI and machine learning. Upload audio or record directly from your browser.
                    </p>
                    <ul className="space-y-3 mb-8">
                      {["300M+ model parameters", "16kHz studio-grade audio", "Real-time VAD pipeline", "CTC + LM beam decoding"].map((feat, i) => (
                        <li key={i} className="flex items-center space-x-3 text-sm font-medium text-slate-600">
                          <div className="w-5 h-5 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                          </div>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                    <Link to="/dashboard#asr" className="inline-flex items-center text-sm font-bold text-arclogi-primary hover:underline">
                      Try ASR Now <ArrowRight className="h-4 w-4 ml-2" />
                    </Link>
                  </div>

                  {/* TTS Feature */}
                  <div className="p-8 lg:p-10 rounded-[2.5rem] bg-white border border-slate-100 hover:shadow-xl transition-all group">
                    <div className="flex items-center space-x-3 mb-6">
                      <div className="p-3 rounded-2xl bg-arclogi-secondary/10"><Volume2 className="h-6 w-6 text-arclogi-secondary" /></div>
                      <span className="text-[10px] font-black text-arclogi-secondary uppercase tracking-widest">Voice Synthesis</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">Nepali Text to Speech Voices</h3>
                    <p className="text-slate-500 text-sm leading-relaxed mb-6">
                      These AI voices are the most realistic and natural sounding, built using neural network architectures. Choose from premium male and female voice profiles.
                    </p>
                    <ul className="space-y-3 mb-8">
                      {["2 Premium Neural Voices", "Natural Nepali prosody", "Download MP3 & WAV", "Zero-shot voice cloning (coming)"].map((feat, i) => (
                        <li key={i} className="flex items-center space-x-3 text-sm font-medium text-slate-600">
                          <div className="w-5 h-5 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                          </div>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                    <Link to="/dashboard#tts" className="inline-flex items-center text-sm font-bold text-arclogi-secondary hover:underline">
                      Try TTS Now <ArrowRight className="h-4 w-4 ml-2" />
                    </Link>
                  </div>
                </div>
              </ScrollReveal>

              {/* ─── Enterprise CTA ─── */}
              <ScrollReveal delay={0.2} y={40}>
                <div className="mt-12 p-8 lg:p-16 rounded-[3rem] bg-slate-900 text-white relative overflow-hidden shadow-2xl">
                  <div className="absolute top-0 right-0 p-12 opacity-5">
                     <Zap className="h-[20rem] w-[20rem] text-white" />
                  </div>
                  <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12 text-center lg:text-left">
                     <div className="max-w-xl">
                        <h2 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight leading-tight">Let's get started <br/> with Gunj.</h2>
                        <p className="text-lg text-slate-400 font-medium leading-relaxed">
                          Create your free account and experience high-quality Nepali speech intelligence for your personal and business use.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 mt-8 justify-center lg:justify-start">
                          <Link to="/signup" className="px-8 py-4 bg-arclogi-primary text-white rounded-full font-bold text-base hover:shadow-xl hover:shadow-arclogi-primary/20 transition-all inline-flex items-center justify-center">
                            Create Account <ArrowRight className="h-5 w-5 ml-2" />
                          </Link>
                          <Link to="/contact" className="px-8 py-4 bg-white/10 border border-white/20 text-white rounded-full font-bold text-base hover:bg-white/20 transition-all inline-flex items-center justify-center">
                            Get in Touch
                          </Link>
                        </div>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full lg:w-auto">
                        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-md">
                           <div className="text-4xl font-bold text-white mb-2 tabular-nums">300M+</div>
                           <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Model Parameters</div>
                        </div>
                        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-md">
                           <div className="text-4xl font-bold text-white mb-2 tabular-nums">Studio</div>
                           <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Grade Fidelity</div>
                        </div>
                     </div>
                  </div>
                </div>
              </ScrollReveal>

              {/* ─── Use Cases ─── */}
              <ScrollReveal delay={0.1}>
                <div className="mt-16 text-center mb-12">
                  <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-900 tracking-tight">What can you do with Gunj?</h2>
                  <p className="text-slate-500 font-medium max-w-xl mx-auto">From content creation to enterprise telephony, Gunj powers it all.</p>
                </div>
              </ScrollReveal>
              
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {[
                  { icon: <Globe className="h-5 w-5 text-arclogi-primary" />, title: "Content Creation", desc: "Make your Nepali content more accessible and engaging with voice." },
                  { icon: <Activity className="h-5 w-5 text-arclogi-primary" />, title: "E-Learning", desc: "Audio is a proven tool to increase attention and learning opportunities." },
                  { icon: <Sparkles className="h-5 w-5 text-arclogi-primary" />, title: "Marketing", desc: "Build professional Nepali audio for your marketing campaigns instantly." },
                  { icon: <Shield className="h-5 w-5 text-arclogi-primary" />, title: "Telephony & IVR", desc: "Modify IVR scripts with one click instead of hiring voice actors." },
                ].map((useCase, i) => (
                  <ScrollReveal key={i} delay={i * 0.08}>
                    <div className="p-6 rounded-2xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-lg transition-all text-center h-full">
                      <div className="p-3 rounded-xl bg-arclogi-primary/5 w-fit mx-auto mb-4">{useCase.icon}</div>
                      <h4 className="text-base font-bold text-gray-900 mb-2">{useCase.title}</h4>
                      <p className="text-slate-500 text-xs leading-relaxed">{useCase.desc}</p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
           </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default Home;
