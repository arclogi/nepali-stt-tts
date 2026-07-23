import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { Upload, Play, Pause, Loader2, AlertCircle, Download, Copy, Check, Square, ArrowRight, X } from 'lucide-react';
import { AsrIcon, TtsIcon, WaveIcon, ShieldAlertIcon } from '../../components/icons';
import { NeuralGrid, MagneticButton } from '../../components/VisualElements';
import type { SystemSettings, BillingSnapshot } from '../../types';

interface DashboardResult {
  transcription: string;
  latency_ms: number;
  audioBlob?: Blob;
  confidence?: number;
}

interface QueueItem {
  id: string;
  file: File;
  name: string;
  addedAt: number;
}

interface MainCanvasProps {
  activeTab: 'asr' | 'tts';
  settings: SystemSettings | null;
  billing: BillingSnapshot | null;
  isLoading: boolean;
  error: string | null;
  result: DashboardResult | null;
  file: File | null;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isRecording: boolean;
  startRecording: () => void;
  stopRecording: () => void;
  processingFileName: string | null;
  audioQueue: QueueItem[];
  setAudioQueue: React.Dispatch<React.SetStateAction<QueueItem[]>>;
  handleTranscribe: () => void;
  isCopied: boolean;
  copyToClipboard: () => void;
  ttsText: string;
  setTtsText: (t: string) => void;
  ttsEngine: 'vits' | 'voxcpm';
  voxLanguage: string;
  ttsOverLimit: boolean;
  ttsMaxChars: number;
  ttsMaxWords: number;
  ttsWordCount: number;
  handleSynthesize: () => void;
  ttsDisplayName: string;
  ttsDisplaySub: string;
  ttsDisplayBadge: string;
  ttsFileLabel: string;
  frequencyBars: number[];
  isPlaying: boolean;
  togglePlayPause: () => void;
  currentTime: number;
  duration: number;
  handleSeek: (e: React.ChangeEvent<HTMLInputElement>) => void;
  downloadAudio: () => void;
  filePreviewUrl: string | null;
}

