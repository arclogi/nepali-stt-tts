
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Upload, Play, Pause, Loader2, Sparkles, Zap, Cpu, AlertCircle, Download, Waves, Copy, Check, Mic, Square, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { NeuralGrid, FloatingOrbs, NoiseTexture, MagneticButton, PageTransition, NeuralNodeField, AudioParticles, BreathingRipples, NepaliIdentity } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import type { SystemSettings } from '../types';

interface DashboardResult {
  transcription: string;
  latency_ms: number;
  audioBlob?: Blob;
  confidence?: number;
}

const MaintenanceView = ({ type }: { type: 'ASR' | 'TTS' }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="flex flex-col items-center justify-center h-full py-20 px-10 text-center space-y-8"
  >
    <div className="relative">
      <div className="absolute inset-0 bg-orange-500/20 blur-3xl rounded-full" />
      <div className="relative bg-orange-50 p-8 rounded-[3rem] border border-orange-100 shadow-xl">
        <ShieldAlert className="h-16 w-16 text-orange-500" />
      </div>
    </div>
    <div className="space-y-4 max-w-md">
      <h2 className="text-4xl font-black text-gray-900 uppercase italic tracking-tighter">System Governance</h2>
      <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Maintenance Protocol Active</p>
      <div className="h-px w-20 bg-slate-100 mx-auto" />
      <p className="text-sm font-medium text-slate-400 leading-relaxed">
        The <span className="text-orange-600 font-bold">{type} Engine</span> has been temporarily suspended for optimization or scheduled maintenance by the administrator.
      </p>
    </div>
    <div className="flex items-center space-x-3 text-[10px] font-bold text-slate-300 uppercase tracking-widest bg-slate-50 px-6 py-2 rounded-full border border-slate-100">
      <div className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
      <span>Monitoring Status: Offline</span>
    </div>
  </motion.div>
);

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState<'asr' | 'tts'>('asr');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<DashboardResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  
  // Microphone & Audio References
  const [isRecording, setIsRecording] = useState(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);

  // Speaking States for Visual Feedback
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isSystemSpeaking, setIsSystemSpeaking] = useState(false);

  const [ttsText, setTtsText] = useState("नेपाल दक्षिण एशियामा अवस्थित एक सुन्दर, विविधतापूर्ण र सांस्कृतिक रूपमा समृद्ध देश हो। हिमाल, पहा पहाड़ र तराई गरी तीन भौगोलिक क्षेत्रले बनेको हाम्रो देश प्राकृतिक स्रोत र सम्पदाले भरिपूर्ण छ। विश्वकै अग्लो शिखर सगरमाथा नेपालमै अवस्थित छ, जसले नेपाललाई विश्व पर्यटन नक्सामा विशेष स्थान दिलाएको छ। तर प्राकृतिक सौन्दर्य मात्र पर्याप्त हुँदैन; देशको दिगो विकासका लागि सुशासन, शिक्षा, प्रविधि र आर्थिक सुदृढीकरण अत्यन्त आवश्यक हुन्छ।");
  const [selectedVoice, setSelectedVoice] = useState("Kriti-Neural-v1");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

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
    const interval = setInterval(fetchSettings, 5000);
    return () => {
        clearInterval(interval);
        // Cleanup audio resources on unmount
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

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (file || isRecording) {
        const generate = () => Array.from({ length: 40 }, () => Math.random() * 100);
        setWaveform(generate());
        if (isRecording) {
            interval = setInterval(() => setWaveform(generate()), 100);
        }
    } else {
        setWaveform([]);
    }
    return () => {
        if (interval) clearInterval(interval);
    };
  }, [file, isRecording]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
      setError(null);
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
      setIsUserSpeaking(true);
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
      
      setFile(recordedFile);
    }
    
    stopRecordingResources();
    setIsUserSpeaking(false);
    setIsRecording(false);
  };

  const encodeWAV = (samples: Float32Array[], sampleRate: number) => {
    const flatSamples = flattenArray(samples);
    const buffer = new ArrayBuffer(44 + flatSamples.length * 2);
    const view = new DataView(buffer);

    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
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
    for (const b of channelBuffer) {
      result.set(b, offset);
      offset += b.length;
    }
    return result;
  };

  const handleTranscribe = async (overrideFile?: File) => {
    const targetFile = overrideFile || file;
    if (!targetFile) {
        setError("Please select or record an audio file first.");
        return;
    }
    setIsLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append('file', targetFile);
    try {
      const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      if (response.data.job_id) {
          pollTaskStatus(response.data.job_id, 'asr');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "An error occurred during transcription.");
      } else {
        setError("An unexpected error occurred.");
      }
      setIsLoading(false);
    }
  };

  const pollTaskStatus = async (jobId: string, type: 'asr' | 'tts') => {
    const endpoint = type === 'asr' ? 'asr/status' : 'tts/status';
    
    const poll = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/${endpoint}/${jobId}`, 
                type === 'tts' ? { responseType: 'blob' } : {}
            );
            
            const contentType = res.headers['content-type'];
            
            // Success Condition
            if (type === 'tts' && contentType === 'audio/wav') {
                const audioBlob = res.data;
                const audioUrl = URL.createObjectURL(audioBlob);
                const latency = res.headers['x-latency-ms'];
                
                setResult({ 
                    transcription: `Neural synthesis complete. Profile: ${selectedVoice}`, 
                    latency_ms: parseInt(latency || "0"),
                    audioBlob: audioBlob
                });

                if (audioRef.current) {
                    audioRef.current.src = audioUrl;
                    audioRef.current.play();
                    setIsPlaying(true);
                    setIsSystemSpeaking(true);
                }
                setIsLoading(false);
                return;
            }

            if (type === 'asr' && res.data.status === 'SUCCESS') {
                setResult(res.data.result);
                setIsLoading(false);
                return;
            }

            // Handle Metadata/Error Responses (JSON)
            let data = res.data;
            if (type === 'tts' && contentType?.includes('application/json')) {
                // If it's a blob but content is JSON, we need to parse it
                const text = await res.data.text();
                data = JSON.parse(text);
            }

            if (data.status === 'FAILURE') {
                setError(`Background engine reported a failure: ${data.error || 'Unknown error'}`);
                setIsLoading(false);
            } else if (data.status === 'SUCCESS' && type === 'asr') {
                 // Redundant safety for ASR
                 setResult(data.result);
                 setIsLoading(false);
            } else {
                // Still processing (PENDING/STARTED)
                setTimeout(poll, 1500);
            }
        } catch (err) {
            console.error("Polling error", err);
            setError("Connection lost during background processing.");
            setIsLoading(false);
        }
    };
    poll();
  };

  const handleSynthesize = async () => {
    if (!ttsText) return;
    setIsLoading(true);
    setError(null);
    if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
    }
    try {
      // Ensure we are sending JSON body as expected by the backend contract
      const response = await axios.post(`${API_BASE_URL}/tts/synthesize`, {
        text: ttsText,
        voice: selectedVoice,
        tempo: 1.0,
        pitch: 0.0
      });
      
      if (response.data.job_id) {
          pollTaskStatus(response.data.job_id, 'tts');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "An error occurred during synthesis.");
      } else {
        setError("An unexpected error occurred.");
      }
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (result?.transcription) {
      navigator.clipboard.writeText(result.transcription);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsSystemSpeaking(false);
      } else {
        audioRef.current.play();
        setIsSystemSpeaking(true);
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const downloadAudio = () => {
    if (result?.audioBlob) {
      const url = window.URL.createObjectURL(result.audioBlob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `arclogi_${selectedVoice}.wav`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <PageTransition>
      <div className="min-h-screen pt-28 pb-12 px-4 relative overflow-hidden bg-[#FDFDFF]">
        {/* New Immersive Layers */}
        <NeuralGrid />
        <NeuralNodeField />
        <AudioParticles isUserSpeaking={isUserSpeaking} isSystemSpeaking={isSystemSpeaking} />
        <BreathingRipples />
        <NepaliIdentity />
        <FloatingOrbs />
        <NoiseTexture />
        
        <audio 
            ref={audioRef} 
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onEnded={() => { setIsPlaying(false); setIsSystemSpeaking(false); }}
        />

        <div className="max-w-6xl mx-auto relative z-10 text-left">
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="mb-8">
            <h1 className="text-4xl font-bold mb-2 tracking-tight text-gray-900 flex items-center">
               <Sparkles className="h-8 w-8 text-arclogi-primary mr-4" />
               Gunj Workspace
            </h1>
            <p className="text-slate-500 font-medium uppercase tracking-widest text-[10px]">Nepali ASR & TTS by ArcLogi.</p>
          </motion.div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                    <div className="flex p-1 bg-slate-50 rounded-2xl mb-6">
                        <button 
                            onClick={() => { setActiveTab('asr'); setResult(null); setError(null); }}
                            className={clsx(
                                "flex-1 py-3 rounded-xl text-xs font-bold transition-all",
                                activeTab === 'asr' ? "bg-white text-gray-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            ASR Engine
                        </button>
                        <button 
                            onClick={() => { setActiveTab('tts'); setResult(null); setError(null); }}
                            className={clsx(
                                "flex-1 py-3 rounded-xl text-xs font-bold transition-all",
                                activeTab === 'tts' ? "bg-white text-gray-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            TTS Engine
                        </button>
                    </div>

                    <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Model</p>
                            <div className="flex items-center text-sm font-bold text-gray-700">
                                <Cpu className="h-4 w-4 mr-3 text-arclogi-primary" />
                                {activeTab === 'asr' ? 'Wav2Vec2 XLSR' : 'VITS Neural'}
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Status</p>
                            <div className="flex items-center text-sm font-bold text-green-600">
                                <Zap className="h-4 w-4 mr-3" />
                                Engine Ready
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="lg:col-span-8">
                <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden min-h-[450px] flex flex-col">
                    <div className="p-8 flex-grow">
                        <AnimatePresence mode="wait">
                        {activeTab === 'asr' ? (
                            settings && settings.asr_enabled === false ? (
                                <MaintenanceView key="asr-m" type="ASR" />
                            ) : (
                                <motion.div key="asr" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6 md:space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                        <div className="relative">
                                            <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" id="audio-upload" />
                                            <label htmlFor="audio-upload" className="relative flex flex-col h-40 md:h-48 items-center justify-center border-2 border-dashed border-slate-200 rounded-[2rem] md:rounded-[2.5rem] p-4 md:p-6 cursor-pointer overflow-hidden transition-all hover:bg-slate-50 hover:border-arclogi-primary/30">
                                                <div className="absolute inset-0 opacity-[0.03] flex items-center justify-center space-x-1 px-12 pointer-events-none">
                                                    {waveform.map((h, i) => (
                                                        <motion.div key={i} animate={{ height: `${h}%` }} className="w-1 bg-arclogi-primary rounded-full" />
                                                    ))}
                                                </div>
                                                <div className="relative z-10 text-center">
                                                    <div className="bg-slate-100 p-3 rounded-full inline-block mb-3 border border-slate-200 shadow-sm">
                                                        <Upload className="h-5 w-5 text-slate-400" />
                                                    </div>
                                                    <h3 className="text-base font-bold mb-1 text-gray-900">{file && !isRecording ? file.name : "Choose file"}</h3>
                                                    <p className="text-slate-400 font-medium text-[9px] tracking-wide uppercase">WAV, MP3, FLAC</p>
                                                </div>
                                            </label>
                                        </div>

                                        <div className="relative">
                                            <button 
                                                onClick={isRecording ? stopRecording : startRecording}
                                                className={clsx(
                                                    "relative flex flex-col h-40 md:h-48 w-full items-center justify-center border-2 border-dashed rounded-[2rem] md:rounded-[2.5rem] p-4 md:p-6 transition-all overflow-hidden",
                                                    isRecording ? "border-red-400 bg-red-50/30" : "border-slate-200 hover:bg-slate-50 hover:border-arclogi-secondary/30"
                                                )}
                                            >
                                                {isRecording && (
                                                    <motion.div 
                                                        animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.1, 1] }}
                                                        transition={{ duration: 2, repeat: Infinity }}
                                                        className="absolute inset-0 bg-red-400/10" 
                                                    />
                                                )}
                                                <div className="relative z-10 text-center">
                                                    <div className={clsx(
                                                        "p-3 rounded-full inline-block mb-3 border shadow-sm transition-all",
                                                        isRecording ? "bg-red-500 border-red-600 text-white animate-pulse" : "bg-slate-100 border-slate-200 text-slate-400"
                                                    )}>
                                                        {isRecording ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-5 w-5" />}
                                                    </div>
                                                    <h3 className={clsx("text-base font-bold mb-1", isRecording ? "text-red-600" : "text-gray-900")}>
                                                        {isRecording ? "Listening..." : "Use Microphone"}
                                                    </h3>
                                                    <p className="text-slate-400 font-medium text-[9px] tracking-wide uppercase">Real-time Audio Capture</p>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    {error && (
                                        <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center font-bold text-sm">
                                            <AlertCircle className="h-5 w-5 mr-3" />
                                            {error}
                                        </div>
                                    )}

                                    {file && !isRecording && (
                                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                                            <div className="p-4 bg-white border border-slate-200 rounded-3xl shadow-sm">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 text-center">Audio Preview</p>
                                                <audio src={URL.createObjectURL(file)} controls className="w-full outline-none h-10" />
                                            </div>

                                            <div className="flex justify-center">
                                                <MagneticButton 
                                                    onClick={() => handleTranscribe()} 
                                                    disabled={isLoading} 
                                                    className={clsx(
                                                        "px-12 py-4 rounded-full font-bold text-base transition-all shadow-xl flex items-center justify-center",
                                                        isLoading ? "bg-slate-300 text-slate-500 cursor-wait" : "bg-gray-900 text-white hover:bg-arclogi-primary cursor-pointer"
                                                    )}
                                                >
                                                    {isLoading ? (
                                                        <div className="flex items-center justify-center whitespace-nowrap"><Loader2 className="h-5 w-5 animate-spin mr-4" /><span>Processing...</span></div>
                                                    ) : (
                                                        <div className="flex items-center justify-center whitespace-nowrap"><Play className="h-5 w-5 mr-4 fill-current" /><span>Transcribe Audio</span></div>
                                                    )}
                                                </MagneticButton>
                                            </div>
                                        </motion.div>
                                    )}

                                    {result && (
                                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative p-6 bg-slate-50 rounded-3xl border border-slate-100">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="flex items-center space-x-4">
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-left">Transcription Result</div>
                                                    <button 
                                                        onClick={copyToClipboard}
                                                        className="flex items-center space-x-1 text-[10px] font-bold text-arclogi-primary uppercase tracking-widest hover:opacity-70 transition-opacity"
                                                    >
                                                        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                                        <span>{isCopied ? "Copied" : "Copy"}</span>
                                                    </button>
                                                </div>
                                                <div className="text-[10px] font-bold text-arclogi-primary bg-arclogi-primary/5 px-3 py-1 rounded-full">{result.latency_ms}ms Latency</div>
                                            </div>
                                            <p className="text-xl font-bold text-gray-800 leading-relaxed text-left">{result.transcription}</p>
                                        </motion.div>
                                    )}
                                </motion.div>
                            )
                        ) : (
                            settings && settings.tts_enabled === false ? (
                                <MaintenanceView key="tts-m" type="TTS" />
                            ) : (
                                <motion.div key="tts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6 flex flex-col h-full">
                                    <div className="space-y-3 text-left">
                                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Voice Profile</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            {[
                                                { id: "Kriti-Neural-v1", label: "Soft Neural", desc: "Default Female" },
                                                { id: "Deep-Voice-v2", label: "Deep Resonance", desc: "Masculine Tone" }
                                            ].map((voice) => (
                                                <button 
                                                    key={voice.id} 
                                                    onClick={() => setSelectedVoice(voice.id)} 
                                                    className={clsx(
                                                        "p-4 rounded-3xl border transition-all text-left relative overflow-hidden group", 
                                                        selectedVoice === voice.id ? "bg-arclogi-primary text-white border-arclogi-primary shadow-lg" : "bg-white border-slate-200 hover:border-slate-300"
                                                    )}
                                                >
                                                    <p className="font-black text-sm uppercase italic tracking-tighter">{voice.label}</p>
                                                    <p className={clsx("text-[9px] font-bold mt-1 uppercase tracking-widest", selectedVoice === voice.id ? "text-white/60" : "text-slate-400")}>{voice.desc}</p>
                                                    {selectedVoice === voice.id && (
                                                        <motion.div layoutId="voice-indicator" className="absolute top-4 right-4"><Zap className="h-3 w-3 fill-current" /></motion.div>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex-grow space-y-3 text-left">
                                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Synthesis Script</label>
                                        <textarea 
                                            value={ttsText} 
                                            onChange={(e) => setTtsText(e.target.value)} 
                                            className="w-full h-32 bg-slate-50 border border-slate-200 rounded-3xl p-5 text-lg font-medium text-gray-800 focus:outline-none focus:border-arclogi-primary/30 transition-all resize-none shadow-inner" 
                                            placeholder="Enter Nepali text..." 
                                        />
                                    </div>
                                    <div className="flex justify-center">
                                        <MagneticButton 
                                            onClick={handleSynthesize}
                                            disabled={!ttsText || isLoading} 
                                            className="px-12 py-4 bg-arclogi-primary text-white rounded-full font-bold text-base hover:shadow-2xl transition-all shadow-xl flex items-center justify-center"
                                        >
                                            {isLoading ? (
                                                <div className="flex items-center justify-center whitespace-nowrap">
                                                    <Loader2 className="h-5 w-5 animate-spin mr-4" />
                                                    <span>Materializing...</span>
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-center whitespace-nowrap">
                                                    <Sparkles className="h-5 w-5 mr-4 fill-current" />
                                                    <span>Synthesize Voice</span>
                                                </div>
                                            )}
                                        </MagneticButton>
                                    </div>

                                    {result && result.audioBlob && (
                                        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="mt-4 p-6 bg-slate-900 text-white rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                                            <div className="absolute top-0 right-0 p-6 opacity-10"><Waves className="h-16 w-16" /></div>
                                            
                                            <div className="flex items-center justify-between mb-4 relative z-10">
                                                <div className="flex items-center space-x-2">
                                                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Engine Output Active</span>
                                                </div>
                                                <div className="text-[10px] font-black text-arclogi-primary bg-white/10 px-3 py-1 rounded-full border border-white/5">{result.latency_ms}ms Process Time</div>
                                            </div>

                                            <div className="space-y-4 relative z-10">
                                                <div className="flex items-center space-x-6">
                                                    <button 
                                                        onClick={togglePlayPause}
                                                        className="p-3 bg-white text-black rounded-full hover:scale-110 active:scale-95 transition-all shadow-xl"
                                                    >
                                                        {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
                                                    </button>
                                                    
                                                    <div className="flex-grow space-y-2">
                                                        <div className="flex justify-between text-[10px] font-black text-gray-500 tabular-nums uppercase tracking-widest">
                                                            <span>{formatTime(currentTime)}</span>
                                                            <span>{formatTime(duration)}</span>
                                                        </div>
                                                        <input 
                                                            type="range"
                                                            min="0"
                                                            max={duration || 0}
                                                            step="0.01"
                                                            value={currentTime}
                                                            onChange={handleSeek}
                                                            className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-arclogi-primary"
                                                        />
                                                    </div>

                                                    <button 
                                                        onClick={downloadAudio}
                                                        className="p-3 bg-white/5 border border-white/10 rounded-full text-white hover:bg-white/10 transition-all shadow-lg"
                                                        title="Download Asset"
                                                    >
                                                        <Download className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </motion.div>
                            )
                        )}
                        </AnimatePresence>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Dashboard;
