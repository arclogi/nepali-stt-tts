import React from 'react';
import { PageTransition, ScrollReveal, NeuralGrid, FloatingOrbs, NoiseTexture } from '../components/VisualElements';

const Terms = () => (
  <PageTransition>
    <div className="min-h-screen pt-28 pb-20 px-4 relative flex items-center justify-center bg-[#FDFDFF]">
      <NeuralGrid />
      <FloatingOrbs />
      <NoiseTexture />
      <div className="max-w-3xl mx-auto relative z-10 w-full text-center md:text-left">
        <ScrollReveal>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900 mb-6 text-center">Terms of Service</h1>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-10 shadow-sm text-slate-600 space-y-6 text-sm text-left leading-relaxed">
            <p><strong>Last Updated: {new Date().getFullYear()}</strong></p>
            <p>By accessing or using Gunj Neural AI endpoints and dashboards, you agree to comply with and be bound by the following Terms of Service.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">1. Service Usage Guidelines</h2>
            <p>You agree not to utilize our Text-to-Speech (TTS) models to generate deceptive, harmful, or maliciously cloned audio materials intended to defraud or impersonate unauthorized individuals.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">2. Service Modifications</h2>
            <p>We preserve the right to suspend or enforce rate-limits upon the API or Workspace dashboards for maintenance protocols or to prevent overarching abuse.</p>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">3. Liability</h2>
            <p>The neural transcriptions may contain inevitable confidence distortions or errors. We bear no liability for operational damages resulting from transcription inaccuracies.</p>
          </div>
        </ScrollReveal>
      </div>
    </div>
  </PageTransition>
);

export default Terms;
