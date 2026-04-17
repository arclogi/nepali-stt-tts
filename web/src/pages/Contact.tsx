
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Phone, MapPin, Clock, Github, Twitter, MessageSquare, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';

const FaqItem = ({ question, answer }: { question: string, answer: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border border-[#e0e0e0] bg-white transition-colors hover:border-[#c6c6c6]">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-[#f4f4f4] focus:outline-none md:p-6"
      >
        <span className="text-base font-semibold text-[#161616]">{question}</span>
        {isOpen ? <ChevronUp className="ml-4 h-5 w-5 flex-shrink-0 text-arclogi-primary" /> : <ChevronDown className="ml-4 h-5 w-5 flex-shrink-0 text-[#6f6f6f]" />}
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            <div className="border-t border-[#e0e0e0] px-5 pb-5 pt-4 text-sm leading-6 text-[#525252] md:px-6 md:pb-6">
              {answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Contact = () => {
  const [showMap, setShowMap] = useState(false);

  const faqs = [
    {
      question: "What is Gunj?",
      answer: "Gunj is a neural voice intelligence platform designed for Nepali speech recognition (ASR) and text-to-speech synthesis (TTS). It provides enterprise-grade accuracy using advanced AI models."
    },
    {
      question: "Can I use the generated audio for commercial purposes?",
      answer: "Yes, you can use the audio generated from our platform for commercial and professional purposes depending on your pricing tier. Please contact us for enterprise licensing."
    },
    {
      question: "What audio formats does the Text to Speech support?",
      answer: "Currently, our Text-to-Speech engine allows you to download synthesized audio in high-quality WAV format."
    },
    {
      question: "How long does it take to create a Nepali audio file?",
      answer: "Our neural engine processes requests in near real-time. For most standard sentences, audio is generated within milliseconds."
    },
    {
      question: "Is there an API available?",
      answer: "Yes, we offer robust REST APIs for both Speech-to-Text and Text-to-Speech capabilities. You can integrate Gunj directly into your web, mobile, or telephony applications."
    }
  ];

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
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <section className="border-b border-[#e0e0e0] bg-white py-10 md:py-14">
          <div className="carbon-container grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-2">
                <MessageSquare className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Direct Support</span>
              </div>
              <h1 className="carbon-heading max-w-4xl text-4xl md:text-5xl">
                Contact ArcLogi about Gunj.
              </h1>
              <p className="carbon-body mt-5 max-w-2xl">
                Have questions about Nepali ASR, TTS, APIs, licensing, or enterprise deployment? Reach the team directly.
              </p>
            </div>
            <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-6 lg:col-span-4 lg:col-start-9">
              <div className="carbon-label mb-3">Response Window</div>
              <p className="text-2xl font-semibold text-[#161616]">Monday-Friday</p>
              <p className="mt-2 text-sm leading-6 text-[#525252]">9:00 AM - 5:00 PM, Nepal time. For urgent implementation support, email ArcLogi with your workspace context.</p>
            </div>
          </div>
        </section>

        <section className="carbon-band py-10 md:py-12">
          <div className="carbon-container">
            <div className="mb-6 grid gap-4 md:grid-cols-12">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Contact Channels</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Choose the route that fits your request.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Product questions, support requests, and partnership conversations all route through ArcLogi.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2 lg:grid-cols-4">
            {contactMethods.map((method, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group flex min-h-72 flex-col bg-white p-6 transition-colors hover:bg-[#f4f4f4]"
              >
                <div className="mb-6 flex h-12 w-12 items-center justify-center bg-[#f4f4f4] transition-colors group-hover:bg-white">
                  {method.icon}
                </div>
                <h3 className="mb-3 text-xl font-semibold text-[#161616]">{method.title}</h3>
                <p className="mb-6 text-sm leading-6 text-[#525252]">{method.details}</p>
                
                {method.title === "Office Address" && (
                  <AnimatePresence>
                    {showMap && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mb-5 h-36 overflow-hidden border border-[#e0e0e0]">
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
                          className="mb-5 flex items-center gap-2 text-sm font-semibold text-arclogi-primary hover:text-arclogi-secondary"
                        >
                          <span>Open in Google Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}

                <div className="mt-auto border-t border-[#e0e0e0] pt-4">
                  {method.title === "Office Address" ? (
                      <button 
                        onClick={() => setShowMap(!showMap)}
                        className="flex items-center gap-2 text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary"
                      >
                        <span>{showMap ? "Hide Map" : "View on Maps"}</span>
                        {showMap ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                  ) : method.title === "Email" ? (
                      <a href="mailto:info@arclogi.com" className="text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary">{method.action}</a>
                  ) : method.title === "Phone" ? (
                      <a href="tel:+9779818916544" className="text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary">{method.action}</a>
                  ) : (
                      <span className="text-sm font-semibold text-[#525252]">{method.action}</span>
                  )}
                </div>
              </motion.div>
            ))}
            </div>
          </div>
        </section>

        <section className="bg-white py-10 md:py-12">
          <div className="carbon-container grid gap-px border border-[#393939] bg-[#393939] lg:grid-cols-12">
            <div className="bg-[#161616] p-8 text-white md:p-10 lg:col-span-7 lg:p-12">
              <div className="carbon-label mb-4 text-[#78a9ff]">ArcLogi</div>
              <h2 className="text-3xl font-light leading-tight text-white md:text-5xl">
                Software, AI, and research teams based in Nepal.
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-7 text-[#c6c6c6]">
                ArcLogi delivers AI products, web and mobile applications, and distributed engineering services for clients worldwide.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="https://github.com/arclogi" target="_blank" rel="noopener noreferrer" className="carbon-button-secondary carbon-button">
                  <Github className="h-4 w-4" />
                  GitHub
                </a>
                <a href="https://x.com/arc_logi" target="_blank" rel="noopener noreferrer" className="carbon-button-secondary carbon-button">
                  <Twitter className="h-4 w-4" />
                  Follow on X
                </a>
              </div>
            </div>
            <div className="bg-[#f4f4f4] p-8 md:p-10 lg:col-span-5 lg:p-12">
              <div className="carbon-label mb-6">Headquarters</div>
              <div className="grid gap-px bg-[#e0e0e0]">
                <div className="bg-white p-5">
                  <p className="carbon-label mb-2">Location</p>
                  <p className="text-lg font-semibold text-[#161616]">Lalitpur, Bagmati, Nepal</p>
                </div>
                <div className="bg-white p-5">
                  <p className="carbon-label mb-2">Organization</p>
                  <p className="text-lg font-semibold text-[#161616]">ArcLogi - Software, AI & Research</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="carbon-band py-10 md:py-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="carbon-container grid gap-8 lg:grid-cols-12"
          >
             <div className="lg:col-span-4">
               <div className="carbon-label mb-3">FAQ</div>
               <h2 className="carbon-heading text-3xl md:text-4xl">Frequently asked questions.</h2>
               <p className="carbon-body mt-4">Quick answers for teams evaluating Gunj and ArcLogi support.</p>
             </div>
             <div className="grid gap-3 lg:col-span-8">
               {faqs.map((faq, i) => (
                 <FaqItem key={i} question={faq.question} answer={faq.answer} />
               ))}
             </div>
          </motion.div>
        </section>
      </div>
    </PageTransition>
  );
};

export default Contact;
