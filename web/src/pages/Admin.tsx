import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Activity, Cpu, Server, CheckCircle2, History, Zap, Lock, Mic, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AreaChart, Area, CartesianGrid, ResponsiveContainer } from 'recharts';
import { NeuralGrid, FloatingOrbs, PageTransition } from '../components/VisualElements';
import { normalizeLogs, type StandardizedLog } from '../utils/logUtils';

const API_HOST = window.location.hostname;
const API_URL = `http://${API_HOST}:8000/api`;
const WS_URL = `ws://${API_HOST}:8000/ws/telemetry`;

const Admin = () => {
  const [telemetry, setTelemetry] = useState<any[]>([]);
  const [currentStats, setCurrentStats] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<StandardizedLog[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    let reconnectTimer: any;
    
    const connect = () => {
        if (ws.current) {
            ws.current.onclose = null;
            ws.current.close();
        }

        ws.current = new WebSocket(WS_URL);
        
        ws.current.onopen = () => {
            setIsConnected(true);
            console.log("Neural Link Established");
        };

        ws.current.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === "TELEMETRY") {
                    setCurrentStats(msg.data);
                    setTelemetry(prev => {
                        const next = [...prev, msg.data];
                        return next.length > 20 ? next.slice(1) : next;
                    });
                }
            } catch (e) { console.error("Parse Error", e); }
        };

        ws.current.onclose = () => {
            setIsConnected(false);
            reconnectTimer = setTimeout(connect, 3000);
        };

        ws.current.onerror = () => ws.current?.close();
    };

    connect();

    const fetchData = async () => {
        try {
            const [s, l] = await Promise.all([
                axios.get(`${API_URL}/admin/settings`),
                axios.get(`${API_URL}/admin/audit-logs`)
            ]);
            setSettings(s.data);
            setAuditLogs(normalizeLogs(l.data));
        } catch (e) { console.error("Fetch Error", e); }
    };

    fetchData();
    const poll = setInterval(fetchData, 5000);

    return () => {
        ws.current?.close();
        clearInterval(poll);
        clearTimeout(reconnectTimer);
    };
  }, []);

  const handleToggle = async (key: string) => {
    if (!settings) return;
    const newValue = !settings[key];
    try {
      await axios.post(`${API_URL}/admin/settings/update`, { key, value: newValue });
      setSettings({ ...settings, [key]: newValue });
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (e) { console.error(e); }
  };

  return (
    <PageTransition>
      <div className="min-h-screen pt-32 pb-24 px-4 relative overflow-hidden bg-[#FDFDFF]">
        <NeuralGrid />
        <FloatingOrbs />
        
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="flex justify-between items-center mb-12">
              <div>
                  <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-2">Command Deck</h1>
                  <div className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] ${isConnected ? 'bg-indigo-50 text-indigo-600' : 'bg-orange-50 text-orange-600'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full mr-2 ${isConnected ? 'bg-indigo-500 animate-pulse' : 'bg-orange-500'}`} />
                      {isConnected ? 'Link Active' : 'Connecting...'}
                  </div>
              </div>
              <AnimatePresence>
                  {showToast && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-indigo-600 text-white px-6 py-2.5 rounded-2xl shadow-lg flex items-center font-bold text-sm">
                          <CheckCircle2 className="h-4 w-4 mr-2" /> Synced
                      </motion.div>
                  )}
              </AnimatePresence>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
            {[
                { label: 'Neural Flux', value: currentStats?.requests_per_sec ?? 0, unit: 'R/S', icon: <Activity /> },
                { label: 'Latency', value: currentStats?.avg_latency ?? 0, unit: 'SEC', icon: <Zap /> },
                { label: 'Thermal', value: currentStats?.gpu_temp ?? 0, unit: '°C', icon: <Cpu /> },
                { label: 'VRAM', value: currentStats ? (currentStats.vram_usage/1024).toFixed(1) : 0, unit: 'GB', icon: <Server /> },
            ].map((kpi, i) => (
                <div key={i} className="bg-white/80 border border-slate-200/50 rounded-[2rem] p-8 shadow-sm text-left backdrop-blur-sm">
                    <div className="text-slate-300 mb-4">{kpi.icon}</div>
                    <div className="flex items-baseline space-x-1">
                        <span className="text-3xl font-bold text-gray-900 tabular-nums">{kpi.value}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{kpi.unit}</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{kpi.label}</p>
                </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 bg-white/80 border border-slate-200/50 rounded-[2.5rem] p-10 shadow-sm min-h-[450px] flex flex-col backdrop-blur-sm">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-10 flex items-center">
                    <Activity className="h-4 w-4 mr-2 text-indigo-600" /> Neural Pulse
                </h3>
                <div className="h-[350px] flex-grow">
                    {telemetry.length > 1 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={telemetry}>
                                <defs>
                                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3D06D7" stopOpacity={0.05}/>
                                        <stop offset="95%" stopColor="#3D06D7" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <Area type="monotone" dataKey="gpu_utilization" stroke="#3D06D7" fill="url(#g)" strokeWidth={3} isAnimationActive={false} />
                                <Area type="monotone" dataKey="cpu_usage" stroke="#7C3AED" fill="transparent" strokeWidth={2} strokeDasharray="5 5" isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex items-center justify-center text-slate-300 font-bold italic text-sm">Synchronizing Stream...</div>
                    )}
                </div>
            </div>

            <div className="lg:col-span-4 space-y-8 text-left">
                <div className="bg-white/80 border border-slate-200/50 rounded-[2.5rem] p-8 shadow-sm backdrop-blur-sm">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-8 flex items-center"><Lock className="h-4 w-4 mr-2" /> Governance</h3>
                    <div className="space-y-4">
                        {settings ? [
                            { label: "ASR Inference", key: "asr_enabled", icon: <Mic className="h-4 w-4" /> },
                            { label: "TTS Engine", key: "tts_enabled", icon: <Volume2 className="h-4 w-4" /> }
                        ].map((s) => (
                            <div key={s.key} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center text-slate-600">
                                    <div className="mr-3">{s.icon}</div>
                                    <span className="font-bold text-xs uppercase tracking-tight">{s.label}</span>
                                </div>
                                <button onClick={() => handleToggle(s.key)} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings[s.key] ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                                    <motion.div animate={{ x: settings[s.key] ? 24 : 4 }} className="h-4 w-4 rounded-full bg-white shadow-sm" />
                                </button>
                            </div>
                        )) : <div className="py-4 text-center text-xs text-slate-300 animate-pulse">Loading...</div>}
                    </div>
                </div>

                <div className="bg-white/80 border border-slate-200/50 rounded-[2.5rem] p-8 shadow-sm h-[300px] flex flex-col backdrop-blur-sm text-left">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-6 flex items-center"><History className="h-4 w-4 mr-2" /> Audit Trail</h3>
                    <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar flex-grow">
                        {auditLogs.length > 0 ? auditLogs.map((log) => (
                            <div key={log.id} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                                <p className="text-[10px] font-bold text-gray-700 uppercase tracking-tight">{log.message}</p>
                                <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-widest font-black">{log.time} • {log.metadata.ip}</p>
                            </div>
                        )) : <div className="h-full flex items-center justify-center text-[10px] text-slate-300 font-bold uppercase tracking-widest">No Logs</div>}
                    </div>
                </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Admin;
