import React from 'react';
import { PageTransition, ScrollReveal, NeuralGrid, FloatingOrbs, NoiseTexture } from '../components/VisualElements';

const Privacy = () => (
  <PageTransition>
    <div className="min-h-screen pt-28 pb-20 px-4 relative flex items-center justify-center bg-[#FDFDFF]">
      <NeuralGrid />
      <FloatingOrbs />
      <NoiseTexture />
      <div className="max-w-3xl mx-auto relative z-10 w-full text-center md:text-left">
        <ScrollReveal>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900 mb-6 text-center">Privacy Policy</h1>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-10 shadow-sm text-slate-600 space-y-6 text-sm text-left leading-relaxed">
            <p><strong>Last Updated: {new Date().getFullYear()}</strong></p>
            <p>Gunj Neural AI ("we", "our") is committed to protecting the privacy of your personal data and the audio/text content you transmit through our services.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">1. Data Processing</h2>
            <p>Audio samples uploaded for Speech-to-Text extraction may be temporarily retained in our active GPU matrix during inference, but are immediately purged from active memory upon result delivery, unless you explicitly opt-in to model fine-tuning.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">2. Identity Information</h2>
            <p>We store your email and profile configurations simply to provide Service Access and enforce endpoint rate limiting constraints.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">3. Telemetry</h2>
            <p>We collect basic platform telemetry to audit system performance and hardware load.</p>
          </div>
        </ScrollReveal>
      </div>
    </div>
  </PageTransition>
);

export default Privacy;
