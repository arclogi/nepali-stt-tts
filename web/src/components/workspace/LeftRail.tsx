import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { LogIn, Shuffle } from 'lucide-react';
import { CoinsIcon } from '../../components/CoinsIcon';
import { AsrIcon, TtsIcon, WaveIcon } from '../../components/icons';
import { RAIL_TTS_SAMPLES, ttsSamples, pickVoxSample } from './WorkspaceConfig';
import type { BillingSnapshot } from '../../types';

interface HistoryItem { id: number; service: string; content: string; timestamp: string; }

interface LeftRailProps {
  activeTab: 'asr' | 'tts';
  setActiveTab: (tab: 'asr' | 'tts') => void;
  setResult: (r: any) => void;
  setError: (e: any) => void;
  billing: BillingSnapshot | null;
  railToken: string | null;
  currentHistory: HistoryItem[];
  setTtsText: (t: string) => void;
  ttsEngine: 'vits' | 'voxcpm';
  voxLanguage: string;
  ttsText: string;
}

const relativeTime = (ts: string): string => {
  const parsed = new Date(ts.replace(' ', 'T') + 'Z').getTime();
  if (Number.isNaN(parsed)) return '';
  const diff = Math.floor((Date.now() - parsed) / 1000);
  if (diff < 0) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const RailNavItem = ({ active, Icon, label, sub, onClick }: {
  active: boolean;
  Icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    aria-pressed={active}
    className={clsx(
      "group relative flex w-full items-center gap-3 px-3 py-3 text-left transition-colors",
      active ? "bg-[#edf5ff]" : "hover:bg-[#ececec]",
    )}
  >
    <span className={clsx("absolute left-0 top-0 h-full w-0.5 transition-colors", active ? "bg-arclogi-primary" : "bg-transparent")} />
    <span className={clsx(
      "flex h-8 w-8 shrink-0 items-center justify-center transition-colors",
      active ? "bg-arclogi-primary text-white" : "bg-white text-[#525252] group-hover:text-arclogi-primary",
    )}>
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0">
      <span className={clsx("block text-sm font-semibold", active ? "text-arclogi-primary" : "text-[#161616]")}>{label}</span>
      <span className="block truncate text-xs text-[#525252]">{sub}</span>
    </span>
  </button>
);

const RailCreditsChip = ({ billing, service }: { billing: BillingSnapshot; service: 'asr' | 'tts'; }) => {
  const credits = service === 'asr' ? billing.asr : billing.tts;
  const pct = credits.total === 0 ? 100 : Math.min(100, (credits.used / credits.total) * 100);
  const overConsumed = credits.remaining === 0;
  const lowOnCredits = !overConsumed && pct >= 75;
  const formatN = (n: number) => new Intl.NumberFormat('en-IN').format(n);
  const showUpgrade = billing.tier === 'free' || overConsumed || lowOnCredits;
  const cadenceLabel = billing.period_days === 7 ? 'weekly' : billing.period_days === 30 ? 'monthly' : 'auto';

  return (
    <div className="border-t border-[#e0e0e0] bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <CoinsIcon className={clsx("h-4 w-4 shrink-0", overConsumed ? "text-[#da1e28]" : "text-arclogi-primary")} />
          <span className="truncate font-mono text-sm font-semibold text-[#161616]">{formatN(credits.remaining)}</span>
          <span className="carbon-label">{service.toUpperCase()} left</span>
        </span>
        <span className={clsx(
          "border px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.32px]",
          billing.tier === 'free' ? "border-[#8d8d8d] text-[#525252]" : "border-arclogi-primary text-arclogi-primary",
        )}>
          {billing.tier.toUpperCase()}
        </span>
      </div>
      <div className="h-1 w-full bg-[#e0e0e0]">
        <div
          className={clsx("h-1 transition-all", overConsumed ? "bg-[#da1e28]" : lowOnCredits ? "bg-[#f1c21b]" : "bg-arclogi-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
          refreshes {cadenceLabel}
        </span>
        {showUpgrade && (
          <Link
            to="/pricing#tier-builder"
            className="inline-flex items-center gap-1 border border-arclogi-primary bg-white px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary transition-colors hover:bg-arclogi-primary hover:text-white"
          >
            Upgrade &rarr;
          </Link>
        )}
      </div>
    </div>
  );
};

export const LeftRail: React.FC<LeftRailProps> = ({
  activeTab, setActiveTab, setResult, setError, billing, railToken, currentHistory, setTtsText, ttsEngine, voxLanguage, ttsText
}) => {
  return (
    <aside className="flex shrink-0 flex-col border-b border-[#e0e0e0] bg-[#f4f4f4] lg:h-full lg:w-[240px] lg:border-b-0 lg:border-r">
      <div className="border-b border-[#e0e0e0] px-4 py-3 hidden lg:block">
        <div className="flex items-center gap-2">
          <WaveIcon className="h-4 w-4 text-arclogi-primary" />
          <span className="carbon-label text-arclogi-primary">Gunj Workspace</span>
        </div>
        <p className="mt-1 text-xs text-[#525252]">Nepali speech studio</p>
      </div>

      <div className="sticky top-0 z-20 border-b border-[#e0e0e0] bg-[#f4f4f4] px-3 py-2 hidden lg:block">
        <span className="carbon-label text-[#525252]">Navigation</span>
      </div>
      
      {/* Mobile top tabs (flex-row), desktop side tabs (flex-col) */}
      <nav className="flex flex-row lg:flex-col overflow-x-auto">
        <div className="flex-1 lg:flex-none">
          <RailNavItem
            active={activeTab === 'tts'}
            Icon={TtsIcon}
            label="Text &rarr; Speech"
            sub="TTS · synthesis"
            onClick={() => { setActiveTab('tts'); setResult(null); setError(null); }}
          />
        </div>
        <div className="flex-1 lg:flex-none">
          <RailNavItem
            active={activeTab === 'asr'}
            Icon={AsrIcon}
            label="Speech &rarr; Text"
            sub="ASR · transcription"
            onClick={() => { setActiveTab('asr'); setResult(null); setError(null); }}
          />
        </div>
      </nav>

      <div className="hidden lg:flex min-h-0 flex-1 flex-col border-t border-[#e0e0e0]">
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
          {currentHistory.length > 0 && (
            <>
              <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#e0e0e0] bg-[#f4f4f4] px-3 py-2">
                <span className="carbon-label text-[#525252]">Recent Sessions</span>
                <span className="font-mono text-[11px] tabular-nums text-[#525252]">{currentHistory.length}</span>
              </div>
              {currentHistory.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (activeTab === 'asr') setResult({ transcription: item.content, latency_ms: 0 });
                    else setTtsText(item.content);
                  }}
                  className="block w-full border-b border-[#e8e8e8] px-4 py-2.5 text-left transition-colors hover:bg-white"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="carbon-label inline-flex items-center gap-1.5">
                      <span className={clsx(
                        "flex h-4 w-4 items-center justify-center",
                        activeTab === 'asr' ? "bg-[#edf5ff] text-arclogi-primary" : "bg-[#161616] text-white"
                      )}>
                        {activeTab === 'asr' ? <AsrIcon className="h-2.5 w-2.5" /> : <TtsIcon className="h-2.5 w-2.5" />}
                      </span>
                      {activeTab === 'asr' ? 'Output' : 'Input'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#525252]">{relativeTime(item.timestamp)}</span>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#161616]">{item.content}</p>
                </button>
              ))}
            </>
          )}

          {activeTab === 'tts' && (
            <>
              <div className="sticky top-0 z-20 mb-1 border-b border-[#e0e0e0] bg-[#f4f4f4] px-3 py-2">
                <span className="carbon-label text-[#525252]">Presets</span>
              </div>
              <div className="space-y-0.5 px-2 pb-3">
                {ttsEngine === 'voxcpm' ? (
                  <button
                    onClick={() => setTtsText(pickVoxSample(voxLanguage, ttsText))}
                    className="flex w-full items-center gap-2.5 px-2 py-2 text-left text-[13px] font-medium text-[#161616] transition-colors hover:bg-white"
                  >
                    <Shuffle className="h-4 w-4 flex-shrink-0 text-arclogi-primary" />
                    <span className="flex-1 truncate">Load a {voxLanguage} sample</span>
                  </button>
                ) : (
                  RAIL_TTS_SAMPLES.map((label, i) => (
                    <button
                      key={label}
                      onClick={() => setTtsText(ttsSamples[i])}
                      className={clsx(
                        "flex w-full items-center gap-2.5 px-2 py-2 text-left text-[13px] font-medium transition-colors hover:bg-white",
                        ttsText === ttsSamples[i] ? "text-arclogi-primary" : "text-[#161616]"
                      )}
                    >
                      <span className={clsx(
                        "flex h-5 w-5 flex-shrink-0 items-center justify-center font-mono text-[11px] font-semibold",
                        ttsText === ttsSamples[i] ? "bg-arclogi-primary text-white" : "bg-[#edf5ff] text-arclogi-primary"
                      )}>{i + 1}</span>
                      <span className="flex-1 truncate">{label}</span>
                    </button>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === 'asr' && currentHistory.length === 0 && (
            <div className="px-4 pb-3 pt-3">
              <p className="text-[13px] font-medium leading-relaxed text-[#161616]">
                Upload a file or record from your mic in the canvas to get your first transcript.
              </p>
              <ul className="mt-3 space-y-2">
                {[
                  'Record at 16 kHz mono for the most accurate Nepali transcription.',
                  'Queue several files and they transcribe one after another.',
                  'Every transcript auto-saves to Recent above.',
                ].map((tip) => (
                  <li key={tip} className="flex gap-2 text-xs leading-relaxed text-[#525252]">
                    <span className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-arclogi-primary" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="hidden lg:block">
        {billing ? (
          <RailCreditsChip billing={billing} service={activeTab} />
        ) : !railToken ? (
          <div className="border-t border-[#e0e0e0] bg-white p-3">
            <p className="mb-2 text-xs leading-relaxed text-[#525252]">Sign in to track your credits and save history.</p>
            <Link
              to="/login"
              className="flex items-center justify-center gap-1.5 bg-arclogi-primary px-3 py-2 text-xs font-semibold uppercase tracking-[0.32px] text-white transition-colors hover:bg-arclogi-primary/90"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </Link>
          </div>
        ) : null}
      </div>
    </aside>
  );
};
