
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Github, Twitter, ExternalLink, ArrowRight, MessageCircle } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { MapPinIcon, MailIcon, PhoneIcon, ClockIcon, MessageIcon } from '../components/icons';


/* Nepal Standard Time is UTC+5:45. Compute support availability once at mount. */
function getNepalStatus() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const npt = new Date(utcMs + (5 * 60 + 45) * 60000);
  const day = npt.getDay();            // 0 Sun … 6 Sat
  const hour = npt.getHours();
  const open = day >= 1 && day <= 5 && hour >= 9 && hour < 17;
  const clock = `${String(npt.getHours()).padStart(2, '0')}:${String(npt.getMinutes()).padStart(2, '0')}`;
  return { open, clock };
}

const Contact = () => {
  const [{ open, clock }] = useState(getNepalStatus);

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
      icon: <MapPinIcon className="h-5 w-5 text-arclogi-primary" />,
      title: "Office Address",
      details: "Sanepa 2, Jhamsikhel, Lalitpur, Bagmati, Nepal 44600",
      action: "View on Maps",
      href: "https://maps.app.goo.gl/D2gTm8eNQvzDuMZh9",
      external: true,
    },
    {
      icon: <MailIcon className="h-5 w-5 text-arclogi-primary" />,
      title: "Email",
      details: "info@arclogi.com",
      action: "Send Message",
      href: "mailto:info@arclogi.com",
      external: false,
    },
    {
      icon: <PhoneIcon className="h-5 w-5 text-arclogi-primary" />,
      title: "Phone",
      details: "+977-9818916544",
      action: "Contact Us Directly",
      href: "https://wa.me/9779818916544",
      external: true,
    },
    {
      icon: <ClockIcon className="h-5 w-5 text-arclogi-primary" />,
      title: "Business Hours",
      details: "Mon–Fri · 9:00 AM – 5:00 PM (NPT)",
      action: "7-hour work policy",
      href: null,
      external: false,
    },
  ];

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <section className="relative flex items-center border-b border-[#e0e0e0] bg-white py-16 md:py-20">
          <div className="carbon-container grid w-full gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Editorial column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col justify-center lg:col-span-8"
            >
              <div>
                <div className="carbon-label mb-6 inline-flex items-center gap-2 text-[#0043ce]">
                  <MessageIcon className="h-3.5 w-3.5" />
                  Direct Support
                </div>
                <h1 className="carbon-display text-5xl md:text-6xl xl:text-7xl">
                  Contact ArcLogi about Gunj.
                </h1>
                <p className="carbon-body carbon-readable mt-8 text-lg leading-8">
                  Questions about Nepali ASR, TTS, REST APIs, licensing, or enterprise deployment? Reach our team, We build and operates the platform — directly.
                </p>
                <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                  <a href="mailto:info@arclogi.com" className="carbon-button">
                    Email ArcLogi
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="https://wa.me/9779818916544"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="carbon-button-secondary carbon-button"
                  >
                    Contact Us Directly
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </motion.div>

            {/* Support-desk card — mirrors the platform panel on the home hero */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="flex flex-col lg:col-span-4"
            >
              <div className="carbon-card flex h-full flex-col overflow-hidden">
                {/* Card header — live availability */}
                <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-2.5">
                  <span className="carbon-label">Gunj · support desk</span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${open ? 'animate-pulse bg-[#24a148]' : 'bg-[#f1c21b]'}`}
                    />
                    <span className="font-mono text-[10px] text-[#525252]">{open ? 'online' : 'after hours'}</span>
                  </span>
                </div>

                {/* Availability stats */}
                <div className="flex flex-1 border-b border-[#e0e0e0]">
                  <div className="flex flex-1 flex-col justify-center border-r border-[#e0e0e0] px-5 py-4">
                    <div className="font-mono text-3xl font-normal leading-none text-[#000000]">Mon–Fri</div>
                    <div className="carbon-label mt-2">Working days</div>
                  </div>
                  <div className="flex flex-col justify-center px-4 py-4">
                    <div className="font-mono text-xl font-normal text-[#000000]">09–17</div>
                    <div className="carbon-label mt-1">NPT hours</div>
                    <div className="mt-3 border-t border-[#e0e0e0] pt-3">
                      <div className="font-mono text-base font-semibold text-[#000000]">{clock}</div>
                      <div className="carbon-label mt-0.5">Now · Nepal</div>
                    </div>
                  </div>
                </div>

                {/* Channels */}
                <div className="border-b border-[#e0e0e0] px-5 py-3">
                  <div className="carbon-label mb-2">Reach us</div>
                  <div className="space-y-1.5">
                    {[
                      ['Email', 'info@arclogi.com'],
                      ['Phone', '+977-9818916544'],
                      ['HQ', 'Sanepa, Lalitpur, NP'],
                    ].map(([layer, detail]) => (
                      <div key={layer} className="flex items-baseline gap-3">
                        <span className="w-10 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8d8d8d]">{layer}</span>
                        <span className="font-mono text-xs text-[#161616]">{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick actions */}
                <div className="grid grid-cols-3 divide-x divide-[#e0e0e0]">
                  <a href="mailto:info@arclogi.com" className="group flex flex-col items-start px-4 py-3.5 transition-colors hover:bg-[#f4f4f4]">
                    <div className="carbon-label mb-auto">Email</div>
                    <div className="mt-2.5 inline-flex items-center justify-center border border-arclogi-primary bg-transparent px-3 py-1 font-mono text-xs font-medium text-arclogi-primary transition-colors group-hover:bg-arclogi-primary group-hover:text-white">
                      send
                    </div>
                  </a>
                  <a href="tel:+9779818916544" className="group flex flex-col items-start px-4 py-3.5 transition-colors hover:bg-[#f4f4f4]">
                    <div className="carbon-label mb-auto">Call</div>
                    <div className="mt-2.5 inline-flex items-center justify-center border border-arclogi-primary bg-transparent px-3 py-1 font-mono text-xs font-medium text-arclogi-primary transition-colors group-hover:bg-arclogi-primary group-hover:text-white">
                      dial
                    </div>
                  </a>
                  <a
                    href="https://maps.app.goo.gl/D2gTm8eNQvzDuMZh9"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-start px-4 py-3.5 transition-colors hover:bg-[#f4f4f4]"
                  >
                    <div className="carbon-label mb-auto">Maps</div>
                    <div className="mt-2.5 inline-flex items-center justify-center border border-arclogi-primary bg-transparent px-3 py-1 font-mono text-xs font-medium text-arclogi-primary transition-colors group-hover:bg-arclogi-primary group-hover:text-white">
                      open
                    </div>
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="carbon-band py-10 md:py-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="carbon-container"
          >
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">Contact Channels</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Choose the route that fits your request.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Product questions, support requests, and partnership conversations all route through ArcLogi.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] lg:grid-cols-12">
              {/* Channel list — one scannable row per route */}
              <div className="bg-white lg:col-span-7">
                <div className="divide-y divide-[#e0e0e0]">
                  {contactMethods.map((method, i) => {
                    const num = String(i + 1).padStart(2, '0');
                    const ctaIcon =
                      method.title === 'Phone' ? (
                        <MessageCircle className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      ) : method.title === 'Office Address' ? (
                        <ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      );

                    const lead = (
                      <>
                        <span className="w-6 flex-shrink-0 pt-1 font-mono text-xs tabular-nums text-[#a8a8a8] transition-colors group-hover:text-arclogi-primary">
                          {num}
                        </span>
                        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center bg-[#f4f4f4] transition-colors group-hover:bg-white">
                          {method.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-semibold text-[#161616]">{method.title}</span>
                          <span className="mt-0.5 block text-sm leading-6 text-[#525252]">{method.details}</span>
                        </span>
                      </>
                    );

                    if (!method.href) {
                      return (
                        <div key={method.title} className="group flex items-start gap-4 p-5 md:p-6">
                          {lead}
                          <span className="ml-auto flex flex-shrink-0 flex-col items-end gap-1 self-center text-right">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${open ? 'animate-pulse bg-[#24a148]' : 'bg-[#f1c21b]'}`}
                              />
                              <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#525252]">
                                {open ? 'Online now' : 'After hours'}
                              </span>
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#8d8d8d]">
                              {method.action}
                            </span>
                          </span>
                        </div>
                      );
                    }

                    return (
                      <a
                        key={method.title}
                        href={method.href}
                        {...(method.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="group flex items-start gap-4 p-5 transition-colors hover:bg-[#f4f4f4] md:p-6"
                      >
                        {lead}
                        <span className="ml-auto flex flex-shrink-0 items-center gap-2 self-center font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">
                          <span className="hidden sm:inline">{method.action}</span>
                          {ctaIcon}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Map panel — always-on, replaces the old in-card toggle */}
              <div className="flex flex-col bg-white lg:col-span-5">
                <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-3">
                  <span className="carbon-label inline-flex items-center gap-2">
                    <MapPinIcon className="h-3.5 w-3.5 text-arclogi-primary" />
                    Find us
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                    Lalitpur · NP
                  </span>
                </div>
                <div className="relative min-h-[240px] flex-1 overflow-hidden bg-[#f4f4f4]">
                  <iframe
                    title="ArcLogi office location"
                    src="https://www.openstreetmap.org/export/embed.html?bbox=85.3362%2C27.6813%2C85.3562%2C27.7013&layer=mapnik&marker=27.6913%2C85.3462"
                    className="absolute inset-0 h-full w-full"
                    style={{ border: 0 }}
                    loading="lazy"
                  />
                </div>
                <a
                  href="https://maps.app.goo.gl/D2gTm8eNQvzDuMZh9"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-2 border-t border-[#e0e0e0] px-5 py-4 transition-colors hover:bg-[#f4f4f4]"
                >
                  <span className="text-sm font-semibold text-[#161616]">Open in Google Maps</span>
                  <ExternalLink className="h-4 w-4 flex-shrink-0 text-arclogi-primary transition-transform group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>
          </motion.div>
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
            className="carbon-container"
          >
            <div className="mb-8 grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <div className="carbon-label mb-3">FAQ</div>
                <h2 className="carbon-heading text-3xl md:text-4xl">Frequently asked questions.</h2>
              </div>
              <p className="carbon-body md:col-span-5">
                Quick answers for teams evaluating Gunj and ArcLogi support.
              </p>
            </div>

            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-2">
              {faqs.map((faq, i) => {
                const isLast = i === faqs.length - 1;
                const span = faqs.length % 2 === 1 && isLast ? 'md:col-span-2' : '';
                return (
                  <div key={i} className={`bg-white p-6 md:p-8 ${span}`}>
                    <div className="mb-4 flex items-center justify-between border-b border-[#e0e0e0] pb-3">
                      <span className="font-mono text-xs uppercase tracking-[0.32px] text-arclogi-primary">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="mb-3 text-base font-semibold text-[#161616]">{faq.question}</h3>
                    <p className="text-sm leading-6 text-[#525252]">{faq.answer}</p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </section>
      </div>
    </PageTransition>
  );
};

export default Contact;
