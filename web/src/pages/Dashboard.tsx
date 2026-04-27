
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { Upload, Play, Pause, Loader2, Sparkles, Zap, Cpu, AlertCircle, Download, Waves, Copy, Check, Mic, Square, ShieldAlert, Volume2, ArrowRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { NeuralGrid, FloatingOrbs, NoiseTexture, MagneticButton, PageTransition, ScrollReveal } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import type { SystemSettings } from '../types';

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

const MaintenanceView = ({ type }: { type: 'ASR' | 'TTS' }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="flex flex-col items-center justify-center h-full py-20 px-10 text-center space-y-8"
  >
    <div className="relative">
      <div className="absolute inset-0 bg-orange-500/20 rounded-full" />
      <div className="relative bg-orange-50 p-8 rounded-[3rem] border border-orange-100 shadow-xl">
        <ShieldAlert className="h-16 w-16 text-orange-500" />
      </div>
    </div>
    <div className="space-y-4 max-w-md">
      <h2 className="text-4xl font-semibold text-[#161616] uppercase tracking-normal">System Governance</h2>
      <p className="text-[#525252] font-semibold uppercase tracking-widest text-[10px]">Maintenance Protocol Active</p>
      <div className="h-px w-20 bg-[#e0e0e0] mx-auto" />
      <p className="text-sm font-medium text-[#6f6f6f] leading-relaxed">
        The <span className="text-orange-600 font-semibold">{type} Engine</span> has been temporarily suspended for optimization or scheduled maintenance by the administrator.
      </p>
    </div>
  </motion.div>
);

/* ─── Step Badge ─── */
const StepBadge = ({ number, label, active = false }: { number: number; label: string; active?: boolean }) => (
  <div className="flex flex-col items-center space-y-2">
    <div className={clsx(
      "flex h-9 w-9 items-center justify-center border text-sm font-semibold transition-colors",
      active ? "border-arclogi-primary bg-arclogi-primary text-white" : "border-[#c6c6c6] bg-[#f4f4f4] text-[#6f6f6f]"
    )}>
      {number}
    </div>
    <span className={clsx(
      "text-[10px] font-semibold uppercase tracking-[0.32px]",
      active ? "text-arclogi-primary" : "text-[#6f6f6f]"
    )}>{label}</span>
  </div>
);

/* ─── Step Connector ─── */
const StepConnector = ({ active = false }: { active?: boolean }) => (
  <div className={clsx("mt-[-18px] h-px flex-1", active ? "bg-arclogi-primary" : "bg-[#e0e0e0]")} />
);

/* ─── Voice Card ─── */
const VoiceCard = ({ name, subtitle, badge, selected, modelInfo, onClick }: {
  id: string; name: string; subtitle: string; badge: string; selected: boolean; modelInfo?: string; onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={clsx(
      "relative w-full overflow-hidden border p-6 text-left transition-colors group",
      selected
        ? "border-arclogi-primary bg-[#edf5ff]"
        : "border-[#c6c6c6] bg-white hover:bg-[#f4f4f4]"
    )}
  >
    {/* Badge */}
    <div className="flex items-center justify-between mb-4">
      <span className={clsx(
        "px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.32px]",
        selected ? "bg-arclogi-primary text-white" : "bg-[#e0e0e0] text-[#6f6f6f]"
      )}>
        {badge}
      </span>
      {selected && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex h-5 w-5 items-center justify-center bg-arclogi-primary">
          <Check className="h-3 w-3 text-white" />
        </motion.div>
      )}
    </div>

    {/* Avatar Circle */}
    <div className={clsx(
      "mb-4 flex h-12 w-12 items-center justify-center border transition-colors",
      selected ? "border-arclogi-primary bg-white" : "border-[#e0e0e0] bg-[#f4f4f4]"
    )}>
      <Volume2 className={clsx("h-6 w-6", selected ? "text-arclogi-primary" : "text-[#6f6f6f]")} />
    </div>

    <h3 className={clsx("text-lg font-semibold mb-1", selected ? "text-arclogi-primary" : "text-[#161616]")}>{name}</h3>
    <p className={clsx("text-xs font-medium mb-3", selected ? "text-arclogi-primary/60" : "text-[#6f6f6f]")}>{subtitle}</p>
    {modelInfo && (
      <div className={clsx("mt-1 inline-block px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.32px]", selected ? "bg-white text-arclogi-primary" : "bg-[#f4f4f4] text-[#6f6f6f]")}>
        {modelInfo}
      </div>
    )}
  </button>
);


const Dashboard = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'asr' | 'tts'>('asr');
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

  const [ttsText, setTtsText] = useState("नेपाल दक्षिण एशियामा अवस्थित एक सुन्दर, विविधतापूर्ण र सांस्कृतिक रूपमा समृद्ध देश हो। हिमाल, पहाड र तराई गरी तीन भौगोलिक क्षेत्रले बनेको हाम्रो देश प्राकृतिक स्रोत र सम्पदाले भरिपूर्ण छ।");
  const [selectedVoice, setSelectedVoice] = useState("Kriti-Neural-v1");

  // Resource caps — admin-controlled, fetched via /admin/settings/public
  const asrMaxFileMb = Number(settings?.asr_max_file_size_mb ?? 10);
  const asrMaxDurationSec = Number(settings?.asr_max_duration_seconds ?? 180);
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

  // Determine current step for ASR
  const asrStep = result ? 3 : file ? 2 : 1;
  // Determine current step for TTS
  const ttsStep = result ? 3 : ttsText ? 2 : 1;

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
    if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
    }
    chunksRef.current = [];
  };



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
          const token = localStorage.getItem('arclogi_token');
          const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
            headers: {
              'Content-Type': 'multipart/form-data',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
          });
          if (response.data.job_id) pollTaskStatus(response.data.job_id, 'asr');
        } catch (err) {
          if (axios.isAxiosError(err)) setError(err.response?.data?.detail || "An error occurred.");
          else setError("An unexpected error occurred.");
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
      audioContextRef.current = audioContext;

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
      const token = localStorage.getItem('arclogi_token');
      const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
        headers: token ? {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        } : {
          'Content-Type': 'multipart/form-data'
        },
      });
      if (response.data.job_id) pollTaskStatus(response.data.job_id, 'asr');
    } catch (err) {
      if (axios.isAxiosError(err)) setError(err.response?.data?.detail || "An error occurred during transcription.");
      else setError("An unexpected error occurred.");
      setIsLoading(false);
    }
  };

  const pollTaskStatus = async (jobId: string, type: 'asr' | 'tts') => {
    const endpoint = type === 'asr' ? 'asr/status' : 'tts/status';
    const poll = async () => {
        try {
            const token = localStorage.getItem('arclogi_token');
            const res = await axios.get(`${API_BASE_URL}/${endpoint}/${jobId}`, {
                ...(type === 'tts' ? { responseType: 'blob' } : {}),
                headers: token ? { 'Authorization': `Bearer ${token}` } : undefined
            });
            const contentType = res.headers['content-type'];
            if (type === 'tts' && contentType === 'audio/wav') {
                const audioBlob = res.data;
                const audioUrl = URL.createObjectURL(audioBlob);
                const latency = res.headers['x-latency-ms'];
                setResult({ transcription: `Neural synthesis complete. Profile: ${selectedVoice}`, latency_ms: parseInt(latency || "0"), audioBlob });
                if (audioRef.current) {
                  audioRef.current.src = audioUrl;
                  // Use playAudio helper to ensure visualizer starts correctly
                  playAudio();
                }
                setIsLoading(false);
                return;
            }
            if (type === 'asr' && res.data.status === 'SUCCESS') { setResult(res.data.result); setIsLoading(false); return; }
            let data = res.data;
            if (type === 'tts' && contentType?.includes('application/json')) {
                const text = await res.data.text(); data = JSON.parse(text);
            }
            if (data.status === 'FAILURE') { setError(`Background engine reported a failure: ${data.error || 'Unknown error'}`); setIsLoading(false); }
            else if (data.status === 'SUCCESS' && type === 'asr') { setResult(data.result); setIsLoading(false); }
            else { setTimeout(poll, 1500); }
        } catch (err) { console.error("Polling error", err); setError("Connection lost during background processing."); setIsLoading(false); }
    };
    poll();
  };

  const handleSynthesize = async () => {
    if (!ttsText) return;
    setIsLoading(true); setError(null);
    if (audioRef.current) { audioRef.current.pause(); setIsPlaying(false); }
    try {
      const token = localStorage.getItem('arclogi_token');
      const response = await axios.post(`${API_BASE_URL}/tts/synthesize`, { text: ttsText, voice: selectedVoice, tempo: 1.0, pitch: 0.0 }, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : undefined
      });
      if (response.data.job_id) pollTaskStatus(response.data.job_id, 'tts');
    } catch (err) {
      if (axios.isAxiosError(err)) setError(err.response?.data?.detail || "An error occurred during synthesis.");
      else setError("An unexpected error occurred.");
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
      link.setAttribute('download', `gunj_${selectedVoice}.wav`);
      document.body.appendChild(link); link.click(); link.remove();
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden bg-white">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />

        <audio
            ref={audioRef}
            crossOrigin="anonymous"
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onEnded={() => setIsPlaying(false)}
        />

        <div className="carbon-container relative z-10 py-4 md:py-6">

          {/* ─── Header ─── */}
          <ScrollReveal>
            <div className="mb-4 grid gap-4 border-b border-[#e0e0e0] pb-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div>
              <div className="mb-2 inline-flex items-center gap-2 border border-[#c6c6c6] bg-[#f4f4f4] px-3 py-1.5">
                <Sparkles className="h-4 w-4 text-arclogi-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">Gunj Workspace</span>
              </div>
              <h1 className="carbon-heading text-4xl md:text-5xl">
                {activeTab === 'asr' ? 'Speech to Text' : 'Text to Speech'}
              </h1>
              <p className="carbon-body mt-4 max-w-2xl">
                {activeTab === 'asr'
                  ? 'Upload or record Nepali audio and get accurate transcription powered by our neural ASR engine.'
                  : 'Convert Nepali text into natural, human-like speech with our neural TTS engine.'
                }
              </p>
              </div>

              <div className="grid w-full grid-cols-2 border border-[#c6c6c6] bg-[#f4f4f4] sm:w-auto">
                <button
                  onClick={() => { setActiveTab('asr'); setResult(null); setError(null); }}
                  className={clsx(
                    "flex min-h-12 items-center justify-center gap-2 border-r border-[#c6c6c6] px-5 text-sm font-semibold transition-colors",
                    activeTab === 'asr' ? "bg-arclogi-primary text-white" : "bg-[#f4f4f4] text-[#525252] hover:bg-[#e0e0e0] hover:text-[#161616]"
                  )}
                >
                  <Mic className="h-4 w-4" />
                  <span>Speech to Text</span>
                </button>
                <button
                  onClick={() => { setActiveTab('tts'); setResult(null); setError(null); }}
                  className={clsx(
                    "flex min-h-12 items-center justify-center gap-2 px-5 text-sm font-semibold transition-colors",
                    activeTab === 'tts' ? "bg-arclogi-primary text-white" : "bg-[#f4f4f4] text-[#525252] hover:bg-[#e0e0e0] hover:text-[#161616]"
                  )}
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Text to Speech</span>
                </button>
              </div>
            </div>
          </ScrollReveal>

          {/* ─── Content ─── */}
          <AnimatePresence mode="wait">
            {activeTab === 'asr' ? (
              settings && settings.asr_enabled === false ? (
                <MaintenanceView key="asr-m" type="ASR" />
              ) : (
                <motion.div key="asr" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>

                  {/* Step Indicators */}
                  <div className="flex items-center justify-center max-w-md mx-auto mb-5 space-x-0">
                    <StepBadge number={1} label="Upload" active={asrStep >= 1} />
                    <StepConnector active={asrStep >= 2} />
                    <StepBadge number={2} label="Preview" active={asrStep >= 2} />
                    <StepConnector active={asrStep >= 3} />
                    <StepBadge number={3} label="Result" active={asrStep >= 3} />
                  </div>

                  {/* Step 1: Upload / Record */}
                  <div className="carbon-card mb-3 p-4 md:p-5">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="flex h-7 w-7 items-center justify-center bg-arclogi-primary text-xs font-semibold text-white">1</div>
                      <h2 className="text-lg font-semibold text-[#161616]">Upload or Record Audio</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* File Upload */}
                      <div className={clsx("relative", isLoading && "opacity-50 pointer-events-none")}>
                        <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" id="audio-upload" disabled={isLoading} />
                        <label htmlFor="audio-upload" className="relative flex flex-col h-28 items-center justify-center border-2 border-dashed border-[#c6c6c6] rounded-xl p-4 cursor-pointer overflow-hidden transition-all hover:bg-[#f4f4f4] hover:border-arclogi-primary/30 group">

                          <div className="relative z-10 text-center">
                            <div className="bg-arclogi-primary/10 p-3.5 rounded-xl inline-block mb-3 group-hover:bg-arclogi-primary/20 transition-colors">
                              <Upload className="h-6 w-6 text-arclogi-primary" />
                            </div>
                            <h3 className="text-base font-semibold mb-1 text-[#161616]">{file && !isRecording ? file.name : "Choose audio file"}</h3>
                            <p className="text-[#6f6f6f] font-medium text-xs">WAV, MP3, FLAC · max {asrMaxFileMb} MB · {Math.round(asrMaxDurationSec / 60)} min</p>
                          </div>
                        </label>
                      </div>

                      {/* Microphone */}
                      <button
                        onClick={isRecording ? stopRecording : startRecording}
                        disabled={isLoading}
                        className={clsx(
                          "relative flex flex-col h-28 w-full items-center justify-center border-2 border-dashed rounded-xl p-4 transition-all overflow-hidden group",
                          isRecording ? "border-red-400 bg-red-50/30" : "border-[#c6c6c6] hover:bg-[#f4f4f4] hover:border-arclogi-primary/30",
                          isLoading && "opacity-50 pointer-events-none cursor-not-allowed"
                        )}
                      >
                        {isRecording && (
                          <motion.div animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="absolute inset-0 bg-red-400/10" />
                        )}
                        <div className="relative z-10 text-center">
                          <div className={clsx(
                            "p-3.5 rounded-xl inline-block mb-3 transition-all",
                            isRecording ? "bg-red-500 text-white animate-pulse" : "bg-arclogi-primary/10 text-arclogi-primary group-hover:bg-arclogi-primary/20"
                          )}>
                            {isRecording ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-6 w-6" />}
                          </div>
                          <h3 className={clsx("text-base font-semibold mb-1", isRecording ? "text-red-600" : "text-[#161616]")}>
                            {isRecording ? "Listening... Click to stop" : "Record from microphone"}
                          </h3>
                          <p className="text-[#6f6f6f] font-medium text-xs">Real-time 16kHz capture</p>
                        </div>
                      </button>
                    </div>

                    {/* Processing Status & Queue */}
                    {(isLoading || audioQueue.length > 0) && (
                      <div className="mt-6 space-y-3">
                        {/* Currently Processing */}
                        {isLoading && processingFileName && (
                          <div className="flex items-center space-x-3 p-4 bg-arclogi-primary/5 border border-arclogi-primary/10 rounded-2xl">
                            <div className="relative flex-shrink-0">
                              <div className="h-3 w-3 bg-arclogi-primary animate-pulse" />
                              <div className="absolute inset-0 h-3 w-3 bg-arclogi-primary animate-ping opacity-30" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-semibold text-arclogi-primary uppercase tracking-widest">Currently Processing</p>
                              <p className="text-sm font-semibold text-[#161616] truncate">{processingFileName}</p>
                            </div>
                            <Loader2 className="h-4 w-4 text-arclogi-primary animate-spin flex-shrink-0" />
                          </div>
                        )}

                        {/* Queue */}
                        {audioQueue.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest px-1">Queue — {audioQueue.length} pending</p>
                            {audioQueue.map((item, idx) => (
                              <div key={item.id} className="flex items-center space-x-3 p-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl">
                                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center bg-[#e0e0e0] text-[9px] font-semibold text-[#525252]">
                                  {idx + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-[#525252] truncate">{item.name}</p>
                                  <p className="text-[9px] text-[#6f6f6f] font-medium">Waiting in queue</p>
                                </div>
                                <button
                                  onClick={() => setAudioQueue(prev => prev.filter(q => q.id !== item.id))}
                                  className="p-1.5 text-[#8d8d8d] hover:text-red-500 transition-colors flex-shrink-0"
                                  title="Remove from queue"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Error */}
                  {error && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center font-semibold text-sm mb-6">
                      <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  {/* Step 2: Preview & Transcribe */}
                  {file && !isRecording && (
                    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="carbon-card mb-3 p-4 md:p-5">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="flex h-7 w-7 items-center justify-center bg-arclogi-primary text-xs font-semibold text-white">2</div>
                        <h2 className="text-lg font-semibold text-[#161616]">Preview & Transcribe</h2>
                      </div>

                      <div className="bg-[#f4f4f4] rounded-xl p-4 mb-6 border border-[#e0e0e0]">
                        <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest mb-2">Audio Preview</p>
                        <audio src={URL.createObjectURL(file)} controls className="w-full outline-none h-10" />
                      </div>

                      <div className="flex justify-center">
                        <MagneticButton
                          onClick={() => handleTranscribe()}
                          disabled={isLoading}
                          className={clsx(
                            "carbon-button min-w-56 justify-center",
                            isLoading ? "bg-[#c6c6c6] text-[#525252] cursor-wait" : "cursor-pointer"
                          )}
                        >
                          {isLoading ? (
                            <div className="flex items-center whitespace-nowrap"><Loader2 className="h-5 w-5 animate-spin mr-3" /><span>Processing...</span></div>
                          ) : (
                            <div className="flex items-center whitespace-nowrap"><Play className="h-5 w-5 mr-3 fill-current" /><span>Transcribe Audio</span></div>
                          )}
                        </MagneticButton>
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Result */}
                  {result && (
                    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="carbon-card p-6 md:p-8">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center space-x-3">
                          <div className="flex h-8 w-8 items-center justify-center bg-[#24a148] text-xs font-semibold text-white">
                            <Check className="h-4 w-4" />
                          </div>
                          <h2 className="text-lg font-semibold text-[#161616]">Transcription Result</h2>
                        </div>
                        <div className="flex items-center space-x-3">
                          <button
                            onClick={copyToClipboard}
                            className="flex items-center space-x-1.5 text-xs font-semibold text-arclogi-primary hover:opacity-70 transition-opacity px-3 py-1.5 rounded-full bg-arclogi-primary/5"
                          >
                            {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{isCopied ? "Copied!" : "Copy"}</span>
                          </button>
                          <span className="text-[10px] font-semibold text-arclogi-primary bg-arclogi-primary/5 px-3 py-1.5 rounded-full">{result.latency_ms}ms</span>
                        </div>
                      </div>
                      <div className="bg-[#f4f4f4] rounded-xl p-6 border border-[#e0e0e0]">
                        <p className="text-xl font-semibold text-[#161616] leading-relaxed text-left">{result.transcription}</p>
                      </div>
                      {result.confidence && (
                        <div className="mt-4 flex items-center space-x-3">
                          <span className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest">Confidence</span>
                          <div className="flex-1 h-2 bg-[#e0e0e0] rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${result.confidence * 100}%` }} className="h-full bg-arclogi-primary rounded-full" />
                          </div>
                          <span className="text-xs font-semibold text-arclogi-primary">{(result.confidence * 100).toFixed(1)}%</span>
                        </div>
                      )}
                    </motion.div>
                  )}
                </motion.div>
              )
            ) : (
              settings && settings.tts_enabled === false ? (
                <MaintenanceView key="tts-m" type="TTS" />
              ) : (
                <motion.div key="tts" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>

                  {/* Step Indicators */}
                  <div className="flex items-center justify-center max-w-md mx-auto mb-5 space-x-0">
                    <StepBadge number={1} label="Select Voice" active={ttsStep >= 1} />
                    <StepConnector active={ttsStep >= 2} />
                    <StepBadge number={2} label="Enter Text" active={ttsStep >= 2} />
                    <StepConnector active={ttsStep >= 3} />
                    <StepBadge number={3} label="Result" active={ttsStep >= 3} />
                  </div>

                  {/* Step 1: Voice Selection */}
                  <div className="carbon-card mb-3 p-4 md:p-5">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="flex h-7 w-7 items-center justify-center bg-arclogi-primary text-xs font-semibold text-white">1</div>
                      <h2 className="text-lg font-semibold text-[#161616]">Select Voice Profile</h2>
                      <span className="text-[10px] font-semibold text-arclogi-primary bg-arclogi-primary/5 px-3 py-1 rounded-full uppercase tracking-widest">Premium AI</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <VoiceCard
                        id="Kriti-Neural-v1"
                        name="Hemkala"
                        subtitle="Soft, natural female Nepali voice"
                        badge="Neural Female"
                        modelInfo="VITS Neural TTS • 150M Params"
                        selected={selectedVoice === "Kriti-Neural-v1"}
                        onClick={() => setSelectedVoice("Kriti-Neural-v1")}
                      />
                      <VoiceCard
                        id="Deep-Voice-v2"
                        name="Sagar"
                        subtitle="Deep, resonant male Nepali voice"
                        badge="Neural Male"
                        modelInfo="VITS Neural TTS • 150M Params"
                        selected={selectedVoice === "Deep-Voice-v2"}
                        onClick={() => setSelectedVoice("Deep-Voice-v2")}
                      />
                    </div>
                  </div>

                  {/* Step 2: Text Input */}
                  <div className="carbon-card mb-3 p-4 md:p-5">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="flex h-7 w-7 items-center justify-center bg-arclogi-primary text-xs font-semibold text-white">2</div>
                      <h2 className="text-lg font-semibold text-[#161616]">Enter Nepali Text</h2>
                    </div>

                    <textarea
                      value={ttsText}
                      onChange={(e) => setTtsText(e.target.value)}
                      className="w-full h-36 bg-[#f4f4f4] border border-[#c6c6c6] rounded-xl p-5 text-base font-medium text-[#161616] focus:outline-none focus:border-arclogi-primary/40 focus:ring-2 focus:ring-arclogi-primary/10 transition-all resize-none"
                      placeholder="Type or paste Nepali text here..."
                    />

                    <div className="flex items-center justify-between mt-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-widest">
                          <span className={ttsText.length > ttsMaxChars ? "text-red-500" : "text-[#6f6f6f]"}>
                            {ttsText.length}/{ttsMaxChars} chars
                          </span>
                          <span className="text-[#c6c6c6]">·</span>
                          <span className={ttsWordCount > ttsMaxWords ? "text-red-500" : "text-[#6f6f6f]"}>
                            {ttsWordCount}/{ttsMaxWords} words
                          </span>
                        </div>
                        {ttsOverLimit && (
                          <p className="text-[10px] font-semibold text-red-500">Over limit — trim before synthesizing.</p>
                        )}
                      </div>
                      <MagneticButton
                        onClick={handleSynthesize}
                        disabled={!ttsText || isLoading || ttsOverLimit}
                        className={clsx(
                          "carbon-button min-w-56 justify-center",
                          (!ttsText || isLoading || ttsOverLimit) ? "bg-[#c6c6c6] text-[#525252] cursor-wait" : "cursor-pointer"
                        )}
                      >
                        {isLoading ? (
                          <div className="flex items-center whitespace-nowrap"><Loader2 className="h-4 w-4 animate-spin mr-2" /><span>Synthesizing...</span></div>
                        ) : (
                          <div className="flex items-center whitespace-nowrap"><Sparkles className="h-4 w-4 mr-2" /><span>Convert to Speech</span><ArrowRight className="h-4 w-4 ml-2" /></div>
                        )}
                      </MagneticButton>
                    </div>
                  </div>

                  {/* Error display */}
                  {error && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center font-semibold text-sm mt-6 mb-6">
                      <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  {/* Step 3: Audio Result */}
                  {result && result.audioBlob && (
                    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="carbon-card mt-3 overflow-hidden">
                      <div className="p-4 md:p-5">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <div className="flex h-8 w-8 items-center justify-center bg-[#24a148] text-xs font-semibold text-white">
                              <Check className="h-4 w-4" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#161616]">Generated Audio</h2>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className="text-[10px] font-semibold text-arclogi-primary bg-arclogi-primary/5 px-3 py-1.5 rounded-full">{result.latency_ms}ms</span>
                          </div>
                        </div>

                        {/* Audio Player */}
                        <div className="bg-[#161616] rounded-2xl p-6 text-white">
                          <div className="flex items-center space-x-2 mb-4">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6f6f6f]">Neural Stream Ready</span>
                          </div>

                          {/* Dedicated Waveform Visualization Area (Fixed Overlap) */}
                          <div className="h-24 mb-6 flex items-center justify-between px-1 opacity-90 pointer-events-none gap-[2px] bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                            {frequencyBars.map((height, i) => (
                              <motion.div
                                key={i}
                                className="flex-1 bg-arclogi-primary rounded-full"
                                animate={{
                                  height: `${Math.min(100, Math.max(8, height))}%`,
                                  opacity: 0.3 + (height / 100) * 0.7
                                }}
                                transition={{ type: "spring", stiffness: 350, damping: 25 }}
                                style={{
                                    originY: 0.5,
                                    boxShadow: height > 35 ? `0 0 20px rgba(8, 145, 178, ${height/250})` : 'none'
                                }}
                              />
                            ))}
                          </div>

                          <div className="flex items-center space-x-5">
                            <button onClick={togglePlayPause} className="p-4 bg-white text-[#161616] rounded-full hover:scale-110 active:scale-95 transition-all shadow-xl flex-shrink-0">
                              {isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="h-6 w-6 fill-current" />}
                            </button>

                            <div className="flex-grow space-y-2">
                              <div className="flex justify-between text-[11px] font-semibold text-[#6f6f6f] tabular-nums">
                                <span className={isPlaying ? "text-arclogi-primary" : ""}>{formatTime(currentTime)}</span>
                                <span>{formatTime(duration)}</span>
                              </div>
                              <input type="range" min="0" max={duration || 0} step="0.01" value={currentTime} onChange={handleSeek}
                                className="w-full h-2 bg-white/10 rounded-full appearance-none cursor-pointer accent-arclogi-primary"
                              />
                            </div>

                            <button onClick={downloadAudio} className="p-3 bg-white/5 border border-white/10 rounded-full text-white hover:bg-white/20 transition-all flex-shrink-0" title="Download WAV">
                              <Download className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              )
            )}
          </AnimatePresence>

          {/* ─── Info Bar ─── */}
          <ScrollReveal delay={0.3}>
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { icon: <Cpu className="h-5 w-5 text-arclogi-primary" />, title: activeTab === 'asr' ? 'Wav2Vec2 XLSR' : 'VITS Neural', desc: 'Model Architecture' },
                { icon: <Zap className="h-5 w-5 text-arclogi-primary" />, title: 'Low Latency', desc: 'Real-time Processing' },
                { icon: <Waves className="h-5 w-5 text-arclogi-primary" />, title: '16kHz Audio', desc: 'Studio Quality Input' },
              ].map((info, i) => (
                <div key={i} className="flex items-center space-x-4 border border-[#c6c6c6] bg-white p-5">
                  <div className="p-2.5 bg-arclogi-primary/5 rounded-xl">{info.icon}</div>
                  <div>
                    <p className="text-sm font-semibold text-[#161616]">{info.title}</p>
                    <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest">{info.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </PageTransition>
  );
};

export default Dashboard;
