
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Phone, MapPin, Clock, Github, Twitter, MessageSquare, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { NeuralGrid, FloatingOrbs, PageTransition } from '../components/VisualElements';

const Contact = () => {
  const [showMap, setShowMap] = useState(false);

  const contactMethods = [
    {
      icon: <MapPin className="h-6 w-6 text-arclogi-primary" />,
      title: "Office Address",
      details: "Sanepa 2, Jhamsikhel Lalitpur, Bagmati Nepal 44600",
      action: "View on Maps"
    },
    {
      icon: <Mail className="h-6 w-6 text-arclogi-primary" />,
      title: "Email",
      details: "info@arclogi.com",
      action: "Send Message"
    },
    {
      icon: <Phone className="h-6 w-6 text-arclogi-primary" />,
      title: "Phone",
      details: "+977-9818916544",
      action: "Call Now (WhatsApp)"
    },
    {
      icon: <Clock className="h-6 w-6 text-arclogi-primary" />,
      title: "Business Hours",
      details: "Mon-Fri: 9:00 AM - 5:00 PM",
      action: "7-hour work policy"
    }
  ];

  return (
    <PageTransition>
      <div className="relative min-h-screen pt-32 pb-24 px-4 overflow-hidden">
        <NeuralGrid />
        <FloatingOrbs />
        
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="mb-20 text-center">
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-arclogi-primary/5 border border-arclogi-primary/10 mb-8"
            >
              <MessageSquare className="h-4 w-4 text-arclogi-primary" />
              <span className="text-xs font-bold tracking-wider text-arclogi-primary uppercase">Direct Support</span>
            </motion.div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-gray-900 mb-6">Contact Information.</h1>
            <p className="text-xl text-slate-500 max-w-2xl mx-auto font-medium leading-relaxed">
              Reach out to us directly through any of the following channels. 
              We respond to all inquiries promptly during business hours.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-24 items-start">
            {contactMethods.map((method, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm hover:shadow-xl transition-all group overflow-hidden flex flex-col h-auto"
              >
                <div className="p-4 rounded-2xl bg-slate-50 w-fit mb-8 group-hover:bg-arclogi-primary/5 transition-colors">
                  {method.icon}
                </div>
                <h3 className="text-xl font-bold mb-3 text-gray-900">{method.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed mb-6 font-medium">{method.details}</p>
                
                {method.title === "Office Address" && (
                  <AnimatePresence>
                    {showMap && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mb-6 rounded-2xl overflow-hidden h-32 border border-slate-100">
                          <iframe 
                              src="https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d1326.4893345068394!2d85.34621171830668!3d27.691298817063!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2snp!4v1771220173472!5m2!1sen!2snp" 
                              width="100%" 
                              height="100%" 
                              style={{ border: 0 }} 
                              allowFullScreen={true} 
                              loading="lazy" 
                          ></iframe>
                        </div>
                        <a 
                          href="https://maps.app.goo.gl/D2gTm8eNQvzDuMZh9" 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="flex items-center space-x-2 mb-6 text-[10px] font-bold text-arclogi-primary uppercase tracking-widest hover:underline"
                        >
                          <span>Open in Google Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}

                <div className="mt-auto pt-4 border-t border-slate-50">
                  {method.title === "Office Address" ? (
                      <button 
                        onClick={() => setShowMap(!showMap)}
                        className="flex items-center space-x-2 text-[10px] font-bold text-arclogi-primary uppercase tracking-widest hover:text-arclogi-secondary transition-colors"
                      >
                        <span>{showMap ? "Hide Map" : "View on Maps"}</span>
                        {showMap ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                  ) : (
                      <span className="text-[10px] font-bold text-arclogi-primary uppercase tracking-widest">{method.action}</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Social Links & Mission */}
          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 p-12 lg:p-20 rounded-[3rem] bg-slate-900 text-white relative overflow-hidden flex flex-col justify-center">
                <div className="relative z-10">
                    <h2 className="text-4xl md:text-5xl font-bold mb-8 tracking-tight">Bold Innovation. <br/>Rigorous Engineering.</h2>
                    <p className="text-lg text-slate-400 font-medium leading-relaxed mb-12">
                        ArcLogi ships reliable software, AI solutions, and skills programs for government and enterprises. 
                        Join our mission to reshape the technological landscape.
                    </p>
                    <div className="flex space-x-6">
                        <a href="https://github.com/arclogi" target="_blank" rel="noopener noreferrer" className="flex items-center space-x-3 text-white hover:text-arclogi-primary transition-colors font-bold">
                            <Github className="h-6 w-6" />
                            <span>GitHub</span>
                        </a>
                        <a href="https://x.com/arc_logi" target="_blank" rel="noopener noreferrer" className="flex items-center space-x-3 text-white hover:text-arclogi-primary transition-colors font-bold">
                            <Twitter className="h-6 w-6" />
                            <span>Follow on X</span>
                        </a>
                    </div>
                </div>
            </div>
            <div className="lg:col-span-5 p-12 rounded-[3rem] bg-arclogi-primary/5 border border-arclogi-primary/10 flex flex-col justify-center">
                <h3 className="text-2xl font-bold text-gray-900 mb-6 uppercase tracking-tighter italic">Regional HQ</h3>
                <div className="space-y-6">
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Location</p>
                        <p className="text-lg font-bold text-gray-700">Bagmati, Nepal</p>
                    </div>
                    <div>
<<<<<<< Updated upstream
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Policy</p>
                        <p className="text-lg font-bold text-arclogi-secondary italic leading-snug">
                            "This is a prototype enviroment only used for testing before deployment"
=======
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Verification</p>
                        <p className="text-sm font-bold text-arclogi-primary italic leading-snug">
                            Official Development & Research Lab
>>>>>>> Stashed changes
                        </p>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Contact;