const formatTime = (time: number) => {
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const MaintenanceView = ({ type }: { type: 'ASR' | 'TTS' }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="relative flex flex-col items-center justify-center min-h-[62vh] bg-[#161616] overflow-hidden"
  >
    <NeuralGrid />
    <div className="relative z-10 bg-white/5 backdrop-blur-2xl p-10 md:p-12 rounded-[3rem] border border-white/10 shadow-2xl max-w-md w-full mx-4 text-center">
      <ShieldAlertIcon className="h-16 w-16 text-[#f1c21b] mx-auto mb-6 animate-pulse" />
      <h2 className="text-3xl font-semibold text-white tracking-normal mb-4 uppercase">{type} Engine Suspended</h2>
      <p className="text-[#6f6f6f] font-semibold uppercase tracking-widest text-[11px] mb-8 leading-relaxed">
        Maintenance Protocol Active · The {type === 'ASR' ? 'speech recognition' : 'speech synthesis'} engine has been temporarily suspended by the administrator.
      </p>
      <a href="/" className="block w-full py-4 bg-white text-[#161616] rounded-2xl font-semibold uppercase tracking-widest text-xs hover:bg-[#e0e0e0] transition-all">
        Return to Core
      </a>
    </div>
  </motion.div>
);

export const MainCanvas: React.FC<MainCanvasProps> = ({
  activeTab, settings, billing, isLoading, error, result, file, handleFileChange,
  isRecording, startRecording, stopRecording, processingFileName, audioQueue, setAudioQueue,
  handleTranscribe, isCopied, copyToClipboard, ttsText, setTtsText, ttsEngine,
  ttsOverLimit, ttsMaxChars, ttsMaxWords, ttsWordCount,
  handleSynthesize, ttsDisplayName, ttsDisplaySub, ttsDisplayBadge, ttsFileLabel,
  frequencyBars, isPlaying, togglePlayPause, currentTime, duration, handleSeek, downloadAudio, filePreviewUrl
}) => {
  return (
    <main className="flex min-w-0 flex-1 flex-col bg-white lg:h-full lg:overflow-hidden">
      <div className="flex flex-col border-b border-[#e0e0e0] bg-white">
        <div className="flex items-center gap-4 border-b border-[#e0e0e0] bg-[#f4f4f4] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252]">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
            System Ready
          </div>
          <div className="h-3 w-px bg-[#d8d8d8]" />
          <div className="flex items-center gap-1.5">
            Engine: {activeTab === 'asr' ? 'Wav2Vec2 MMS-300M' : (ttsEngine === 'vits' ? 'VITS Native' : 'VoxCPM2')}
          </div>
          {activeTab === 'asr' && audioQueue.length > 0 && (
            <>
              <div className="h-3 w-px bg-[#d8d8d8]" />
              <div className="flex items-center gap-1.5 text-arclogi-primary">
                Queue: {audioQueue.length}
              </div>
            </>
          )}
          {billing && billing[activeTab] && (
            <>
              <div className="h-3 w-px bg-[#d8d8d8]" />
              <div className="flex items-center gap-1.5 text-arclogi-primary">
                Credits: {billing[activeTab]?.remaining ?? 0}
              </div>
            </>
          )}
          {isLoading && (
            <>
              <div className="h-3 w-px bg-[#d8d8d8]" />
              <span className="flex items-center gap-1.5 text-arclogi-primary">
                <Loader2 className="h-3 w-3 animate-spin" />
                {activeTab === 'asr' ? 'Transcribing' : 'Generating'}
              </span>
            </>
          )}
        </div>

        <div className="px-5 py-3.5">
          <h1 className="truncate font-sans text-xl font-semibold text-[#161616]">
            {activeTab === 'asr' ? 'Speech to text' : 'Text to speech'}
          </h1>
          <p className="mt-0.5 truncate text-xs text-[#525252]">
            {activeTab === 'asr'
              ? 'Transcribe Nepali audio into accurate text.'
              : 'Generate natural speech from text — Nepali and 30+ languages.'}
          </p>
        </div>
      </div>

      <div className="custom-scrollbar flex-1 overflow-y-auto p-5 relative">
        <AnimatePresence mode="wait">
          {activeTab === 'asr' ? (
            settings && settings.asr_enabled === false ? (
              <MaintenanceView key="asr-m" type="ASR" />
            ) : (
              <motion.div key="asr" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }} className="flex h-full flex-col gap-4">
                
                <div className="sticky -top-5 z-20 mb-1 border-b border-[#e0e0e0] bg-white pt-5 pb-2">
                  <span className="carbon-label text-[#525252]">Workspace</span>
                </div>
                
                <div className="flex flex-col lg:flex-row gap-3 shrink-0">
                  <div className="grid grid-cols-2 gap-3 flex-1">
                    <div className={clsx("relative", isLoading && "opacity-50 pointer-events-none")}>
                      <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" id="audio-upload" disabled={isLoading} />
                      <label htmlFor="audio-upload" className="relative flex flex-col h-32 justify-end border border-dashed border-[#c6c6c6] p-3 cursor-pointer overflow-hidden transition-all hover:bg-[#f4f4f4] hover:border-arclogi-primary group">
                        <div className="bg-[#edf5ff] p-2 inline-block self-start group-hover:bg-arclogi-primary/15 transition-colors mb-auto mt-0">
                          <Upload className="h-4 w-4 text-arclogi-primary" />
                        </div>
                        <h3 className="text-xs font-semibold text-[#161616] line-clamp-1">{file && !isRecording ? file.name : "Choose file"}</h3>
                        <p className="text-[11px] text-[#6f6f6f] mt-0.5">WAV · MP3 · FLAC</p>
                      </label>
                    </div>

                    <button
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isLoading}
                      className={clsx(
                        "relative flex flex-col h-32 w-full justify-end items-start text-left border border-dashed p-3 transition-colors overflow-hidden group",
                        isRecording ? "border-[#da1e28] bg-[#fff1f1]" : "border-[#c6c6c6] hover:bg-[#f4f4f4] hover:border-arclogi-primary",
                        isLoading && "opacity-50 pointer-events-none cursor-not-allowed"
                      )}
                    >
                      {isRecording && (
                        <motion.div animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="absolute inset-0 bg-[#da1e28]/10" />
                      )}
                      <div className={clsx(
                        "p-2 inline-block self-start mb-auto transition-colors",
                        isRecording ? "bg-[#da1e28] text-white animate-pulse" : "bg-[#edf5ff] text-arclogi-primary group-hover:bg-arclogi-primary/15"
                      )}>
                        {isRecording ? <Square className="h-4 w-4 fill-current" /> : <AsrIcon className="h-4 w-4" />}
                      </div>
                      <h3 className={clsx("text-xs font-semibold", isRecording ? "text-[#a2191f]" : "text-[#161616]")}>
                        {isRecording ? "Click to stop" : "Record mic"}
                      </h3>
                      <p className="text-[11px] text-[#6f6f6f] mt-0.5">16 kHz · Real-time</p>
                    </button>
                  </div>
                  
                  <div className="flex flex-col gap-3 shrink-0 lg:w-72">
                    {file && !isRecording && (
                      <div className="bg-white border border-[#e0e0e0] p-3">
                        <p className="carbon-label mb-1.5">Preview</p>
                        <audio src={filePreviewUrl ?? undefined} controls className="w-full outline-none h-8" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleTranscribe()}
                      disabled={isLoading || !file || isRecording}
                      className={clsx(
                        "carbon-button w-full h-full min-h-[48px] justify-center",
                        (!file || isRecording) && "opacity-40 cursor-not-allowed",
                        isLoading && "cursor-wait opacity-70"
                      )}
                    >
                      {isLoading ? (
                        <span className="flex items-center whitespace-nowrap"><Loader2 className="h-4 w-4 animate-spin mr-3" />Processing</span>
                      ) : (
                        <span className="flex items-center whitespace-nowrap"><Play className="h-4 w-4 mr-3 fill-current" />Transcribe audio</span>
                      )}
                    </button>
                  </div>
                </div>

                {((isLoading && processingFileName) || audioQueue.length > 0 || error) && (
                  <div className="flex flex-col gap-3 shrink-0">
                    {isLoading && processingFileName && (
                      <div className="flex items-center gap-3 p-3 bg-[#edf5ff] border border-arclogi-primary/30">
                        <div className="relative flex-shrink-0">
                          <div className="h-2 w-2 bg-arclogi-primary animate-pulse" />
                          <div className="absolute inset-0 h-2 w-2 bg-arclogi-primary animate-ping opacity-30" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="carbon-label text-arclogi-primary">Processing</p>
                          <p className="text-xs font-medium text-[#161616] truncate">{processingFileName}</p>
                        </div>
                        <Loader2 className="h-4 w-4 text-arclogi-primary animate-spin flex-shrink-0" />
                      </div>
                    )}
                    {audioQueue.length > 0 && (
                      <div className="space-y-2">
                        <p className="carbon-label px-1">Queue · {audioQueue.length} pending</p>
                        {audioQueue.map((item, idx) => (
                          <div key={item.id} className="flex items-center gap-3 p-3 bg-[#f4f4f4] border border-[#e0e0e0]">
                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center bg-[#e0e0e0] text-[11px] font-semibold text-[#525252]">
                              {idx + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-[#525252] truncate">{item.name}</p>
                              <p className="text-[11px] text-[#6f6f6f]">Waiting in queue</p>
                            </div>
                            <button
                              onClick={() => setAudioQueue(prev => prev.filter(q => q.id !== item.id))}
                              className="p-1.5 text-[#525252] hover:text-[#a2191f] transition-colors flex-shrink-0"
                              title="Remove from queue"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {error && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-[#fff1f1] border border-[#da1e28] text-[#a2191f] flex items-center font-semibold text-sm">
                        <AlertCircle className="h-4 w-4 mr-2.5 flex-shrink-0" />
                        {error}
                      </motion.div>
                    )}
                  </div>
                )}

                <div className="sticky -top-5 z-20 mt-2 mb-1 border-b border-[#e0e0e0] bg-white pt-5 pb-2">
                  <span className="carbon-label text-[#525252]">Output</span>
                </div>

                <motion.div layout transition={{ layout: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }} className="carbon-dark-panel flex min-h-[200px] flex-1 flex-col p-5 text-white">
                  {!result && !isLoading && (
                    <div className="flex-1 flex flex-col items-center justify-center opacity-30 select-none">
                      <WaveIcon className="h-8 w-8 mb-3" />
                      <p className="text-sm font-semibold">Transcription will appear here</p>
                      <p className="text-xs mt-1">Upload or record audio to begin</p>
                    </div>
                  )}

                  {isLoading && (
                    <div className="flex-1 flex flex-col items-center justify-center gap-3">
                      <div className="h-8 w-8 border-2 border-white/20 border-t-arclogi-primary rounded-full animate-spin" />
                      <p className="text-sm font-semibold">Transcribing audio</p>
                      <p className="text-xs text-white/50">Neural engine processing</p>
                    </div>
                  )}

                  {result && !isLoading && (
                    <div className="flex flex-col h-full">
                      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#6f6f6f]">Transcription Ready</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-white/50 tabular-nums">{result.latency_ms > 0 ? `${(result.latency_ms / 1000).toFixed(2)} s` : ''}</span>
                          <button
                            onClick={copyToClipboard}
                            className="inline-flex items-center gap-1.5 border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                          >
                            {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{isCopied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex-1 overflow-auto mb-4">
                        <p className="text-xl font-medium text-white leading-relaxed">{result.transcription}</p>
                      </div>
                      {result.confidence && (
                        <div className="flex items-center space-x-3">
                          <span className="text-[11px] font-semibold text-[#6f6f6f] uppercase tracking-widest flex-shrink-0">Confidence</span>
                          <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${result.confidence * 100}%` }} className="h-full bg-arclogi-primary rounded-full" />
                          </div>
                          <span className="text-xs font-semibold text-arclogi-primary flex-shrink-0">{(result.confidence * 100).toFixed(1)}%</span>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )
          ) : (
            settings && settings.tts_enabled === false ? (
              <MaintenanceView key="tts-m" type="TTS" />
            ) : (
              <motion.div key="tts" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }} className="flex h-full flex-col gap-4">
                <div className="sticky -top-5 z-20 mb-1 border-b border-[#e0e0e0] bg-white pt-5 pb-2">
                  <span className="carbon-label text-[#525252]">Workspace</span>
                </div>
                <textarea
                  value={ttsText}
                  onChange={e => setTtsText(e.target.value)}
                  placeholder={ttsEngine === 'voxcpm' ? 'Type or paste text in any of the 30 supported languages…' : 'नेपाली पाठ टाइप गर्नुस् वा टाँस्नुस्…'}
                  className={clsx(
                    "w-full flex-1 min-h-[200px] resize-none border bg-white px-5 py-4 text-lg leading-relaxed text-[#161616] placeholder:text-[#6f6f6f] focus:outline-none",
                    ttsOverLimit ? "border-[#da1e28]" : "border-[#c6c6c6] focus:border-arclogi-primary"
                  )}
                />

                {result?.audioBlob && (
                  <>
                    <div className="sticky -top-5 z-20 mt-2 mb-1 border-b border-[#e0e0e0] bg-white pt-5 pb-2">
                      <span className="carbon-label text-[#525252]">Output</span>
                    </div>
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="carbon-dark-panel p-4 text-white">
                    <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/10">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-arclogi-primary/20 border border-arclogi-primary/30">
                          <TtsIcon className="h-4 w-4 text-arclogi-primary" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-white">{ttsDisplayName}</span>
                            <span className="text-white/30">·</span>
                            <span className="text-sm text-white/60">{ttsDisplaySub}</span>
                          </div>
                          <span className="mt-0.5 inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.32px] bg-arclogi-primary/20 text-arclogi-primary border border-arclogi-primary/30">
                            {ttsDisplayBadge}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-[#6f6f6f]">Ready</span>
                      </div>
                    </div>

                    <div className="h-16 mb-3 flex items-center justify-between px-1 gap-[2px] bg-white/5 border border-white/5 overflow-hidden">
                      {frequencyBars.map((height, i) => (
                        <motion.div
                          key={i}
                          className="flex-1 bg-arclogi-primary rounded-full"
                          animate={{
                            height: `${Math.min(100, Math.max(8, height))}%`,
                            opacity: 0.3 + (height / 100) * 0.7
                          }}
                          transition={{ type: "spring", stiffness: 350, damping: 25 }}
                          style={{ originY: 0.5, boxShadow: height > 35 ? `0 0 20px rgba(8, 145, 178, ${height / 250})` : 'none' }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <button onClick={togglePlayPause} className="p-3 bg-white text-[#161616] rounded-full hover:scale-110 active:scale-95 transition-all shadow-xl flex-shrink-0">
                        {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
                      </button>
                      <div className="flex-grow space-y-1.5 min-w-0">
                        <div className="flex justify-between text-xs font-semibold text-[#6f6f6f] tabular-nums">
                          <span className={isPlaying ? "text-arclogi-primary" : ""}>{formatTime(currentTime)}</span>
                          <span>{formatTime(duration)}</span>
                        </div>
                        <input type="range" min="0" max={duration || 0} step="0.01" value={currentTime} onChange={handleSeek}
                          className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-arclogi-primary"
                        />
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {result.latency_ms > 0 && <span className="hidden sm:block text-[11px] font-semibold tabular-nums text-[#6f6f6f] border border-white/10 px-2 py-1">{(result.latency_ms / 1000).toFixed(2)} s</span>}
                        <button onClick={downloadAudio} className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-white/5 border border-white/10 text-white hover:bg-white/20 transition-all">
                          <Download className="h-3.5 w-3.5" />
                          <span className="hidden sm:block text-[11px] font-semibold uppercase tracking-[0.32px]">{ttsFileLabel}.wav</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                  </>
                )}

                {error && (
                  <div className="flex items-center border border-[#da1e28] bg-[#fff1f1] p-3 text-sm font-semibold text-[#a2191f]">
                    <AlertCircle className="mr-2.5 h-4 w-4 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[#e0e0e0] pt-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-medium tabular-nums">
                      <span className={clsx("inline-flex items-center gap-2 border px-3 py-1.5", ttsText.length > ttsMaxChars ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]" : "border-[#e0e0e0] bg-white text-[#525252]")}>
                        <span className="carbon-label">Chars</span>
                        <span className="font-semibold">{ttsText.length} / {ttsMaxChars}</span>
                      </span>
                      <span className={clsx("inline-flex items-center gap-2 border px-3 py-1.5", ttsWordCount > ttsMaxWords ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]" : "border-[#e0e0e0] bg-white text-[#525252]")}>
                        <span className="carbon-label">Words</span>
                        <span className="font-semibold">{ttsWordCount} / {ttsMaxWords}</span>
                      </span>
                    </div>
                    {ttsOverLimit && (
                      <p className="text-xs font-semibold text-[#a2191f] flex items-center gap-2">
                        <AlertCircle className="h-3.5 w-3.5" /> Over the synthesis limit. Trim the text before submitting.
                      </p>
                    )}
                  </div>
                  <MagneticButton onClick={handleSynthesize} disabled={!ttsText || isLoading || ttsOverLimit} className={clsx("carbon-button min-w-48 justify-center", (!ttsText || isLoading || ttsOverLimit) && "cursor-not-allowed opacity-60")}>
                    {isLoading ? (
                      <span className="flex items-center whitespace-nowrap"><Loader2 className="h-4 w-4 animate-spin mr-2" />Synthesizing</span>
                    ) : (
                      <span className="flex items-center whitespace-nowrap"><WaveIcon className="h-4 w-4 mr-2" />Convert to speech<ArrowRight className="h-4 w-4 ml-2" /></span>
                    )}
                  </MagneticButton>
                </div>
              </motion.div>
            )
          )}
        </AnimatePresence>
      </div>
    </main>
  );
};
