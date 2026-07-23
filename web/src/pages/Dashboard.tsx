
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';



import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import type { SystemSettings } from '../types';
import { TTS_VOICES } from '../components/workspace/WorkspaceConfig';

interface HistoryItem { id: number; service: string; content: string; timestamp: string; }
import { LeftRail } from '../components/workspace/LeftRail';
import { MainCanvas } from '../components/workspace/MainCanvas';
import { RightConfig } from '../components/workspace/RightConfig';
import { ttsSamples, pickVoxSample } from '../components/workspace/WorkspaceConfig';

/** Normalize an axios error `response.data.detail` into a renderable
 * string. FastAPI returns structured objects for 402 / 429 (see audit
 * #8); setting one directly into React state crashes the page with
 * "Objects are not valid as a React child". */
const errorDetail = (err: unknown, fallback: string): string => {
  if (!axios.isAxiosError(err)) return fallback;
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
    const code = (detail as { code?: unknown }).code;
    if (typeof code === 'string' && code) return `${fallback} (${code})`;
  }
  return fallback;
};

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

interface ServiceCredits {
  used: number;
  total: number;
  remaining: number;
}

interface BillingSnapshot {
  tier: 'free' | 'builder' | 'scale' | 'enterprise' | string;
  role: string;
  can_mint_tokens: boolean;
  paid_tiers: string[];
  asr: ServiceCredits;
  tts: ServiceCredits;
  period_started_at: string;
  period_ends_at: string;
  /** 30 for free, 7 for paid tiers. Surfaced so the RailCreditsChip can
   * tell the user "refreshes weekly" vs "monthly" without hard-coding. */
  period_days?: number;
}

// NST-107: the in-workspace API-token card has been retired.
//
// API keys are for the customer's own server-side code (cURL, Python
// SDK, server SDKs) — never for this site's workspace. The workspace
// always authenticates with the user's session JWT and bills against the
// user's weekly (paid) or monthly (free) credit grant.
//
// Mixing keys with workspace calls created two problems:
//   1. A stale `gunj_*` value lingering in localStorage from an older
//      session caused free users to see "Invalid or expired API token"
//      instead of being able to use their free credits.
//   2. It blurred the contract: workspace = subscription credits, API
//      key = server-to-server quota. Customers were confused about
//      which counter was being debited.
//
// We also wipe any legacy `arclogi_api_token_*` entries on mount so
// existing users never get the stale-token error after this deploy.

