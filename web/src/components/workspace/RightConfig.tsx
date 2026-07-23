import React from 'react';
import clsx from 'clsx';
import { Loader2, AlertCircle, Upload, Check } from 'lucide-react';
import { AsrIcon } from '../../components/icons';
import { TTS_VOICES } from './WorkspaceConfig';
import type { SystemSettings } from '../../types';

interface RightConfigProps {
  activeTab: 'asr' | 'tts';
  settings: SystemSettings | null;
  ttsEngine: 'vits' | 'voxcpm';
  setTtsEngine: (e: 'vits' | 'voxcpm') => void;
  selectedVoice: string;
  setSelectedVoice: (v: string) => void;
  voxLanguage: string;
  setVoxLanguage: (l: string) => void;
  voxMode: 'standard' | 'design' | 'clone' | 'ultimate';
  setVoxMode: (m: 'standard' | 'design' | 'clone' | 'ultimate') => void;
  voxDesign: string;
  setVoxDesign: (d: string) => void;
  voxStyle: string;
  setVoxStyle: (s: string) => void;
  voxRefText: string;
  setVoxRefText: (t: string) => void;
  voxCfg: number;
  setVoxCfg: (v: number) => void;
  voxSteps: number;
  setVoxSteps: (v: number) => void;
  voxRecording: boolean;
  startVoxRecording: () => void;
  stopVoxRecording: () => void;
  voxRefName: string | null;
  loadVoxReference: (f: File) => void;
  voxIs2B: boolean;
  voxStatus: { ready: boolean; device?: string; model?: string; error?: string | null } | null;
  voxLanguages: string[];
  setResult: (r: any) => void;
  setError: (e: any) => void;
  setVoxRefB64: (b: string | null) => void;
  setVoxRefName: (n: string | null) => void;
}

const ReqTag = () => (
  <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.32px] bg-[#fff1f1] text-[#a2191f] border border-[#ffd7d9]">
    Required
  </span>
);

const ConfigSection = ({ title, action, children }: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="border-b border-[#e0e0e0] px-4 py-4">
    {title && (
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="carbon-label text-[#525252]">{title}</h3>
        {action}
      </div>
    )}
    {children}
  </div>
);

const SpecRow = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[#eaeaea] py-2 last:border-0">
    <div className="min-w-0">
      <div className="text-xs uppercase tracking-[0.32px] text-[#525252]">{label}</div>
      {sub && <div className="truncate text-[11px] text-[#525252]">{sub}</div>}
    </div>
    <div className="shrink-0 text-right font-mono text-sm font-semibold text-[#161616]">{value}</div>
  </div>
);

