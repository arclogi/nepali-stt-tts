
import { Zap, ArrowRight, Play, Sparkles, Cpu, Activity, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NeuralGrid, FloatingOrbs, NoiseTexture, MagneticButton, ScrollReveal, PageTransition } from '../components/VisualElements';

const Home = () => {
  const scrollToTech = () => {
    document.getElementById('tech-specs')?.scrollIntoView({ behavior: 'smooth' });
  };

  const codeFeatures = [
    {
      icon: <Cpu className="h-5 w-5 text-arclogi-primary" />,
      title: "Neural Engine",
      desc: "Facebook Wav2Vec2 XLS-R foundational weights, fine-tuned for high-precision Nepali phonetic decoding."
    },
    {
      icon: <Waves className="h-5 w-5 text-arclogi-secondary" />,
      title: "VITS Synthesis",
      desc: "End-to-end neural speech generation using the VITS architecture for natural, expressive Nepali prosody."
    },
    {
      icon: <Activity className="h-5 w-5 text-green-600" />,
      title: "Live Telemetry",
      desc: "Real-time hardware observability broadcasting system flux and neural load via persistent WebSockets."
    },
    {
      icon: <Zap className="h-5 w-5 text-cyan-600" />,
      title: "Hardware Link",
      desc: "Cloud-native neural architecture leveraging Metal Performance Shaders (MPS) for high-efficiency, low-latency inference on Apple Silicon server infrastructure."
    }
  ];

  return (
    <PageTransition>
      <div className="relative min-h-screen">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />
        
        {/* Hero Section */}
        <section className="relative pt-24 pb-12 lg:pt-32 lg:pb-20 px-4 flex items-center justify-center">
          <div className="max-w-7xl mx-auto text-center z-10">
            <ScrollReveal>
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-6">
                <Sparkles className="h-4 w-4 text-arclogi-primary" />
                <span className="text-xs font-bold tracking-wider text-arclogi-primary uppercase">Version 1.0.0 Release</span>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <h1 className="text-6xl md:text-8xl font-bold tracking-tight mb-6 leading-[1.1] text-gray-900">
                Voice Intelligence <br />
                <span className="text-arclogi-primary">Simplified.</span>
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mb-10 font-medium leading-relaxed">
                The enterprise benchmark for Nepali speech recognition and synthesis. 
                Built for speed, accuracy, and absolute clarity.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <div className="flex flex-col sm:flex-row justify-center items-center gap-6">
                <Link to="/dashboard">
                  <MagneticButton 
                    as="div"
                    className="group relative px-12 py-5 bg-gray-900 text-white rounded-full font-bold text-lg overflow-hidden shadow-lg hover:bg-arclogi-primary transition-all active:scale-95 flex items-center justify-center"
                  >
                    <span className="relative z-10 flex items-center justify-center whitespace-nowrap">
                      Start Workspace <ArrowRight className="ml-3 h-6 w-6" />
                    </span>
                  </MagneticButton>
                </Link>
                <button 
                  onClick={scrollToTech}
                  className="group flex items-center text-sm font-bold text-slate-500 hover:text-arclogi-primary transition-all"
                >
                  <div className="mr-4 p-3 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-arclogi-primary/10 transition-all">
                      <Play className="h-4 w-4 fill-current text-slate-600 group-hover:text-arclogi-primary" />
                  </div>
                  View Specifications
                </button>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Tech Description Grid */}
        <section id="tech-specs" className="py-20 px-4 relative bg-white/50 border-t border-slate-100">
           <div className="max-w-7xl mx-auto">
              <ScrollReveal>
                <div className="mb-12 text-center">
                    <h2 className="text-4xl md:text-6xl font-bold mb-4 text-gray-900 tracking-tight">The Neural Engine.</h2>
                    <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
                      A high-level overview of the architectures and protocols powering our ecosystem.
                    </p>
                </div>
              </ScrollReveal>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                 {codeFeatures.map((feat, i) => (
                    <ScrollReveal key={i} delay={i * 0.1}>
                      <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                          <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                              {feat.icon}
                          </div>
                          <h3 className="text-xl font-bold mb-3 text-gray-900">{feat.title}</h3>
                          <p className="text-slate-500 text-sm leading-relaxed">{feat.desc}</p>
                      </div>
                    </ScrollReveal>
                 ))}
              </div>

              {/* Infrastructure Card */}
              <ScrollReveal delay={0.2} y={40}>
                <div className="mt-12 p-8 lg:p-16 rounded-[3rem] bg-slate-900 text-white relative overflow-hidden shadow-2xl">
                  <div className="absolute top-0 right-0 p-12 opacity-5">
                     <Zap className="h-[20rem] w-[20rem] text-white" />
                  </div>
                  <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12 text-center lg:text-left">
                     <div className="max-w-xl">
                        <h2 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight leading-tight">Built for Next-Gen <br/>Applications.</h2>
                        <p className="text-lg text-slate-400 font-medium leading-relaxed">
                          Optimized for production workloads using the latest FastAPI standards 
                          and hardware-accelerated inference layers.
                        </p>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full lg:w-auto">
                        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-md">
                           <div className="text-4xl font-bold text-white mb-2 tabular-nums">300M+</div>
                           <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Parameters</div>
                        </div>
                        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-md">
                           <div className="text-4xl font-bold text-white mb-2 tabular-nums">16kHz</div>
                           <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Resolution</div>
                        </div>
                     </div>
                  </div>
                </div>
              </ScrollReveal>
           </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default Home;
