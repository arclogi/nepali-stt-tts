
import { Zap, ArrowRight, Play, Sparkles, Cpu, Activity, Waves } from 'lucide-react';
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
        
        {/* Hero Section */}
        <section className="relative pt-24 pb-12 lg:pt-32 lg:pb-20 px-4 flex items-center justify-center">
          <div className="max-w-7xl mx-auto text-center z-10">
            <ScrollReveal>
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-6">
                <Sparkles className="h-4 w-4 text-arclogi-primary" />
                <span className="text-xs font-bold tracking-wider text-arclogi-primary uppercase">Gunj V1 Foundation</span>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <h1 className="text-6xl md:text-8xl font-bold tracking-tight mb-6 leading-[1.1] text-gray-900">
                State-of-the-Art <br />
                <span className="text-arclogi-primary">Nepali Voice AI.</span>
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mb-10 font-medium leading-relaxed">
                Delivering enterprise-scale Automatic Speech Recognition and Text-to-Speech, meticulously engineered to process the intricate phonetic richness of the Nepali language with unprecedented clarity.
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
                      Enter Workspace <ArrowRight className="ml-3 h-6 w-6" />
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
                  Architecture Details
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
                    <h2 className="text-4xl md:text-6xl font-bold mb-4 text-gray-900 tracking-tight">Underlying Architecture.</h2>
                    <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
                      Discover the advanced neural topologies and operational protocols that power the Gunj ecosystem.
                    </p>
                </div>
              </ScrollReveal>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                 {/* Manually mapped codeFeatures to override old text */}
                 <ScrollReveal delay={0.0}>
                    <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                        <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                            <Cpu className="h-5 w-5 text-arclogi-primary" />
                        </div>
                        <h3 className="text-xl font-bold mb-3 text-gray-900">Acoustic Modeling</h3>
                        <p className="text-slate-500 text-sm leading-relaxed">Leveraging self-supervised representations densely fine-tuned on diverse Nepali speech corpuses to achieve exceptional Word Error Rate (WER) mitigation.</p>
                    </div>
                  </ScrollReveal>

                  <ScrollReveal delay={0.1}>
                    <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                        <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                            <Waves className="h-5 w-5 text-arclogi-secondary" />
                        </div>
                        <h3 className="text-xl font-bold mb-3 text-gray-900">Neural Synthesis</h3>
                        <p className="text-slate-500 text-sm leading-relaxed">Deploying conditional adversarial autoencoders (VITS) to synthesize highly natural, human-like Nepali prosody and dynamic emotional inflection.</p>
                    </div>
                  </ScrollReveal>

                  <ScrollReveal delay={0.2}>
                    <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                        <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                            <Activity className="h-5 w-5 text-green-600" />
                        </div>
                        <h3 className="text-xl font-bold mb-3 text-gray-900">Real-Time Observability</h3>
                        <p className="text-slate-500 text-sm leading-relaxed">Continuous, low-latency telemetry streams natively broadcasting compute flux, tensor allocations, and neural inference metrics via WebSockets.</p>
                    </div>
                  </ScrollReveal>

                  <ScrollReveal delay={0.3}>
                    <div className="p-8 rounded-3xl bg-white border border-slate-100 hover:border-arclogi-primary/20 hover:shadow-xl transition-all h-full group">
                        <div className="p-3 rounded-2xl bg-slate-50 w-fit mb-6 group-hover:bg-white transition-colors">
                            <Zap className="h-5 w-5 text-cyan-600" />
                        </div>
                        <h3 className="text-xl font-bold mb-3 text-gray-900">Hardware Acceleration</h3>
                        <p className="text-slate-500 text-sm leading-relaxed">Cloud-native architectures fully optimized for high-throughput concurrency leveraging parallelized, hardware-accelerated tensor inferencing.</p>
                    </div>
                  </ScrollReveal>
              </div>

              {/* Infrastructure Card */}
              <ScrollReveal delay={0.2} y={40}>
                <div className="mt-12 p-8 lg:p-16 rounded-[3rem] bg-slate-900 text-white relative overflow-hidden shadow-2xl">
                  <div className="absolute top-0 right-0 p-12 opacity-5">
                     <Zap className="h-[20rem] w-[20rem] text-white" />
                  </div>
                  <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12 text-center lg:text-left">
                     <div className="max-w-xl">
                        <h2 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight leading-tight">Engineered for Enterprise <br/>Integration.</h2>
                        <p className="text-lg text-slate-400 font-medium leading-relaxed">
                          Deploy robust, production-ready speech intelligence workloads directly into your applications via standardized, zero-latency inference APIs.
                        </p>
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
           </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default Home;