const SliderRow = ({ label, value, valueLabel, min, max, step, onChange }: {
  label: string;
  value: number;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) => (
  <div className="mb-4 last:mb-0">
    <div className="mb-1.5 flex items-center justify-between text-xs text-[#525252]">
      <span>{label}</span>
      <span className="font-mono font-semibold tabular-nums text-[#161616]">{valueLabel}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full accent-arclogi-primary"
    />
  </div>
);

const VoiceOption = ({ native, name, subtitle, badge, selected, onClick }: {
  native: string; name: string; subtitle: string; badge: string; selected: boolean; onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={clsx(
      "flex items-center gap-3 p-3 text-left transition-colors",
      selected ? "bg-[#edf5ff]" : "bg-white hover:bg-[#f4f4f4]",
    )}
  >
    <span className={clsx(
      "flex h-9 w-9 shrink-0 items-center justify-center text-base font-light",
      selected ? "bg-arclogi-primary text-white" : "bg-[#f4f4f4] text-[#161616]",
    )}>
      {native.charAt(0)}
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-1.5">
        <span className={clsx("text-sm font-semibold", selected ? "text-arclogi-primary" : "text-[#161616]")}>{name}</span>
        <span className="text-xs text-[#525252]">{native}</span>
      </span>
      <span className="block truncate text-xs text-[#525252]">{subtitle}</span>
    </span>
    {selected
      ? <Check className="h-4 w-4 shrink-0 text-arclogi-primary" />
      : <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252]">{badge.replace('Neural ', '')}</span>}
  </button>
);

export const RightConfig: React.FC<RightConfigProps> = ({
  activeTab, settings, ttsEngine, setTtsEngine, selectedVoice, setSelectedVoice,
  voxLanguage, setVoxLanguage, voxMode, setVoxMode, voxDesign, setVoxDesign,
  voxStyle, setVoxStyle, voxRefText, setVoxRefText, voxCfg, setVoxCfg, voxSteps, setVoxSteps,
  voxRecording, startVoxRecording, stopVoxRecording, voxRefName, loadVoxReference,
  voxIs2B, voxStatus, voxLanguages, setResult, setError, setVoxRefB64, setVoxRefName
}) => {
  const asrMaxFileMb = Number(settings?.asr_max_file_size_mb ?? 10);
  const asrMaxDurationSec = Number(settings?.asr_max_duration_seconds ?? 180);

  return (
    <aside className="custom-scrollbar shrink-0 border-t border-[#e0e0e0] bg-[#f4f4f4] lg:h-full lg:w-[320px] lg:overflow-y-auto lg:border-l lg:border-t-0">
      <div className="sticky top-0 z-20 border-b border-[#e0e0e0] bg-[#f4f4f4] px-4 py-3">
        <span className="carbon-label text-[#525252]">Engine Settings</span>
      </div>
      
      {activeTab === 'asr' ? (
        <>
          <div className="border-b border-[#e0e0e0] p-4">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-arclogi-primary text-white">
                <AsrIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#161616]">Wav2Vec2 · MMS-300M</div>
                <div className="text-xs text-[#525252]">Nepali recognition · v1.4.0</div>
              </div>
            </div>
          </div>

          <details className="group border-b border-[#e0e0e0]">
            <summary className="cursor-pointer list-none bg-white p-4 text-xs font-semibold uppercase tracking-[0.32px] text-[#161616] hover:bg-[#f4f4f4]">
              Advanced Settings & Specs
            </summary>
            <div className="border-t border-[#e0e0e0]">
              <div className="grid grid-cols-2 gap-px border-b border-[#e0e0e0] bg-[#e0e0e0]">
                <div className="bg-[#f4f4f4] p-4">
                  <div className="font-mono text-2xl font-semibold leading-none text-arclogi-primary">9.01%</div>
                  <div className="carbon-label mt-2">Word error</div>
                  <div className="text-[11px] text-[#525252]">held-out test set</div>
                </div>
                <div className="bg-[#f4f4f4] p-4">
                  <div className="font-mono text-2xl font-semibold leading-none text-arclogi-primary">2.35%</div>
                  <div className="carbon-label mt-2">Char error</div>
                  <div className="text-[11px] text-[#525252]">held-out test set</div>
                </div>
              </div>
              <div className="bg-[#f4f4f4] p-4">
                <SpecRow label="Max file size" value={`${asrMaxFileMb} MB`} />
                <SpecRow label="Max duration" value={`${Math.round(asrMaxDurationSec / 60)} min`} />
                <SpecRow label="Input rate" value="16 kHz" sub="Mono" />
                <SpecRow label="Decoder" value="CTC + KenLM" sub="4-gram unpruned" />
              </div>
            </div>
          </details>
        </>
      ) : (
        <>
          <ConfigSection title="Engine">
            <div className="grid grid-cols-1 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
              {[
                { id: 'vits' as const, name: 'Nepali Voices', sub: 'arclogi-vits-v1 · 4 voices', tag: 'Native' },
                { id: 'voxcpm' as const, name: 'Multilingual & Cloning', sub: 'VoxCPM2 · 30 languages', tag: 'New' },
              ].map((e) => {
                const on = ttsEngine === e.id;
                return (
                  <button
                    key={e.id}
                    onClick={() => { setTtsEngine(e.id); setResult(null); setError(null); }}
                    className={clsx("p-3 text-left transition-colors", on ? "bg-[#161616] text-white" : "bg-white text-[#161616] hover:bg-[#f4f4f4]")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{e.name}</span>
                      <span className={clsx("border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.32px]", on ? "border-arclogi-primary/40 bg-arclogi-primary/20 text-arclogi-primary" : "border-[#c6c6c6] bg-[#f4f4f4] text-[#525252]")}>{e.tag}</span>
                    </div>
                    <div className={clsx("mt-0.5 text-xs", on ? "text-white/60" : "text-[#525252]")}>{e.sub}</div>
                  </button>
                );
              })}
            </div>
          </ConfigSection>

          {ttsEngine === 'vits' ? (
            <>
              <ConfigSection title="Voice">
                <div className="grid grid-cols-1 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                  {TTS_VOICES.map((v) => (
                    <VoiceOption
                      key={v.id}
                      native={v.native}
                      name={v.name}
                      subtitle={v.subtitle}
                      badge={v.badge}
                      selected={selectedVoice === v.id}
                      onClick={() => setSelectedVoice(v.id)}
                    />
                  ))}
                </div>
              </ConfigSection>
              <details className="group border-b border-[#e0e0e0]">
                <summary className="cursor-pointer list-none bg-white p-4 text-xs font-semibold uppercase tracking-[0.32px] text-[#161616] hover:bg-[#f4f4f4]">
                  Advanced Settings & Specs
                </summary>
                <div className="border-t border-[#e0e0e0] bg-[#f4f4f4] p-4">
                  <SpecRow label="Architecture" value="VITS" sub="Multi-speaker" />
                  <SpecRow label="Parameters" value="86M" />
                  <SpecRow label="Output rate" value="22.05 kHz" />
                  <SpecRow label="Synthesis" value="Per-sentence" sub="Natural prosody" />
                  <SpecRow label="Speakers" value="4 voices" sub="Sita · Gita · Bibek · Prakash" />
                  <SpecRow label="Inference" value="CPU" sub="2 workers" />
                </div>
              </details>
            </>
          ) : (
            <>
              <ConfigSection title="Mode">
                <div className="grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                  {[
                    { id: 'standard' as const, name: 'Standard', sub: 'Plain speech' },
                    { id: 'design' as const, name: 'Voice Design', sub: 'Describe a voice' },
                    { id: 'clone' as const, name: 'Voice Clone', sub: 'From a sample' },
                    { id: 'ultimate' as const, name: 'Ultimate', sub: 'Max fidelity' },
                  ].map((m) => {
                    const on = voxMode === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setVoxMode(m.id)}
                        className={clsx("p-2.5 text-left transition-colors", on ? "bg-arclogi-primary text-white" : "bg-white text-[#161616] hover:bg-[#f4f4f4]")}
                      >
                        <div className="text-xs font-semibold">{m.name}</div>
                        <div className={clsx("mt-0.5 text-[11px]", on ? "text-white/70" : "text-[#525252]")}>{m.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </ConfigSection>

              <ConfigSection title="Language">
                <select
                  value={voxLanguage}
                  onChange={(e) => setVoxLanguage(e.target.value)}
                  className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] focus:border-arclogi-primary focus:outline-none"
                >
                  {(voxLanguages.length ? voxLanguages : ['English', 'Mandarin Chinese', 'Spanish', 'French', 'German', 'Hindi', 'Japanese', 'Korean', 'Arabic', 'Russian']).map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-[#525252]">Auto-detected from your text — this is just a hint.</p>
              </ConfigSection>

              {voxMode === 'design' && (
                <ConfigSection title="Voice design">
                  <label className="carbon-label mb-1 block text-[#525252]">Describe the voice<ReqTag /></label>
                  <input
                    value={voxDesign}
                    onChange={(e) => setVoxDesign(e.target.value)}
                    placeholder="A young woman, gentle and warm"
                    className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#6f6f6f] focus:border-arclogi-primary focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#525252]">Describes the voice's character — it is <strong>not spoken</strong>.</p>
                  {voxStatus?.ready && !voxIs2B && (
                    <p className="mt-1 flex items-center gap-1.5 border border-[#f1c21b] bg-[#fcf4d6] px-2 py-1 text-xs font-semibold text-[#684e1a]">
                      <AlertCircle className="h-3 w-3 flex-shrink-0" /> Ignored on this test model (VoxCPM2 only).
                    </p>
                  )}
                </ConfigSection>
              )}

              {(voxMode === 'clone' || voxMode === 'ultimate') && (
                <ConfigSection title="Reference audio">
                  <label className="carbon-label mb-1 block text-[#525252]">Voice to clone<ReqTag /></label>
                  <div className="flex items-stretch gap-2">
                    <label className={clsx(
                      "flex min-w-0 flex-1 cursor-pointer items-center gap-2 border border-dashed px-3 py-2.5 text-sm",
                      voxRecording ? "pointer-events-none border-[#c6c6c6] bg-[#f4f4f4] text-[#525252]" : "border-[#c6c6c6] bg-[#f4f4f4] text-[#525252] hover:border-arclogi-primary"
                    )}>
                      <Upload className="h-4 w-4 flex-shrink-0 text-arclogi-primary" />
                      <span className="truncate">{voxRefName || 'Upload (3–10 s)'}</span>
                      <input type="file" accept="audio/*" className="hidden" disabled={voxRecording} onChange={(e) => { const f = e.target.files?.[0]; if (f) loadVoxReference(f); }} />
                    </label>
                    <button
                      type="button"
                      onClick={voxRecording ? stopVoxRecording : startVoxRecording}
                      className={clsx(
                        "flex flex-shrink-0 items-center gap-1.5 border px-3 py-2.5 text-sm font-semibold transition-colors",
                        voxRecording ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]" : "border-[#c6c6c6] bg-white text-[#161616] hover:border-arclogi-primary"
                      )}
                    >
                      {voxRecording ? 'Stop' : 'Record'}
                    </button>
                  </div>

                  {voxRefName && !voxRecording && (
                    <button
                      type="button"
                      onClick={() => { setVoxRefB64(null); setVoxRefName(null); }}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#a2191f] hover:underline"
                    >
                       Clear ({voxRefName})
                    </button>
                  )}
                  {voxRecording && <p className="mt-1 text-xs font-semibold text-[#a2191f]">● Recording — speak now, then stop.</p>}

                  {voxMode === 'clone' && (
                    <div className="mt-3">
                      <label className="carbon-label mb-1 block text-[#525252]">Style</label>
                      <input
                        value={voxStyle}
                        onChange={(e) => setVoxStyle(e.target.value)}
                        placeholder="slightly faster, cheerful tone"
                        className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#6f6f6f] focus:border-arclogi-primary focus:outline-none"
                      />
                      <p className="mt-1 text-xs text-[#525252]">Steers delivery — <strong>not spoken</strong>.</p>
                    </div>
                  )}
                  {voxMode === 'ultimate' && (
                    <div className="mt-3">
                      <label className="carbon-label mb-1 block text-[#525252]">Reference transcript</label>
                      <input
                        value={voxRefText}
                        onChange={(e) => setVoxRefText(e.target.value)}
                        placeholder="Exact words spoken in the reference clip"
                        className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#6f6f6f] focus:border-arclogi-primary focus:outline-none"
                      />
                    </div>
                  )}
                </ConfigSection>
              )}

              <details className="group border-b border-[#e0e0e0]">
                <summary className="cursor-pointer list-none bg-white p-4 text-xs font-semibold uppercase tracking-[0.32px] text-[#161616] hover:bg-[#f4f4f4]">
                  Advanced Settings & Specs
                </summary>
                <div className="border-t border-[#e0e0e0] bg-[#f4f4f4] p-4">
                  <SliderRow label="Expressiveness (cfg)" value={voxCfg} valueLabel={voxCfg.toFixed(1)} min={1} max={4} step={0.1} onChange={(v) => setVoxCfg(v)} />
                  <SliderRow label="Quality (steps)" value={voxSteps} valueLabel={`${voxSteps}`} min={4} max={30} step={1} onChange={(v) => setVoxSteps(Math.round(v))} />
                  
                  {voxStatus && !voxStatus.ready && (
                    <div className="mt-4 flex items-center gap-2 border border-[#f1c21b] bg-[#fcf4d6] px-3 py-2 text-xs font-semibold text-[#684e1a]">
                      <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin" />
                      {voxStatus.error ? `Offline — ${voxStatus.error}` : 'Warming up the 2B model...'}
                    </div>
                  )}
                  {voxStatus?.ready && (
                    <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#0e6027]">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                      VoxCPM2 ready{voxStatus.device ? ` · ${voxStatus.device}` : ''}
                    </div>
                  )}
                </div>
              </details>
            </>
          )}
        </>
      )}
    </aside>
  );
};