const Dashboard = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'asr' | 'tts'>('tts');

  // NST-107: clear any legacy `arclogi_api_token_*` localStorage entries
  // left over from before we retired the workspace API-token card. They
  // would otherwise still be shipped on every workspace call and cause
  // 401 "Invalid or expired API token" for free users with stale keys.
  useEffect(() => {
    localStorage.removeItem('arclogi_api_token_asr');
    localStorage.removeItem('arclogi_api_token_tts');
  }, []);

  // Workspace auth is always the session JWT. API keys (gunj_*) are for
  // the customer's own server-side code and live entirely in their
  // backend — never reach this UI.
  const buildAuthHeaders = useCallback((): Record<string, string> | undefined => {
    const jwt = localStorage.getItem('arclogi_token');
    return jwt ? { Authorization: `Bearer ${jwt}` } : undefined;
  }, []);

  // ── Billing + credits (NST-110) ────────────────────────────────────────
  // The workspace fetches /tokens/billing once on mount. It gives us
  // the user's tier (free vs paid), their remaining ASR/TTS credits this
  // period, and the can_mint_tokens flag we use to hide the API-token card
  // from non-paid users. We re-fetch after each successful submission so
  // the badge stays current without polling.
  const [billing, setBilling] = useState<BillingSnapshot | null>(null);
  const refreshBilling = useCallback(async () => {
    const jwt = localStorage.getItem('arclogi_token');
    if (!jwt) {
      setBilling(null);
      return;
    }
    try {
      const { data } = await axios.get<BillingSnapshot>(`${API_BASE_URL}/tokens/billing`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      setBilling(data);
    } catch {
      setBilling(null);
    }
  }, []);
  useEffect(() => { refreshBilling(); }, [refreshBilling]);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const fetchHistory = useCallback(async () => {
    const jwt = localStorage.getItem('arclogi_token');
    if (!jwt) return;
    try {
      const { data } = await axios.get<{ history: HistoryItem[] }>(`${API_BASE_URL}/auth/history`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      setHistory(data.history || []);
    } catch { /* silent */ }
  }, []);
  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Auto-refresh history every 30 s and whenever the tab regains focus
  useEffect(() => {
    const interval = setInterval(fetchHistory, 30_000);
    const onFocus = () => fetchHistory();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(interval); window.removeEventListener('focus', onFocus); };
  }, [fetchHistory]);

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<DashboardResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isCopied, setIsCopied] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  // Microphone & Audio References
  const [isRecording, setIsRecording] = useState(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);

  const [ttsText, setTtsText] = useState(() => ttsSamples[Math.floor(Math.random() * ttsSamples.length)]);
  const [selectedVoice, setSelectedVoice] = useState("Sita");
  const activeVoice = TTS_VOICES.find(v => v.id === selectedVoice);

  // ─── TTS engine: Nepali VITS (default) vs VoxCPM2 multilingual + cloning ───
  const [ttsEngine, setTtsEngine] = useState<'vits' | 'voxcpm'>('vits');
  const [voxMode, setVoxMode] = useState<'standard' | 'design' | 'clone' | 'ultimate'>('standard');
  const [voxLanguage, setVoxLanguage] = useState('English');
  const [voxDesign, setVoxDesign] = useState('');
  const [voxStyle, setVoxStyle] = useState('');
  const [voxRefB64, setVoxRefB64] = useState<string | null>(null);
  const [voxRefName, setVoxRefName] = useState<string | null>(null);
  const [voxRefText, setVoxRefText] = useState('');
  const [voxCfg, setVoxCfg] = useState(2.0);
  const [voxSteps, setVoxSteps] = useState(10);
  // Sidecar status + supported languages, fetched from /tts/engines.
  const [voxStatus, setVoxStatus] = useState<{ ready: boolean; device?: string; model?: string; error?: string | null } | null>(null);
  // Voice design + style guidance are VoxCPM2-only.
  const voxIs2B = (voxStatus?.model || '').toLowerCase().includes('voxcpm2');
  const [voxLanguages, setVoxLanguages] = useState<string[]>([]);
  // Mic-recording state for the cloning reference (own refs so it never clashes
  // with the ASR recorder above).
  const [voxRecording, setVoxRecording] = useState(false);
  const voxStreamRef = useRef<MediaStream | null>(null);
  const voxCtxRef = useRef<AudioContext | null>(null);
  const voxProcRef = useRef<ScriptProcessorNode | null>(null);
  const voxChunksRef = useRef<Float32Array[]>([]);

  const blobToVoxRef = (blob: Blob, name: string) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setVoxRefB64(result.includes(',') ? result.split(',')[1] : result);
      setVoxRefName(name);
    };
    reader.readAsDataURL(blob);
  };

  const startVoxRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no mic");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voxStreamRef.current = stream;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC({ sampleRate: 16000 });
      voxCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      voxProcRef.current = proc;
      voxChunksRef.current = [];
      proc.onaudioprocess = (e) => { voxChunksRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
      source.connect(proc); proc.connect(ctx.destination);
      setVoxRecording(true); setError(null);
    } catch {
      setError("Microphone access denied or not available.");
    }
  };

  const stopVoxRecording = () => {
    if (voxProcRef.current) {
      const blob = encodeWAV(voxChunksRef.current, 16000);
      blobToVoxRef(blob, "recorded_reference.wav");
    }
    voxProcRef.current?.disconnect();
    voxCtxRef.current?.close().catch(() => {});
    voxStreamRef.current?.getTracks().forEach(t => t.stop());
    voxProcRef.current = null; voxCtxRef.current = null; voxStreamRef.current = null;
    setVoxRecording(false);
  };

  const loadVoxReference = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      // Strip the "data:audio/wav;base64," prefix → raw base64.
      setVoxRefB64(result.includes(',') ? result.split(',')[1] : result);
      setVoxRefName(file.name);
    };
    reader.readAsDataURL(file);
  };

  // Poll the VoxCPM sidecar status when the multilingual engine is in view, so
  // the UI can show "warming up" while the 2B model loads. Nepali stays usable.
  useEffect(() => {
    if (ttsEngine !== 'voxcpm') return;
    let alive = true;
    const fetchEngines = async () => {
      try {
        const { data } = await axios.get(`${API_BASE_URL}/tts/engines`);
        const vox = (data.engines || []).find((e: { id: string }) => e.id === 'voxcpm');
        if (!alive || !vox) return;
        setVoxStatus({ ready: !!vox.ready, ...(vox.status || {}) });
        if (Array.isArray(vox.languages) && vox.languages.length) setVoxLanguages(vox.languages);
      } catch { /* sidecar may be down — handled by the banner */ }
    };
    fetchEngines();
    const id = setInterval(fetchEngines, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [ttsEngine]);

  // Swap the script box to a sample in the matching language when the engine or
  // the VoxCPM language changes. Nepali engine restores a Nepali sample.
  useEffect(() => {
    if (ttsEngine === 'voxcpm') {
      setTtsText(prev => pickVoxSample(voxLanguage, prev));
    } else {
      setTtsText(ttsSamples[Math.floor(Math.random() * ttsSamples.length)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsEngine, voxLanguage]);

  // Engine-aware labels for the shared script/output panels below.
  const voxModeLabel = ({ standard: 'Standard', design: 'Voice Design', clone: 'Voice Clone', ultimate: 'Ultimate Clone' } as const)[voxMode];
  const ttsDisplayName = ttsEngine === 'voxcpm' ? 'VoxCPM2' : (activeVoice?.name || '');
  const ttsDisplaySub = ttsEngine === 'voxcpm' ? `${voxLanguage} · ${voxModeLabel}` : (activeVoice?.native || '');
  const ttsDisplayBadge = ttsEngine === 'voxcpm' ? 'Multilingual' : (activeVoice?.badge || '');
  const ttsFileLabel = ttsEngine === 'voxcpm' ? 'voxcpm' : selectedVoice.toLowerCase();

  // Resource caps — admin-controlled, fetched via /admin/settings/public
  const asrMaxFileMb = Number(settings?.asr_max_file_size_mb ?? 10);
    const ttsMaxChars = Number(settings?.tts_max_chars ?? 2000);
  const ttsMaxWords = Number(settings?.tts_max_words ?? 350);
  const ttsWordCount = ttsText.trim() ? ttsText.trim().split(/\s+/).length : 0;
  const ttsOverLimit = ttsText.length > ttsMaxChars || ttsWordCount > ttsMaxWords;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Audio Analyzer for Waveform
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const [frequencyBars, setFrequencyBars] = useState<number[]>(new Array(64).fill(0));

  // Audit H16/H17: a dedicated ref so the recorder's AudioContext never clobbers
  // the playback analyzer's (the two used to share audioContextRef and leak),
  // plus trackers to revoke the last TTS blob URL and to cancel the status-poll
  // loop on unmount.
  const recorderCtxRef = useRef<AudioContext | null>(null);
  const ttsObjectUrlRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollActiveRef = useRef(false);

  // Memoize the selected-file preview URL so the JSX doesn't mint (and leak) a
  // fresh blob URL on every render; revoke it when the file changes / unmounts.
  const filePreviewUrl = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => { if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl); };
  }, [filePreviewUrl]);

  const initAudioAnalyzer = () => {
    if (!audioRef.current || analyserRef.current) return;

    try {
      const AudioContextClass = window.AudioContext || (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256; // Increased from 128 for better resolution

      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(new ArrayBuffer(bufferLength));

      analyserRef.current = analyser;
      dataArrayRef.current = dataArray;
      sourceRef.current = source;
      audioContextRef.current = ctx;
    } catch (err) {
      console.error("Failed to initialize audio analyzer:", err);
    }
  };

  const playAudio = async () => {
    if (!audioRef.current) return;

    if (!analyserRef.current) initAudioAnalyzer();

    if (audioContextRef.current?.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    try {
      await audioRef.current.play();
      setIsPlaying(true);
    } catch (err) {
      console.error("Playback failed:", err);
    }
  };

  const updateWaveform = React.useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current || !isPlaying) return;

    analyserRef.current.getByteFrequencyData(dataArrayRef.current);

    // Create a symmetric/mirrored waveform for a more premium centered look
    const samples = [];
    const binCount = dataArrayRef.current.length;

    // Focus on the core speech frequencies (approx 100Hz - 4kHz)
    // Most energy is in the first 25-30% of the bins for a 256 fftSize
    const activeBins = Math.floor(binCount * 0.4);
    const step = activeBins / 32;

    for (let i = 0; i < 32; i++) {
        const startBin = Math.floor(i * step);
        const endBin = Math.floor((i + 1) * step);
        let sum = 0;
        for (let j = startBin; j < endBin; j++) sum += dataArrayRef.current[j];
        const avg = sum / (endBin - startBin || 1);

        // Intensity scaling for more organic-looking motion
        const intensity = (avg / 255) * 100;
        samples.push(Math.max(8, intensity * 1.5));
    }

    // Mirror the 32 samples to create 64 bars (left mirrors right)
    const mirroredBars = [...[...samples].reverse(), ...samples];
    setFrequencyBars(mirroredBars);

    animationRef.current = requestAnimationFrame(updateWaveform);
  }, [isPlaying]);

  useEffect(() => {
    if (isPlaying) {
        animationRef.current = requestAnimationFrame(updateWaveform);
    } else {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        setFrequencyBars(new Array(64).fill(6));
    }
    return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, updateWaveform]);
  // Audio queue for batch processing
  const [audioQueue, setAudioQueue] = useState<QueueItem[]>([]);
  const [processingFileName, setProcessingFileName] = useState<string | null>(null);

  useEffect(() => {
    if (location.hash === '#tts') {
      setActiveTab('tts');
    } else if (location.hash === '#asr') {
      setActiveTab('asr');
    }
  }, [location.hash]);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/admin/settings/public`);
        setSettings(response.data);
      } catch (err) {
        console.error("Failed to fetch settings", err);
      }
    };
    fetchSettings();
    // Poll every 60s instead of 5s — settings rarely change and this was causing 400+ requests
    const interval = setInterval(fetchSettings, 60000);
    return () => {
        clearInterval(interval);
        stopRecordingResources();
    };
  }, []);

  const stopRecordingResources = () => {
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    // Only the recorder context here — the playback analyzer context lives on
    // audioContextRef and is closed by the unmount cleanup (audit H16).
    if (recorderCtxRef.current) {
        recorderCtxRef.current.close();
        recorderCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
    }
    chunksRef.current = [];
  };

  // Unmount cleanup (audit H16/H17): cancel the status-poll loop so it can't
  // keep hitting the API after we leave the page, close the playback analyzer
  // AudioContext, and revoke the last TTS object URL.
  useEffect(() => {
    return () => {
      pollActiveRef.current = false;
      if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }
      if (sourceRef.current) { try { sourceRef.current.disconnect(); } catch { /* noop */ } sourceRef.current = null; }
      if (analyserRef.current) { try { analyserRef.current.disconnect(); } catch { /* noop */ } analyserRef.current = null; }
      if (audioContextRef.current) { try { audioContextRef.current.close(); } catch { /* noop */ } audioContextRef.current = null; }
      if (ttsObjectUrlRef.current) { URL.revokeObjectURL(ttsObjectUrlRef.current); ttsObjectUrlRef.current = null; }
    };
  }, []);



  // Auto-process queue when current transcription completes
  useEffect(() => {
    if (!isLoading && result && audioQueue.length > 0 && activeTab === 'asr') {
      const timer = setTimeout(async () => {
        const nextItem = audioQueue[0];
        setAudioQueue(prev => prev.slice(1));
        setFile(nextItem.file);
        setProcessingFileName(nextItem.name);
        setResult(null);
        setError(null);
        setIsLoading(true);
        const formData = new FormData();
        formData.append('file', nextItem.file);
        try {
          const auth = buildAuthHeaders();
          const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
            headers: {
              'Content-Type': 'multipart/form-data',
              ...(auth || {}),
            },
          });
          if (response.data.job_id) { pollTaskStatus(response.data.job_id, 'asr'); refreshBilling(); }
        } catch (err) {
          setError(errorDetail(err, "An error occurred."));
          setIsLoading(false);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, result, audioQueue.length, activeTab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const newFile = e.target.files[0];
      const cap = asrMaxFileMb * 1024 * 1024;
      if (newFile.size > cap) {
        setError(`File ${(newFile.size / (1024 * 1024)).toFixed(1)} MB exceeds the ${asrMaxFileMb} MB limit.`);
        e.target.value = "";
        return;
      }
      if (isLoading) {
        setAudioQueue(prev => [...prev, {
          id: Date.now().toString(),
          file: newFile,
          name: newFile.name,
          addedAt: Date.now()
        }]);
      } else {
        setFile(newFile);
        setProcessingFileName(null);
        setResult(null);
        setError(null);
      }
    }
  };

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("MediaDevices API not supported");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioContextClass({ sampleRate: 16000 });
      // Keep the recorder context on its OWN ref — overwriting audioContextRef
      // here used to strand the playback analyzer's context (audit H16).
      recorderCtxRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      chunksRef.current = [];

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        chunksRef.current.push(new Float32Array(inputData));
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

      setIsRecording(true);
      setError(null);
      setResult(null);
    } catch {
      setError("Microphone access denied or not available.");
    }
  };

  const stopRecording = () => {
    if (processorRef.current) {
      const recordedBlob = encodeWAV(chunksRef.current, 16000);
      const recordedFile = new File([recordedBlob], "recorded_audio.wav", { type: "audio/wav" });
      if (isLoading) {
        setAudioQueue(prev => [...prev, {
          id: Date.now().toString(),
          file: recordedFile,
          name: "recorded_audio.wav",
          addedAt: Date.now()
        }]);
      } else {
        setFile(recordedFile);
        setProcessingFileName(null);
        setResult(null);
        setError(null);
      }
    }
    stopRecordingResources();
    setIsRecording(false);
  };

  const encodeWAV = (samples: Float32Array[], sampleRate: number) => {
    const flatSamples = flattenArray(samples);
    const buffer = new ArrayBuffer(44 + flatSamples.length * 2);
    const view = new DataView(buffer);
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + flatSamples.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, flatSamples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < flatSamples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, flatSamples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return new Blob([view], { type: 'audio/wav' });
  };

  const flattenArray = (channelBuffer: Float32Array[]) => {
    const result = new Float32Array(channelBuffer.reduce((acc, b) => acc + b.length, 0));
    let offset = 0;
    for (const b of channelBuffer) { result.set(b, offset); offset += b.length; }
    return result;
  };

  const handleTranscribe = async (overrideFile?: File) => {
    const targetFile = overrideFile || file;
    if (!targetFile) { setError("Please select or record an audio file first."); return; }
    setIsLoading(true);
    setError(null);
    setProcessingFileName(targetFile.name);
    const formData = new FormData();
    formData.append('file', targetFile);
    try {
      const auth = buildAuthHeaders();
      const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          ...(auth || {}),
        },
      });
      if (response.data.job_id) pollTaskStatus(response.data.job_id, 'asr');
    } catch (err) {
      setError(errorDetail(err, "An error occurred during transcription."));
      setIsLoading(false);
    }
  };

  const pollTaskStatus = async (jobId: string, type: 'asr' | 'tts') => {
    const endpoint = type === 'asr' ? 'asr/status' : 'tts/status';
    let transientFailures = 0;
    const MAX_TRANSIENT = 5;
    const POLL_DEADLINE_MS = 3 * 60 * 1000; // give up after 3 min (audit H17)
    const deadline = Date.now() + POLL_DEADLINE_MS;

    // Supersede any previous poll loop and arm this one.
    if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }
    pollActiveRef.current = true;

    const stop = () => { pollActiveRef.current = false; };
    const schedule = (ms: number) => {
        pollTimerRef.current = setTimeout(() => { if (pollActiveRef.current) poll(); }, ms);
    };

    const poll = async () => {
        // Bail if cancelled (navigation/unmount/new job) or past the deadline.
        if (!pollActiveRef.current) return;
        if (Date.now() > deadline) {
            stop();
            setError("The job is taking longer than expected. Please try again.");
            setIsLoading(false);
            return;
        }
        try {
            const auth = buildAuthHeaders();
            const res = await axios.get(`${API_BASE_URL}/${endpoint}/${jobId}`, {
                ...(type === 'tts' ? { responseType: 'blob' } : {}),
                headers: auth,
            });
            if (!pollActiveRef.current) return; // cancelled while awaiting
            transientFailures = 0; // reset on success
            const contentType = String(res.headers['content-type'] ?? '');
            if (type === 'tts' && contentType === 'audio/wav') {
                stop();
                const audioBlob = res.data;
                // Revoke the previous synthesis URL before minting a new one.
                if (ttsObjectUrlRef.current) URL.revokeObjectURL(ttsObjectUrlRef.current);
                const audioUrl = URL.createObjectURL(audioBlob);
                ttsObjectUrlRef.current = audioUrl;
                const latency = res.headers['x-latency-ms'];
                setResult({ transcription: `Neural synthesis complete. Profile: ${selectedVoice}`, latency_ms: parseInt(latency || "0"), audioBlob });
                if (audioRef.current) {
                  audioRef.current.src = audioUrl;
                  playAudio();
                }
                setIsLoading(false);
                fetchHistory();
                return;
            }
            if (type === 'asr' && res.data.status === 'SUCCESS') {
                stop();
                const r = res.data.result;
                // The worker now flags engine failures explicitly (audit H3) —
                // surface them instead of rendering the error as a transcript.
                if (r && r.error) { setError("Transcription failed. Your credit was not charged. Please try again."); }
                else { setResult(r); }
                setIsLoading(false); fetchHistory(); return;
            }
            let data = res.data;
            if (type === 'tts' && contentType?.includes('application/json')) {
                const text = await res.data.text(); data = JSON.parse(text);
            }
            if (data.status === 'FAILURE') { stop(); setError(`Engine reported a failure: ${data.error || 'Unknown error'}`); setIsLoading(false); }
            else if (data.status === 'SUCCESS' && type === 'asr') { stop(); setResult(data.result); setIsLoading(false); fetchHistory(); }
            else { schedule(1500); }
        } catch (err) {
            if (!pollActiveRef.current) return;
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;
                // Hard stop only on ownership denial
                if (status === 403) {
                    stop();
                    setError(errorDetail(err, "Access denied."));
                    setIsLoading(false);
                    return;
                }
                // Retry on transient network / server errors
                transientFailures++;
                if (transientFailures < MAX_TRANSIENT) {
                    schedule(2000 * transientFailures);
                    return;
                }
            }
            stop();
            console.error("Polling failed after retries", err);
            setError("Engine unreachable. Please try again.");
            setIsLoading(false);
        }
    };
    poll();
  };

  const handleSynthesize = async () => {
    if (!ttsText) return;
    // Guard VoxCPM modes that need extra inputs before spending a credit.
    if (ttsEngine === 'voxcpm') {
      if ((voxMode === 'clone' || voxMode === 'ultimate') && !voxRefB64) {
        setError('Upload or record a reference audio clip to clone a voice.'); return;
      }
      if (voxMode === 'ultimate' && !voxRefText.trim()) {
        setError('Ultimate Clone needs the transcript of your reference clip.'); return;
      }
      if (voxMode === 'design' && !voxDesign.trim()) {
        setError('Describe the voice you want to design.'); return;
      }
    }
    setIsLoading(true); setError(null);
    if (audioRef.current) { audioRef.current.pause(); setIsPlaying(false); }
    try {
      const auth = buildAuthHeaders();
      const payload = ttsEngine === 'voxcpm'
        ? {
            text: ttsText,
            engine: 'voxcpm',
            mode: voxMode,
            language: voxLanguage,
            voice_design: voxMode === 'design' ? voxDesign : undefined,
            style: voxMode === 'clone' ? (voxStyle || undefined) : undefined,
            reference_audio_b64: (voxMode === 'clone' || voxMode === 'ultimate') ? voxRefB64 : undefined,
            reference_text: voxMode === 'ultimate' ? (voxRefText || undefined) : undefined,
            cfg_value: voxCfg,
            inference_timesteps: voxSteps,
          }
        : { text: ttsText, voice: selectedVoice, tempo: 1.0, pitch: 0.0, engine: 'vits' };
      const response = await axios.post(`${API_BASE_URL}/tts/synthesize`, payload, {
        headers: auth,
      });
      if (response.data.job_id) { pollTaskStatus(response.data.job_id, 'tts'); refreshBilling(); }
    } catch (err) {
      setError(errorDetail(err, "An error occurred during synthesis."));
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (result?.transcription) { navigator.clipboard.writeText(result.transcription); setIsCopied(true); setTimeout(() => setIsCopied(false), 2000); }
  };

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        playAudio();
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) { audioRef.current.currentTime = time; setCurrentTime(time); }
  };

  const downloadAudio = () => {
    if (result?.audioBlob) {
      const url = window.URL.createObjectURL(result.audioBlob);
      const link = document.createElement('a'); link.href = url;
      link.setAttribute('download', `gunj_tts_${ttsFileLabel}.wav`);
      document.body.appendChild(link); link.click(); link.remove();
      // Revoke once the download has had time to start (audit H16).
      setTimeout(() => window.URL.revokeObjectURL(url), 10000);
    }
  };

  
  const currentHistory = history.filter((h) => h.service === activeTab);

  // The rail's bottom sign-in CTA shows only for signed-out visitors.
  const railToken = localStorage.getItem('arclogi_token');

  return (
    <PageTransition>
      <div className="relative bg-white h-[calc(100vh-3.5rem)] overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <audio
            ref={audioRef}
            crossOrigin="anonymous"
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onEnded={() => setIsPlaying(false)}
        />

        <div className="relative z-10 flex flex-col h-full lg:flex-row">
          <LeftRail
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            setResult={setResult}
            setError={setError}
            billing={billing}
            railToken={railToken}
            currentHistory={currentHistory}
            setTtsText={setTtsText}
            ttsEngine={ttsEngine}
            voxLanguage={voxLanguage}
            ttsText={ttsText}
          />
          <MainCanvas
            activeTab={activeTab}
            settings={settings}
            billing={billing}
            isLoading={isLoading}
            error={error}
            result={result}
            file={file}
            handleFileChange={handleFileChange}
            isRecording={isRecording}
            startRecording={startRecording}
            stopRecording={stopRecording}
            processingFileName={processingFileName}
            audioQueue={audioQueue}
            setAudioQueue={setAudioQueue}
            handleTranscribe={handleTranscribe}
            isCopied={isCopied}
            copyToClipboard={copyToClipboard}
            ttsText={ttsText}
            setTtsText={setTtsText}
            ttsEngine={ttsEngine}
            voxLanguage={voxLanguage}
            ttsOverLimit={ttsOverLimit}
            ttsMaxChars={ttsMaxChars}
            ttsMaxWords={ttsMaxWords}
            ttsWordCount={ttsWordCount}
            handleSynthesize={handleSynthesize}
            ttsDisplayName={ttsDisplayName}
            ttsDisplaySub={ttsDisplaySub}
            ttsDisplayBadge={ttsDisplayBadge}
            ttsFileLabel={ttsFileLabel}
            frequencyBars={frequencyBars}
            isPlaying={isPlaying}
            togglePlayPause={togglePlayPause}
            currentTime={currentTime}
            duration={duration}
            handleSeek={handleSeek}
            downloadAudio={downloadAudio}
            filePreviewUrl={filePreviewUrl}
          />
          <RightConfig
            activeTab={activeTab}
            settings={settings}
            ttsEngine={ttsEngine}
            setTtsEngine={setTtsEngine}
            selectedVoice={selectedVoice}
            setSelectedVoice={setSelectedVoice}
            voxLanguage={voxLanguage}
            setVoxLanguage={setVoxLanguage}
            voxMode={voxMode}
            setVoxMode={setVoxMode}
            voxDesign={voxDesign}
            setVoxDesign={setVoxDesign}
            voxStyle={voxStyle}
            setVoxStyle={setVoxStyle}
            voxRefText={voxRefText}
            setVoxRefText={setVoxRefText}
            voxCfg={voxCfg}
            setVoxCfg={setVoxCfg}
            voxSteps={voxSteps}
            setVoxSteps={setVoxSteps}
            voxRecording={voxRecording}
            startVoxRecording={startVoxRecording}
            stopVoxRecording={stopVoxRecording}
            voxRefName={voxRefName}
            loadVoxReference={loadVoxReference}
            voxIs2B={voxIs2B}
            voxStatus={voxStatus}
            voxLanguages={voxLanguages}
            setResult={setResult}
            setError={setError}
            setVoxRefB64={setVoxRefB64}
            setVoxRefName={setVoxRefName}
          />
        </div>
      </div>
    </PageTransition>
  );
};

export default Dashboard;
