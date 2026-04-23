import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  Activity, Users, Mic, Volume2, BarChart3, Shield, Settings, 
  LogOut, Search, Plus, Trash2, Loader2,
  Cpu, Zap, Server, ShieldAlert, Database, 
  RefreshCw, Terminal, BrainCircuit, Play, Archive, RotateCcw, Download,
  Menu, X, Eye, Clock, UserCheck, UserX
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, BarChart, Bar,
  LineChart, Line
} from 'recharts';
import { NeuralGrid, PageTransition } from '../components/VisualElements';
import { DatasetManagement } from '../components/DatasetManagement';
import { API_BASE_URL, WS_TELEMETRY_URL } from '../utils/config';
import type { 
  User, AsrModel, TtsModel, TrainingJob, 
  Analytics, SystemSettings, AuditLog, SystemLog, TelemetryStats, UserTrackingData 
} from '../types';
import clsx from 'clsx';

interface SidebarItemProps {
  icon: LucideIcon;
  label: string;
  id: string;
  active: boolean;
  onClick: (id: string) => void;
}

const SidebarItem = ({ icon: Icon, label, id, active, onClick }: SidebarItemProps) => (
  <button
    onClick={() => onClick(id)}
    className={clsx(
      "w-full flex items-center space-x-3 px-6 py-3 rounded-2xl transition-all duration-300 group",
      active 
        ? "bg-arclogi-primary text-white shadow-lg shadow-arclogi-primary/20" 
        : "text-slate-500 hover:bg-slate-50 hover:text-arclogi-primary"
    )}
  >
    <Icon className={clsx("h-5 w-5", active ? "text-white" : "group-hover:scale-110 transition-transform")} />
    <span className="text-sm font-bold tracking-wide uppercase">{label}</span>
  </button>
);

interface Dataset {
  id: string;
  name: string;
  description: string;
  path: string;
  size_bytes: number;
  sample_count: number;
  format: string;
}

const MLOpsTab = ({ id, label, icon: Icon, activeTab, setActiveTab }: { id:string, label: string, icon: LucideIcon, activeTab: string, setActiveTab: (id: string) => void }) => (
    <button 
        onClick={() => setActiveTab(id)}
        className={clsx(
            "flex items-center space-x-2 px-6 py-3 border-b-2 transition-all font-black text-[10px] uppercase tracking-widest",
            activeTab === id ? "border-arclogi-primary text-arclogi-primary bg-arclogi-primary/5" : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50"
        )}
    >
        <Icon className="h-4 w-4" />
        <span>{label}</span>
    </button>
);

const MLOpsCenter = ({ datasets, jobs, onStart, onStop, fetchData }: { datasets: Dataset[], jobs: TrainingJob[], onStart: (t: string, p: string, e: number, extra: Record<string, unknown>) => void, onStop: (id: string) => void, fetchData: () => void }) => {

    const [activeTab, setActiveTab] = useState('workbench');
    const [modelType, setModelType] = useState('asr');
    const [datasetPath, setDatasetPath] = useState('');
    const [epochs, setEpochs] = useState(50);
    const [batchSize, setBatchSize] = useState(8);
    const [learningRate, setLearningRate] = useState(0.0002);
    const [optimizer, setOptimizer] = useState('adamw');
    const [device, setDevice] = useState('auto');
    
    const [logs, setLogs] = useState<string[]>([]);
    const [selectedJob, setSelectedJob] = useState<string | null>(null);
    const [versions, setVersions] = useState<AsrModel[] | TtsModel[]>([]);
    const token = localStorage.getItem('arclogi_token');

    useEffect(() => {
        if (datasets.length > 0 && !datasetPath) {
            setDatasetPath(datasets[0].path);
        }
    }, [datasets, datasetPath]);

    useEffect(() => {
        if (!selectedJob || !token) return;
        const fetchLogs = async () => {
            try {
                const res = await axios.get(`${API_BASE_URL}/mlops/logs/${selectedJob}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setLogs(res.data.logs || []);
            } catch (e) { console.error("Log fetch error", e); }
        };
        const interval = setInterval(fetchLogs, 3000);
        fetchLogs();
        return () => clearInterval(interval);
    }, [selectedJob, token]);

    const fetchVersions = React.useCallback(async () => {
        if (!token) return;
        try {
            const res = await axios.get(`${API_BASE_URL}/mlops/versions/${modelType}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setVersions(res.data);
        } catch (e) { console.error("Version fetch error", e); }
    }, [modelType, token]);

    useEffect(() => {
        fetchVersions();
    }, [fetchVersions]);

    const handleAction = async (id: string, action: string, extra: Record<string, unknown> = {}) => {
        if (!token) return;
        try {
            await axios.post(`${API_BASE_URL}/mlops/versions/${id}/action`, { action, ...extra }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchData();
            fetchVersions();
        } catch (e) { console.error("Action failed", e); }
    };

    const handleRollback = async () => {
        if (!token) return;
        try {
            await axios.post(`${API_BASE_URL}/mlops/versions/${modelType}/action`, { action: 'rollback' }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchData();
            fetchVersions();
        } catch (e) { console.error("Rollback failed", e); }
    };

    const handleDownloadArtifact = async (id: string, tag: string) => {
        if (!token) return;
        try {
            const response = await axios.get(`${API_BASE_URL}/mlops/artifacts/download/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${tag}_artifacts.zip`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (e) { console.error("Download failed", e); }
    };

    const getLossData = (job: TrainingJob) => {
        if (!job.logs) return [];
        try {
            const losses = JSON.parse(job.logs);
            return losses.map((l: number, i: number) => ({ epoch: i + 1, loss: l }));
        } catch (e) { return []; }
    };

    return (
        <div className="space-y-6">
            <div className="flex bg-white border border-slate-100 rounded-2xl overflow-x-auto no-scrollbar whitespace-nowrap mb-6 shadow-sm">
                <MLOpsTab id="datasets" label="Datasets" icon={Database} activeTab={activeTab} setActiveTab={setActiveTab} />
                <MLOpsTab id="workbench" label="Workbench" icon={Play} activeTab={activeTab} setActiveTab={setActiveTab} />
                <MLOpsTab id="monitoring" label="Monitoring" icon={Activity} activeTab={activeTab} setActiveTab={setActiveTab} />
                <MLOpsTab id="registry" label="Registry" icon={Archive} activeTab={activeTab} setActiveTab={setActiveTab} />
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                >
                    {activeTab === 'datasets' && <DatasetManagement datasets={datasets} onRefresh={fetchData} />}
                    
                    {activeTab === 'workbench' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left">
                            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 lg:p-8 shadow-sm text-left">
                                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center">
                                    <Play className="h-4 w-4 mr-2 text-arclogi-primary" /> Training Configuration
                                </h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Target Architecture</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {['asr', 'tts'].map(t => (
                                                <button
                                                    key={t}
                                                    onClick={() => setModelType(t)}
                                                    className={clsx(
                                                        "py-3 rounded-xl text-xs font-black uppercase transition-all",
                                                        modelType === t ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {t.toUpperCase()}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Dataset Source</label>
                                        <select 
                                            value={datasetPath}
                                            onChange={(e) => setDatasetPath(e.target.value)}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:outline-none focus:border-arclogi-primary"
                                        >
                                            {datasets.map((d, i) => (
                                                <option key={i} value={d.path}>{d.name}</option>
                                            ))}
                                            {datasets.length === 0 && <option value="">No datasets available</option>}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Batch Size</label>
                                            <select value={batchSize} onChange={e => setBatchSize(parseInt(e.target.value))} className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:outline-none">
                                                {[1, 2, 4, 8, 16, 32].map(v => <option key={v} value={v}>{v}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Hardware</label>
                                            <select value={device} onChange={e => setDevice(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:outline-none">
                                                <option value="auto">Auto Detect</option>
                                                <option value="mps">MPS (Metal)</option>
                                                <option value="cuda">CUDA (NVIDIA)</option>
                                                <option value="cpu">CPU Only</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Learning Rate</label>
                                            <select value={learningRate} onChange={e => setLearningRate(parseFloat(e.target.value))} className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:outline-none">
                                                {[0.001, 0.0005, 0.0002, 0.0001, 0.00005].map(v => <option key={v} value={v}>{v}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Optimizer</label>
                                            <select value={optimizer} onChange={e => setOptimizer(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:outline-none">
                                                <option value="adamw">AdamW</option>
                                                <option value="adam">Adam</option>
                                                <option value="sgd">SGD</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Training Epochs: {epochs}</label>
                                        <input 
                                            type="range" min="10" max="200" step="10"
                                            value={epochs}
                                            onChange={(e) => setEpochs(parseInt(e.target.value))}
                                            className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-arclogi-primary"
                                        />
                                    </div>
                                    <button 
                                        onClick={() => { onStart(modelType, datasetPath, epochs, { batch_size: batchSize, learning_rate: learningRate, optimizer, device }); setActiveTab('monitoring'); }}
                                        disabled={!datasetPath}
                                        className="w-full py-4 bg-arclogi-primary text-white rounded-xl font-black uppercase tracking-widest text-xs hover:bg-cyan-600 transition-all shadow-lg shadow-arclogi-primary/30 mt-4 disabled:bg-slate-300"
                                    >
                                        Launch Neural Sequence
                                    </button>
                                </div>
                            </div>
                            <div className="bg-slate-900 rounded-[2.5rem] p-6 lg:p-8 text-white shadow-xl flex flex-col justify-center text-left">
                                <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-4">Laboratory Directives</h3>
                                <ul className="space-y-4 text-slate-400 text-xs font-bold uppercase tracking-widest list-disc pl-4">
                                    <li>Ensure dataset integrity before launch.</li>
                                    <li>MPS acceleration is preferred for 16GB deployments.</li>
                                    <li>Batch size &gt; 16 may cause VRAM overflow.</li>
                                    <li>Weights are staged in Registry upon completion.</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {activeTab === 'monitoring' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-xl text-left h-[400px] flex flex-col">
                                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center">
                                        <Terminal className="h-4 w-4 mr-2" /> Training telemetry
                                    </h3>
                                    <div className="flex-grow bg-black/30 rounded-xl p-4 overflow-y-auto font-mono text-[10px] custom-scrollbar space-y-1">
                                        {selectedJob ? (
                                            logs.length > 0 ? logs.map((l, i) => <div key={i} className="text-emerald-400">{l}</div>) : <span className="text-slate-600 italic">Waiting for log stream...</span>
                                        ) : (
                                            <span className="text-slate-600 italic">Select an active job below to view telemetry.</span>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm flex flex-col items-center justify-center text-center">
                                    <div className="w-16 h-16 bg-arclogi-primary/10 rounded-full flex items-center justify-center mb-4">
                                        <Activity className="h-8 w-8 text-arclogi-primary animate-pulse" />
                                    </div>
                                    <h4 className="font-black uppercase text-sm text-gray-900">Live Observation</h4>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2 max-w-[200px]">
                                        Monitoring neural convergence in real-time via Redis streams.
                                    </p>
                                </div>
                            </div>
                            
                            <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-xl text-left">
                                <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6">Process Queue</h3>
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                    {jobs.map((job, i) => (
                                        <div key={i} onClick={() => setSelectedJob(job.id)} className={clsx("bg-white/5 border border-white/5 p-6 rounded-[2rem] relative overflow-hidden group cursor-pointer transition-all flex flex-col", selectedJob === job.id ? "border-arclogi-primary/50 bg-white/[0.08]" : "hover:bg-white/10")}>
                                            <div className="flex justify-between items-start mb-6">
                                                <div>
                                                    <div className="flex items-center space-x-3 mb-1">
                                                        <span className={clsx("w-2 h-2 rounded-full", job.status === 'training' ? 'bg-cyan-400 animate-pulse' : job.status === 'completed' ? 'bg-green-400' : job.status === 'stopped' ? 'bg-orange-400' : 'bg-red-400')} />
                                                        <h4 className="font-black text-sm uppercase">{job.model_type} Sequence</h4>
                                                    </div>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{job.id.split('-')[0]}</p>
                                                </div>
                                                <div className="flex items-center space-x-4">
                                                    <div className="text-right">
                                                        <p className="text-xl font-black text-white">{job.current_epoch}/{job.total_epochs}</p>
                                                        <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Epochs</p>
                                                    </div>
                                                    {job.status === 'training' && (
                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); onStop(job.id); }}
                                                            className="p-2 bg-red-500/20 text-red-400 rounded-xl hover:bg-red-500 hover:text-white transition-all"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {job.status === 'training' && (
                                                <div className="h-32 mb-6 bg-black/20 rounded-2xl p-2">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <LineChart data={getLossData(job)}>
                                                            <Line type="monotone" dataKey="loss" stroke="#0891B2" strokeWidth={2} dot={false} isAnimationActive={false} />
                                                            <YAxis hide domain={['auto', 'auto']} />
                                                        </LineChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            )}
                                            
                                            <div className="mt-auto">
                                                <div className="flex justify-between text-[9px] font-bold uppercase tracking-widest mb-1 text-slate-400">
                                                    <span>Loss: {job.current_loss || 'N/A'}</span>
                                                    <span>{Math.round((job.current_epoch / job.total_epochs) * 100)}%</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                                    <motion.div 
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${(job.current_epoch / job.total_epochs) * 100}%` }}
                                                        className={clsx("h-full", job.status === 'failed' ? 'bg-red-500' : job.status === 'stopped' ? 'bg-orange-500' : 'bg-arclogi-primary')} 
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {jobs.length === 0 && <div className="col-span-full py-12 text-center text-slate-700 font-bold uppercase tracking-widest text-xs italic">No neural processes documented.</div>}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'registry' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                <div className="flex items-center space-x-4">
                                    <label className="text-[10px] font-black uppercase text-slate-400">Architecture Filter</label>
                                    <div className="flex bg-slate-50 rounded-xl p-1">
                                        {['asr', 'tts'].map(t => (
                                            <button 
                                                key={t}
                                                onClick={() => setModelType(t)}
                                                className={clsx("px-4 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all", modelType === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600")}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <button 
                                    onClick={handleRollback}
                                    className="flex items-center space-x-2 px-4 py-2 bg-orange-50 text-orange-600 rounded-xl text-[10px] font-black uppercase hover:bg-orange-100 transition-colors"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    <span>System Rollback</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 gap-4">
                                {versions.map((v, i) => (
                                    <div key={i} className="bg-white border border-slate-100 rounded-[2rem] p-6 shadow-sm flex items-center justify-between group hover:border-arclogi-primary/30 transition-all">
                                        <div className="flex items-center space-x-6">
                                            <div className={clsx("p-4 rounded-2xl", v.is_active ? "bg-green-50 text-green-600" : "bg-slate-50 text-slate-400")}>
                                                <BrainCircuit className="h-6 w-6" />
                                            </div>
                                            <div>
                                                <div className="flex items-center space-x-3">
                                                    <h4 className="font-black text-sm uppercase text-gray-900">{v.version_tag}</h4>
                                                    {v.is_active && <span className="px-2 py-0.5 bg-green-500 text-white rounded-md text-[8px] font-bold uppercase shadow-sm">Production</span>}
                                                    {(v.shadow_percentage ?? 0) > 0 && <span className="px-2 py-0.5 bg-purple-500 text-white rounded-md text-[8px] font-bold uppercase shadow-sm">Shadow Traffic ({v.shadow_percentage}%)</span>}
                                                </div>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                                    WER: {v.metrics?.wer || 'N/A'} • Loss: {v.metrics?.loss || 'N/A'} • {new Date(v.created_at).toLocaleDateString()}
                                                </p>
                                            </div>
                                        </div>
                                        
                                        <div className="flex items-center space-x-3">
                                            <button 
                                                onClick={() => handleDownloadArtifact(String(v.id), v.version_tag || 'model')}
                                                className="p-3 bg-slate-50 text-slate-500 rounded-xl hover:bg-slate-100 transition-colors border border-slate-100"
                                                title="Download Weights"
                                            >
                                                <Download className="h-4 w-4" />
                                            </button>
                                            
                                            {!v.is_active && v.status !== 'discarded' && (
                                                <>
                                                    <div className="flex items-center bg-purple-50 rounded-xl overflow-hidden border border-purple-100 p-1">
                                                        <input 
                                                            type="number" 
                                                            min="0" max="100"
                                                            placeholder="%" 
                                                            className="w-10 bg-transparent text-[10px] font-black text-center focus:outline-none"
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    handleAction(String(v.id), 'shadow', { shadow_percentage: parseInt((e.target as HTMLInputElement).value) });
                                                                }
                                                            }}
                                                        />
                                                        <button 
                                                            onClick={(e) => {
                                                                const input = (e.currentTarget.previousSibling as HTMLInputElement);
                                                                handleAction(String(v.id), 'shadow', { shadow_percentage: parseInt(input.value || "10") });
                                                            }}
                                                            className="px-3 py-1.5 bg-purple-500 text-white text-[9px] font-black uppercase rounded-lg hover:bg-purple-600 shadow-sm"
                                                        >
                                                            Shadow
                                                        </button>
                                                    </div>
                                                    <button 
                                                        onClick={() => handleAction(String(v.id), 'promote')} 
                                                        className="px-5 py-2.5 bg-arclogi-primary text-white rounded-xl text-[10px] font-black uppercase hover:bg-cyan-600 shadow-lg shadow-arclogi-primary/20"
                                                    >
                                                        Promote to Production
                                                    </button>
                                                    <button 
                                                        onClick={() => handleAction(String(v.id), 'discard')} 
                                                        className="p-2.5 text-slate-300 hover:text-red-500 transition-colors"
                                                    >
                                                        <Trash2 className="h-5 w-5" />
                                                    </button>
                                                </>
                                            )}
                                            {v.status === 'discarded' && <span className="text-[10px] font-black text-slate-300 uppercase italic">Discarded from pipeline</span>}
                                        </div>
                                    </div>
                                ))}
                                {versions.length === 0 && <div className="py-20 text-center text-slate-400 font-bold uppercase tracking-widest text-xs italic border-2 border-dashed border-slate-100 rounded-[3rem]">Registry is currently empty. Launch a training sequence to generate candidates.</div>}
                            </div>
                        </div>
                    )}
                </motion.div>
            </AnimatePresence>
        </div>
    );
};

const DashboardStats = ({ telemetry, stats }: { telemetry: TelemetryStats[], stats: TelemetryStats | null }) => (
  <div className="grid grid-cols-1 gap-6 text-left">
    <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 lg:p-8 shadow-sm h-72 lg:h-80 flex flex-col">
      <div className="flex justify-between items-center mb-6 text-left shrink-0">
        <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 text-left">Neural Flux History</h3>
        <RefreshCw className="h-4 w-4 text-slate-300" />
      </div>
      <div className="flex-grow w-full min-h-0 text-left">
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={telemetry || []}>
            <defs>
                <linearGradient id="flux" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0891B2" stopOpacity={0.1}/>
                <stop offset="95%" stopColor="#0891B2" stopOpacity={0}/>
                </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
            <Area type="monotone" dataKey="cpu_usage" stroke="#0891B2" strokeWidth={3} fill="url(#flux)" isAnimationActive={false} />
            </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 lg:gap-6 text-left">
        <div className="bg-slate-900 rounded-3xl p-6 text-white relative overflow-hidden group text-left">
            <Zap className="absolute -right-4 -bottom-4 h-24 w-24 opacity-5" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 text-left">Requests / Sec</p>
            <p className="text-3xl font-black tabular-nums text-left">{stats?.request_rate || 0}</p>
        </div>
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm text-left">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 text-left">Avg Latency</p>
            <p className="text-3xl font-black tabular-nums text-gray-900 text-left">{stats?.avg_latency || 0}ms</p>
        </div>
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm text-left">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 text-left">Inference Queue</p>
            <p className="text-3xl font-black tabular-nums text-cyan-500 text-left">{stats?.queue_depth || 0}</p>
        </div>
    </div>
  </div>
);

interface UserManagementProps {
  users: User[];
  onToggle: (id: number) => void;
  onRoleChange: (id: number, role: string) => void;
  onDelete: (id: number) => void;
  onCreateClick: () => void;
}

const UserManagement = ({ users, onToggle, onRoleChange, onDelete, onCreateClick }: UserManagementProps) => (
    <div className="bg-white border border-slate-100 rounded-[2.5rem] overflow-hidden shadow-sm text-left">
        <div className="p-4 lg:p-6 border-b border-slate-50 flex flex-col sm:flex-row justify-between items-stretch sm:items-center bg-slate-50/50 gap-4">
            <div className="relative text-left flex-grow">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input type="text" placeholder="Search Identity..." className="pl-12 pr-6 py-2 bg-white border border-slate-100 rounded-xl text-sm focus:outline-none w-full sm:w-80" />
            </div>
            <button 
                onClick={onCreateClick}
                className="px-5 py-3 sm:py-2 bg-arclogi-primary text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center space-x-2 shrink-0 shadow-lg shadow-arclogi-primary/20"
            >
                <Plus className="h-4 w-4" />
                <span>Establish Account</span>
            </button>
        </div>
        <div className="p-0 overflow-x-auto text-left custom-scrollbar no-scrollbar-mobile">
            <table className="w-full text-left min-w-[600px]">
                <thead>
                    <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                        <th className="pb-4 px-4 text-left">User Identity</th>
                        <th className="pb-4 px-4 text-left">Clearance Level</th>
                        <th className="pb-4 px-4 text-left">Status</th>
                        <th className="pb-4 px-4 text-left">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {(users || []).map((u, i) => (
                        <tr key={i} className="group hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-4 font-bold text-gray-900 text-left">{u.email}</td>
                            <td className="py-4 px-4 text-left">
                                <select 
                                    value={u.role} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onRoleChange(u.id, e.target.value)}
                                    className="bg-slate-50 border-none rounded-lg text-[10px] font-black uppercase text-slate-500 py-1 px-2 focus:ring-1 focus:ring-arclogi-primary"
                                >
                                    <option value="super_admin">Super Admin</option>
                                    <option value="model_trainer">Model Trainer</option>
                                    <option value="researcher">Researcher</option>
                                    <option value="staff">Staff</option>
                                    <option value="user">User</option>
                                </select>
                            </td>
                            <td className="py-4 px-4 text-left">
                                <button 
                                    onClick={() => onToggle(u.id)}
                                    className="flex items-center space-x-2 group/btn"
                                >
                                    <div className={clsx("w-1.5 h-1.5 rounded-full", u.is_active ? 'bg-green-500' : 'bg-slate-300')} />
                                    <span className="text-[10px] font-bold uppercase text-slate-400 group-hover/btn:text-arclogi-primary">{u.is_active ? 'Active' : 'Inactive'}</span>
                                </button>
                            </td>
                            <td className="py-4 px-4 text-left">
                                <button 
                                    onClick={() => onDelete(u.id)}
                                    className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                                    title="Purge Identity"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </div>
);

const ModelManagement = ({ type, models, settings }: { type: 'asr' | 'tts', models: AsrModel[] | TtsModel[], settings: SystemSettings | null }) => {
    const isEnabled = type === 'asr' ? settings?.asr_enabled !== false : settings?.tts_enabled !== false;
    const activeModel = (models as (AsrModel | TtsModel)[]).find(m => m.is_active);

    return (
    <div className="space-y-6 text-left">
        {/* Engine Status Banner */}
        <div className={clsx("p-5 rounded-2xl flex items-center space-x-4 border", isEnabled ? "bg-green-50 border-green-100" : "bg-orange-50 border-orange-100")}>
            <div className={clsx("w-3 h-3 rounded-full", isEnabled ? "bg-green-500 animate-pulse" : "bg-orange-500")} />
            <div>
                <p className={clsx("text-sm font-black uppercase", isEnabled ? "text-green-700" : "text-orange-700")}>
                    {type.toUpperCase()} Engine — {isEnabled ? "Online & Serving" : "Offline / Maintenance"}
                </p>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                    {isEnabled ? "Accepting inference requests" : "Engine has been suspended by administrator"}
                </p>
            </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left">
            {/* Active Model Card */}
            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm text-left">
                <div className="flex justify-between items-center mb-6 text-left">
                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 text-left">Active {type.toUpperCase()} Model</h3>
                    <RefreshCw className="h-4 w-4 text-slate-300" />
                </div>
                {activeModel ? (
                    <div className="space-y-5 text-left">
                        <div className="flex items-start space-x-6 text-left">
                            <div className="p-5 bg-arclogi-primary/5 rounded-[2rem]">
                                {type === 'asr' ? <Mic className="h-8 w-8 text-arclogi-primary" /> : <Volume2 className="h-8 w-8 text-arclogi-primary" />}
                            </div>
                            <div className="text-left">
                                <h4 className="text-xl font-black text-gray-900 text-left">{type === 'asr' ? 'XLSR-53 Nepali' : (activeModel.name.includes('Kriti') ? 'Hemkala VITS' : (activeModel.name.includes('Deep') ? 'Sagar VITS' : activeModel.name))}</h4>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 text-left">Version {activeModel.version || '1.0.0'}</p>
                            </div>
                        </div>

                        {/* Detailed Specs Grid */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-slate-50 rounded-xl">
                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Architecture</p>
                                <p className="text-xs font-black text-gray-900 mt-0.5">{type === 'asr' ? 'Wav2Vec2 XLSR' : 'VITS Neural TTS'}</p>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl">
                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Parameters</p>
                                <p className="text-xs font-black text-gray-900 mt-0.5">{type === 'asr' ? '300M+' : '150M+'}</p>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl">
                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Sample Rate</p>
                                <p className="text-xs font-black text-gray-900 mt-0.5">16kHz</p>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl">
                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Dataset</p>
                                <p className="text-xs font-black text-gray-900 mt-0.5">{type === 'asr' ? 'CV + OpenSLR' : 'Studio Corpus'}</p>
                            </div>
                            {type === 'asr' && (
                                <div className="p-3 bg-slate-50 rounded-xl">
                                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">WER Score</p>
                                    <p className="text-xs font-black text-arclogi-primary mt-0.5">{(activeModel as AsrModel).wer_score || '12.4'}%</p>
                                </div>
                            )}
                            {type === 'asr' && (
                                <div className="p-3 bg-slate-50 rounded-xl">
                                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Decoding</p>
                                    <p className="text-xs font-black text-gray-900 mt-0.5">CTC + LM Beam</p>
                                </div>
                            )}
                            {type === 'tts' && (
                                <div className="p-3 bg-slate-50 rounded-xl">
                                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Voices</p>
                                    <p className="text-xs font-black text-gray-900 mt-0.5">2 Premium</p>
                                </div>
                            )}
                            {type === 'tts' && (
                                <div className="p-3 bg-slate-50 rounded-xl">
                                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Output</p>
                                    <p className="text-xs font-black text-gray-900 mt-0.5">WAV / MP3</p>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center space-x-3 mt-2">
                            <div className="px-3 py-1.5 bg-green-50 rounded-xl text-[9px] font-black text-green-600 uppercase">Deployed</div>
                            <div className="px-3 py-1.5 bg-arclogi-primary/5 rounded-xl text-[9px] font-black text-arclogi-primary uppercase">
                                {isEnabled ? 'Serving Traffic' : 'Suspended'}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="py-10 text-center">
                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em] animate-pulse">Establishing Neural Link...</p>
                    </div>
                )}
            </div>

            {/* Stats Panel */}
            <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-xl flex flex-col justify-between text-white text-left">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6 text-left">Engine Specifications</h3>
                <div className="space-y-4 text-left">
                    <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className="text-slate-400">Neural Parameters</span>
                            <span className="text-white">{type === 'asr' ? '300M+' : '150M+'}</span>
                        </div>
                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: "100%" }} className="h-full bg-arclogi-primary" />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className="text-slate-400">{type === 'asr' ? 'Accuracy (1 - WER)' : 'Syllabic Clarity'}</span>
                            <span className="text-cyan-400">{type === 'asr' ? '87.6%' : '94.2%'}</span>
                        </div>
                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: type === 'asr' ? '87.6%' : '94.2%' }} className="h-full bg-cyan-400" />
                        </div>
                    </div>
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className="text-slate-500">Inference Backend</span>
                            <span className="text-slate-300">Auto (CPU/CUDA/MPS)</span>
                        </div>
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className="text-slate-500">Processing Mode</span>
                            <span className="text-slate-300">{type === 'asr' ? 'Async via Celery' : 'Async via Celery'}</span>
                        </div>
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className="text-slate-500">Audio Pipeline</span>
                            <span className="text-slate-300">{type === 'asr' ? '16kHz Resampling + VAD' : 'Phoneme → Mel → Vocoder'}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        {/* Model Repository */}
        <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm text-left">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 text-left">Model Repository</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left">
                {(models || []).map((model, i) => (
                    <div key={i} className="p-6 rounded-3xl border border-slate-50 bg-slate-50/30 group hover:border-arclogi-primary/20 hover:bg-white transition-all text-left">
                        <div className="flex justify-between items-start mb-4 text-left">
                            <Database className="h-5 w-5 text-slate-300" />
                            <div className="text-right">
                                <span className="px-2 py-1 bg-slate-100 rounded-lg text-[8px] font-black uppercase text-slate-400 mr-2">{model.version || '1.0.0'}</span>
                                <span className="px-2 py-1 bg-cyan-50 rounded-lg text-[8px] font-black uppercase text-cyan-600">{type === 'asr' ? '300M' : '150M'}</span>
                            </div>
                        </div>
                        <h5 className="font-black text-gray-900 mb-1 text-left text-sm">{type === 'asr' ? 'XLSR-53 Nepali' : (model.name.includes('Kriti') ? 'Hemkala VITS' : (model.name.includes('Deep') ? 'Sagar VITS' : model.name))}</h5>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-4 text-left">{type === 'asr' ? 'Common Voice + OpenSLR' : 'High-fidelity Studio Corpus'}</p>
                        <button className={clsx("w-full py-2 rounded-xl text-[9px] font-black uppercase transition-all", model.is_active ? "bg-green-500 text-white" : "bg-white border border-slate-100 text-slate-400 hover:bg-arclogi-primary hover:text-white")}>
                            {model.is_active ? "Active" : "Activate"}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    </div>
);
};

interface MetricCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
}

const MetricCard = ({ label, value, icon }: MetricCardProps) => (
  <div className="bg-white border border-slate-100 p-4 lg:p-6 rounded-3xl shadow-sm text-left">
    <div className="flex justify-between items-start mb-4">
      <div className="p-2 lg:p-3 bg-slate-50 rounded-2xl text-slate-400">{icon}</div>
    </div>
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
    <p className="text-2xl font-black text-gray-900 tabular-nums">{value}</p>
  </div>
);

const AnalyticsView = ({ analytics }: { analytics: Analytics | null }) => (
    <div className="space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
            <MetricCard label="Lab Requests" value={analytics?.requests_today || 0} icon={<Activity className="h-4 w-4" />} />
            <MetricCard label="Average WER" value={`${((analytics?.avg_wer || 0.11) * 100).toFixed(1)}%`} icon={<Zap className="h-4 w-4" />} />
            <MetricCard label="Active Personnel" value={analytics?.active_users || 0} icon={<Users className="h-4 w-4" />} />
            <MetricCard label="System Success" value={`${analytics?.success_rate || 99.8}%`} icon={<Shield className="h-4 w-4" />} />
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-100 rounded-[2.5rem] p-6 lg:p-8 shadow-sm">
                <div className="flex justify-between items-center mb-8 text-left">
                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 text-left">Neural Traffic Flow</h3>
                    <div className="flex space-x-2 text-left">
                        <div className="w-2 h-2 rounded-full bg-arclogi-primary animate-pulse" />
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Active Link</span>
                    </div>
                </div>
                <div className="h-64 text-left">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={(analytics?.traffic_data || []).map((val: number, i: number) => ({ name: i, value: val }))}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                            <XAxis dataKey="name" hide />
                            <YAxis hide />
                            <Tooltip />
                            <Bar dataKey="value" fill="#0891B2" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-slate-900 rounded-[2.5rem] p-6 lg:p-8 text-white shadow-xl flex flex-col justify-between text-left">
                <div>
                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-8 text-left">Model Performance</h3>
                    <div className="space-y-6 text-left">
                        <div className="space-y-2 text-left">
                            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-left">
                                <span className="text-slate-400">ASR Confidence</span>
                                <span className="text-arclogi-primary">{((analytics?.avg_confidence || 0.89) * 100).toFixed(1)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden text-left">
                                <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(analytics?.avg_confidence || 0.89) * 100}%` }}
                                    className="h-full bg-arclogi-primary shadow-[0_0_10px_rgba(0,240,255,0.5)]" 
                                />
                            </div>
                        </div>
                        <div className="space-y-2 text-left">
                            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-left">
                                <span className="text-slate-400">TTS Syllabic Clarity</span>
                                <span className="text-cyan-400">94.2%</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden text-left">
                                <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: '94.2%' }}
                                    className="h-full bg-cyan-400" 
                                />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="mt-8 pt-8 border-t border-slate-800 text-left">
                    <p className="text-[10px] text-slate-500 font-bold uppercase leading-relaxed text-left">
                        Neural engines are operating at <span className="text-white">Optimal Efficiency</span>. Latency remains within established laboratory parameters.
                    </p>
                </div>
            </div>
        </div>
    </div>
);

interface BlockedIP {
    ip: string;
    reason: string;
    blocked_at: string;
}

const SecurityControls = ({ settings, onToggle, logs }: { settings: SystemSettings | null, onToggle: (k: string) => void, logs: AuditLog[] }) => {
    const [blockedIps, setBlockedIps] = useState<BlockedIP[]>([]);
    const [newIp, setNewIp] = useState("");
    const token = localStorage.getItem('arclogi_token');

    const fetchBlocked = React.useCallback(async () => {
        if (!token) return;
        try {
            const res = await axios.get(`${API_BASE_URL}/admin/blocked-ips`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setBlockedIps(res.data);
        } catch (e) { console.error("IP fetch failed", e); }
    }, [token]);

    useEffect(() => { 
        fetchBlocked();
    }, [fetchBlocked]);

    const handleBlock = async () => {
        if (!newIp || !token) return;
        try {
            await axios.post(`${API_BASE_URL}/admin/blocked-ips`, { ip: newIp }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setNewIp("");
            await fetchBlocked();
        } catch (e) { console.error("Block failed", e); }
    };

    const handleUnblock = async (ip: string) => {
        if (!token) return;
        try {
            await axios.delete(`${API_BASE_URL}/admin/blocked-ips/${ip}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            await fetchBlocked();
        } catch (e) { console.error("Unblock failed", e); }
    };

    return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
        <div className="lg:col-span-8 space-y-6 text-left">
            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm text-left">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center">
                        <ShieldAlert className="h-4 w-4 mr-2" /> Identity Restrictions
                    </h3>
                    <div className="flex space-x-2">
                        <input 
                            type="text" 
                            value={newIp}
                            onChange={(e) => setNewIp(e.target.value)}
                            placeholder="Restrict IP..." 
                            className="text-[10px] font-bold px-4 py-1.5 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-red-200"
                        />
                        <button onClick={handleBlock} className="p-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors">
                            <Plus className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-2">
                    {blockedIps.length > 0 ? blockedIps.map((ip, i) => (
                        <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <div>
                                <p className="text-xs font-black text-gray-900">{ip.ip}</p>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{ip.reason || 'Manual restriction'} • {ip.blocked_at}</p>
                            </div>
                            <button onClick={() => handleUnblock(ip.ip)} className="p-2 text-slate-300 hover:text-red-500 transition-colors">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    )) : (
                        <div className="py-10 text-center border-2 border-dashed border-slate-50 rounded-[2rem]">
                            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest italic">No restricted identities in registry.</p>
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm text-left">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center text-left">
                    <Activity className="h-4 w-4 mr-2" /> Security Event Stream
                </h3>
                <div className="space-y-3 text-left">
                    {(logs || []).map((l, i) => (
                        <div key={i} className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                            <div className="flex items-center space-x-4 text-left">
                                <div className={clsx("w-2 h-2 rounded-full", l.action.includes('BLOCK') ? 'bg-red-500' : 'bg-cyan-500')} />
                                <div className="text-left">
                                    <p className="text-[10px] font-black uppercase text-gray-900 text-left">{l.action}</p>
                                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest text-left">{l.ip_address} • {l.timestamp}</p>
                                </div>
                            </div>
                            <span className="text-[9px] font-black uppercase text-slate-300 text-left">{l.admin_id}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
        <div className="lg:col-span-4 space-y-6 text-left">
            <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-xl text-left">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6 text-left">Security Protocols</h3>
                <div className="space-y-3 text-left">
                    {[
                        { label: 'Rate Limiting', key: 'rate_limiting_enabled' },
                        { label: 'IP Blocking', key: 'ip_blocking_enabled' },
                        { label: 'File Validation', key: 'file_validation_enabled' },
                    ].map((p, i) => (
                        <div key={i} className="flex items-center justify-between p-3.5 bg-white/5 rounded-2xl text-left">
                            <span className="text-[10px] font-black uppercase tracking-widest text-left">{p.label}</span>
                            <button 
                                onClick={() => onToggle(p.key)}
                                className={clsx(
                                    "w-8 h-4 rounded-full relative transition-colors", 
                                    settings?.[p.key] ? "bg-arclogi-primary" : "bg-slate-700"
                                )}
                            >
                                <motion.div 
                                    animate={{ x: settings?.[p.key] ? 18 : 4 }} 
                                    className="absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full shadow-sm" 
                                />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);
};

const SystemSettingsView = ({ settings, onToggle }: { settings: SystemSettings | null, onToggle: (k: string) => void }) => (
    <div className="max-w-4xl space-y-6 text-left">
        <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm text-left">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 text-left">Laboratory Global Settings</h3>
            <div className="space-y-4 text-left">
                {settings ? Object.entries(settings).map(([key, val], i) => (
                    <div key={i} className="flex items-center justify-between p-5 bg-slate-50 rounded-[2rem] border border-slate-100 text-left">
                        <div className="text-left">
                            <p className="font-black text-gray-900 uppercase tracking-tight text-sm text-left">{key.replace(/_/g, ' ')}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest text-left">Toggle state for module governance</p>
                        </div>
                        <button 
                            onClick={() => onToggle(key)}
                            className={clsx("w-10 h-5 rounded-full relative transition-colors", val ? "bg-arclogi-primary" : "bg-slate-200")}
                        >
                            <motion.div 
                                animate={{ x: val ? 20 : 4 }} 
                                className="absolute top-0.5 w-3 h-3 bg-white rounded-full shadow-sm" 
                            />
                        </button>
                    </div>
                )) : <p className="text-slate-400 font-bold uppercase tracking-widest text-xs animate-pulse text-left">Synchronizing neural configurations...</p>}
            </div>
        </div>
    </div>
);

const SystemLogsView = ({ logs }: { logs: SystemLog[] }) => (
    <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl text-left h-[700px] flex flex-col">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/5">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center">
                <Terminal className="h-4 w-4 mr-2" /> Laboratory Event Stream
            </h3>
            <div className="flex items-center space-x-2 bg-black/40 px-3 py-1.5 rounded-full border border-white/5">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Live Monitoring</span>
            </div>
        </div>
        <div className="p-6 overflow-y-auto flex-grow font-mono text-[11px] custom-scrollbar space-y-4">
            {(logs || []).length > 0 ? (logs || []).map((l, i) => (
                <div key={i} className="flex flex-col sm:flex-row sm:space-x-4 border-l-2 pl-4 py-1" style={{ borderColor: l.level === 'ERROR' ? '#ef4444' : l.level === 'WARNING' ? '#f97316' : '#06b6d4' }}>
                    <div className="flex flex-col w-32 shrink-0 mb-1 sm:mb-0">
                        <span className="text-slate-500 font-medium">[{l.timestamp.split(' ')[1]}]</span>
                        <span className={clsx(
                            "font-black uppercase text-[10px] mt-1",
                            l.level === 'ERROR' ? 'text-red-500' : l.level === 'WARNING' ? 'text-orange-500' : 'text-cyan-500'
                        )}>{l.level}</span>
                    </div>
                    <div className="flex flex-col">
                        <div className="flex items-center space-x-2 mb-1">
                            <span className="text-[9px] px-2 py-0.5 rounded bg-white/10 text-slate-300 uppercase font-black tracking-widest">
                                {l.module}
                            </span>
                        </div>
                        <span className="text-slate-200 leading-relaxed font-medium">{l.message}</span>
                    </div>
                </div>
            )) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600">
                    <Database className="h-12 w-12 mb-4 opacity-20" />
                    <span className="uppercase font-black tracking-widest text-xs italic">
                        Waiting for laboratory events...
                    </span>
                </div>
            )}
        </div>
    </div>
);

const getReadableActivity = (service: string, _method: string, path: string) => {
    const p = path.toLowerCase();
    if (service === 'asr') {
        if (p.includes('transcribe')) return 'Uploaded Audio for Transcription';
        if (p.includes('status')) return 'Checked Transcription Status';
        if (p.includes('export-srt')) return 'Exported Subtitle Data';
        return `Requested ASR Service`;
    } else if (service === 'tts') {
        if (p.includes('synthesize')) return 'Synthesized Text into Audio';
        if (p.includes('status')) return 'Checked Synthesis Status';
        return `Requested TTS Service`;
    }
    return `Requested ${service.toUpperCase()}`;
};

const UserTrackingView = ({ data }: { data: UserTrackingData | null }) => (
    <div className="space-y-6 text-left">
        {/* Window label */}
        <div className="flex items-center space-x-2 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
            <Clock className="h-3.5 w-3.5" />
            <span>Active window: Last {data?.window_hours ?? 1} hour</span>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Total Active */}
            <div className="bg-slate-900 rounded-3xl p-6 text-white relative overflow-hidden">
                <Zap className="absolute -right-4 -bottom-4 h-24 w-24 opacity-5" />
                <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2.5 bg-white/10 rounded-xl">
                        <Users className="h-5 w-5 text-white" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Active Users</p>
                </div>
                <p className="text-4xl font-black tabular-nums">{data?.total_active || 0}</p>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-2">Last {data?.window_hours ?? 1} hour</p>
            </div>

            {/* ASR Users */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2.5 bg-arclogi-primary/5 rounded-xl">
                        <Mic className="h-5 w-5 text-arclogi-primary" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ASR Users</p>
                </div>
                <p className="text-3xl font-black text-gray-900 tabular-nums mb-3">{(data?.asr_anonymous || 0) + (data?.asr_registered || 0)}</p>
                <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1.5">
                        <UserCheck className="h-3 w-3 text-green-500" />
                        <span className="text-[9px] font-bold text-slate-500">{data?.asr_registered || 0} Registered</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                        <UserX className="h-3 w-3 text-slate-400" />
                        <span className="text-[9px] font-bold text-slate-500">{data?.asr_anonymous || 0} Anonymous</span>
                    </div>
                </div>
            </div>

            {/* TTS Users */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2.5 bg-arclogi-secondary/5 rounded-xl">
                        <Volume2 className="h-5 w-5 text-arclogi-secondary" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">TTS Users</p>
                </div>
                <p className="text-3xl font-black text-gray-900 tabular-nums mb-3">{(data?.tts_anonymous || 0) + (data?.tts_registered || 0)}</p>
                <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1.5">
                        <UserCheck className="h-3 w-3 text-green-500" />
                        <span className="text-[9px] font-bold text-slate-500">{data?.tts_registered || 0} Registered</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                        <UserX className="h-3 w-3 text-slate-400" />
                        <span className="text-[9px] font-bold text-slate-500">{data?.tts_anonymous || 0} Anonymous</span>
                    </div>
                </div>
            </div>
        </div>

        {/* All-Time Totals */}
        {data?.total_stats && (
            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 lg:p-8 shadow-sm">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center">
                    <Database className="h-4 w-4 mr-2" /> All-Time Request Totals
                </h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: 'ASR · Registered', value: data.total_stats.asr_registered_total, icon: <UserCheck className="h-4 w-4 text-green-500" /> },
                        { label: 'ASR · Anonymous', value: data.total_stats.asr_anonymous_total, icon: <UserX className="h-4 w-4 text-slate-400" /> },
                        { label: 'TTS · Registered', value: data.total_stats.tts_registered_total, icon: <UserCheck className="h-4 w-4 text-green-500" /> },
                        { label: 'TTS · Anonymous', value: data.total_stats.tts_anonymous_total, icon: <UserX className="h-4 w-4 text-slate-400" /> },
                    ].map((stat, i) => (
                        <div key={i} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <div className="flex items-center space-x-2 mb-2">{stat.icon}<p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p></div>
                            <p className="text-2xl font-black text-gray-900 tabular-nums">{stat.value}</p>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {/* Activity Timeline */}

        <div className="bg-white border border-slate-100 rounded-[2.5rem] p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center">
                    <Clock className="h-4 w-4 mr-2" /> Recent Activity
                </h3>
                <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Live Feed</span>
                </div>
            </div>
            <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
                {(data?.recent_activity || []).length > 0 ? (data?.recent_activity || []).map((activity, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:bg-white hover:border-slate-200 transition-all">
                        <div className="flex items-center space-x-4">
                            <div className={clsx(
                                "p-2 rounded-xl",
                                activity.service === 'asr' ? "bg-arclogi-primary/10" : "bg-purple-50"
                            )}>
                                {activity.service === 'asr' 
                                    ? <Mic className="h-4 w-4 text-arclogi-primary" /> 
                                    : <Volume2 className="h-4 w-4 text-purple-500" />
                                }
                            </div>
                            <div>
                                <div className="flex items-center space-x-2">
                                    <p className="text-xs font-black text-gray-900">{activity.user_email}</p>
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded-md text-[8px] font-black uppercase",
                                        activity.is_anonymous ? "bg-slate-100 text-slate-400" : "bg-green-50 text-green-600"
                                    )}>
                                        {activity.is_anonymous ? "Anonymous" : "Registered"}
                                    </span>
                                </div>
                                <p className="text-[10px] font-bold text-slate-500 tracking-wide mt-1">
                                    {getReadableActivity(activity.service, activity.method, activity.path)}
                                </p>
                            </div>
                        </div>
                        <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest shrink-0 ml-4">
                            {activity.timestamp}
                        </span>
                    </div>
                )) : (
                    <div className="py-16 text-center border-2 border-dashed border-slate-100 rounded-[2rem]">
                        <Eye className="h-10 w-10 text-slate-200 mx-auto mb-4" />
                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest italic">No recent activity recorded.</p>
                        <p className="text-[9px] text-slate-300 mt-1">Activity will appear here when users interact with ASR/TTS engines.</p>
                    </div>
                )}
            </div>
        </div>
    </div>
);

const Admin = () => {
  const [activeView, setActiveView] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [telemetry, setTelemetry] = useState<TelemetryStats[]>([]);
  const [currentStats, setCurrentStats] = useState<TelemetryStats | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [asrModels, setAsrModels] = useState<AsrModel[]>([]);
  const [ttsModels, setTtsModels] = useState<TtsModel[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [trainingJobs, setTrainingJobs] = useState<TrainingJob[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [userTracking, setUserTracking] = useState<UserTrackingData | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState("staff");
  const [createdUserQR, setCreatedUserQR] = useState<string | null>(null);
  const [createdUserSecret, setCreatedUserSecret] = useState<string | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const retryCount = useRef(0);

  const token = localStorage.getItem('arclogi_token');
  const [userRole, setUserRole] = useState(localStorage.getItem('arclogi_role') || 'user');

  const sidebarConfig = [
    { id: 'dashboard', label: 'Telemetry', roles: ['super_admin', 'model_trainer', 'researcher', 'staff'] },
    { id: 'users', label: 'Personnel', roles: ['super_admin', 'researcher'] },
    { id: 'tracking', label: 'User Tracking', roles: ['super_admin', 'researcher', 'staff'] },
    { id: 'mlops', label: 'MLOps Center', roles: ['super_admin', 'model_trainer', 'researcher'] },
    { id: 'asr', label: 'ASR Engine', roles: ['super_admin', 'model_trainer', 'researcher'] },
    { id: 'tts', label: 'TTS Engine', roles: ['super_admin', 'model_trainer', 'researcher'] },
    { id: 'analytics', label: 'Analytics', roles: ['super_admin', 'model_trainer', 'researcher', 'staff'] },
    { id: 'logs', label: 'System Logs', roles: ['super_admin', 'researcher', 'staff'] },
    { id: 'security', label: 'Security', roles: ['super_admin', 'researcher', 'staff'] },
    { id: 'settings', label: 'System', roles: ['super_admin', 'researcher', 'staff'] },
  ];

  const sidebarWithIcons = sidebarConfig.map(item => {
    const icons: Record<string, LucideIcon> = {
      dashboard: Activity, users: Users, tracking: Eye, mlops: BrainCircuit,
      asr: Mic, tts: Volume2, analytics: BarChart3,
      logs: Terminal, security: Shield, settings: Settings
    };
    return { ...item, icon: icons[item.id] };
  });

  const allowedSidebarItems = sidebarWithIcons.filter(item => item.roles.includes(userRole));

  const handleLogout = React.useCallback(() => {
    localStorage.removeItem('arclogi_token');
    localStorage.removeItem('arclogi_role');
    window.location.href = '/login';
  }, []);

  const fetchData = React.useCallback(async () => {
    if (!token) return;
    const config = { headers: { Authorization: `Bearer ${token}` } };
    
    const safeFetch = async (url: string, requiredRoles: string[]) => {
        if (!requiredRoles.includes(userRole)) return null;
        try {
            const res = await axios.get(url, config);
            return res.data;
        } catch (e) {
            if (axios.isAxiosError(e) && e.response?.status === 401) handleLogout();
            console.error(`API Error [${url}]:`, e);
            return null;
        }
    };

    try {
      const [u, asr, tts, train, an, s, l, sl, ds, ut] = await Promise.all([
        safeFetch(`${API_BASE_URL}/admin/users`, ['super_admin', 'researcher']),
        safeFetch(`${API_BASE_URL}/admin/models/asr`, ['super_admin', 'model_trainer', 'researcher']),
        safeFetch(`${API_BASE_URL}/admin/models/tts`, ['super_admin', 'model_trainer', 'researcher']),
        safeFetch(`${API_BASE_URL}/training/jobs`, ['super_admin', 'model_trainer', 'researcher']),
        safeFetch(`${API_BASE_URL}/admin/analytics`, ['super_admin', 'model_trainer', 'researcher', 'staff']),
        safeFetch(`${API_BASE_URL}/admin/settings`, ['super_admin', 'researcher', 'staff']),
        safeFetch(`${API_BASE_URL}/admin/audit-logs`, ['super_admin', 'researcher', 'staff']),
        safeFetch(`${API_BASE_URL}/admin/system-logs`, ['super_admin', 'researcher', 'staff']),
        safeFetch(`${API_BASE_URL}/mlops/datasets`, ['super_admin', 'model_trainer', 'researcher']),
        safeFetch(`${API_BASE_URL}/admin/user-tracking`, ['super_admin', 'researcher', 'staff']),
      ]);

      if (u) setUsers(Array.isArray(u) ? u : []);
      if (asr) setAsrModels(Array.isArray(asr) ? asr : []);
      if (tts) setTtsModels(Array.isArray(tts) ? tts : []);
      if (train) setTrainingJobs(Array.isArray(train) ? train : []);
      if (an) setAnalytics(an);
      if (s) setSettings(s);
      if (l) setAuditLogs(Array.isArray(l) ? l : []);
      if (sl) setSystemLogs(Array.isArray(sl) ? sl : []);
      if (ds) setDatasets(Array.isArray(ds) ? ds : []);
      if (ut) setUserTracking(ut);
    } catch (err) {
      console.error("Critical batch fetch failure", err);
    }
  }, [token, handleLogout, userRole]);

  useEffect(() => {
    if (!token) {
        window.location.href = '/login';
        return;
    }

    const verifyRole = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUserRole(res.data.role);
            localStorage.setItem('arclogi_role', res.data.role);
        } catch (err) {
            console.error("Role verification failed", err);
            if (axios.isAxiosError(err) && err.response?.status === 401) handleLogout();
        } finally {
            setLoading(false);
        }
    };
    verifyRole();

    const connect = () => {
        if (!token) return;
        if (ws.current) {
            ws.current.onclose = null;
            ws.current.close();
        }

        ws.current = new WebSocket(WS_TELEMETRY_URL);
        
        ws.current.onopen = () => {
            console.log("WS: Physical link established. Handshake initiated.");
            setIsConnected(true);
            retryCount.current = 0;
            if (ws.current && ws.current.readyState === WebSocket.OPEN) {
                ws.current.send(JSON.stringify({ type: "AUTH", token }));
            }
        };

        ws.current.onmessage = (e: MessageEvent) => {
            try {
                const msg = JSON.parse(e.data) as { type: string, data: TelemetryStats };
                if (msg.type === "TELEMETRY") {
                    setCurrentStats(msg.data);
                    setTelemetry(prev => [...prev, msg.data].slice(-30));
                }
            } catch (err) { console.error("WS Parse Error", err); }
        };

        ws.current.onclose = (e: CloseEvent) => {
            setIsConnected(false);
            console.warn(`WS: Link severed (Code: ${e.code}). Attempting re-sync...`);
            const delay = Math.min(1000 * Math.pow(2, retryCount.current), 10000);
            retryCount.current++;
            setTimeout(connect, delay);
        };
    };

    connect();
    
    const sync = async () => {
        await fetchData();
    };
    sync();

    const interval = setInterval(() => {
        sync();
    }, 30000); // Reduced from 5s to 30s — telemetry is via WebSocket, bulk data doesn't need 5s polling

    return () => {
        if (ws.current) ws.current.close();
        clearInterval(interval);
    };
  }, [token, fetchData, handleLogout]);

  if (loading) {
    return (
      <div className="h-[100dvh] bg-[#FDFDFF] flex flex-col items-center justify-center p-8 text-center">
        <NeuralGrid />
        <Loader2 className="h-12 w-12 text-arclogi-primary animate-spin mb-4" />
        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Verifying Clearance...</p>
      </div>
    );
  }

  if (userRole === 'user') {
    return (
      <div className="h-[100dvh] bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
        <NeuralGrid />
        <div className="z-50 bg-white/5 backdrop-blur-2xl p-12 rounded-[3rem] border border-white/10 shadow-2xl max-w-md">
          <ShieldAlert className="h-20 w-20 text-red-500 mx-auto mb-6 animate-pulse" />
          <h1 className="text-3xl font-black text-white italic tracking-tighter mb-4">COMMAND DECK RESTRICTED</h1>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-8 leading-relaxed">
            Unauthorized for this position. The Command Deck is restricted to authorized personnel. Standard identities can access core services via the main dashboard.
          </p>
          <button 
            onClick={() => window.location.href = '/'}
            className="w-full py-4 bg-white text-slate-900 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-200 transition-all"
          >
            Return to Core
          </button>
        </div>
      </div>
    );
  }

  const handleToggleSetting = async (key: string) => {
    if (!token || !settings) return;
    const newValue = !settings[key];
    try {
      await axios.post(
        `${API_BASE_URL}/admin/settings/update`,
        { key, value: newValue },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSettings({ ...settings, [key]: newValue });
      fetchData();
    } catch (err) {
      console.error("Failed to update setting", err);
    }
  };

  const handleToggleUser = async (userId: number) => {
    if (!token) return;
    try {
      await axios.post(`${API_BASE_URL}/admin/users/${userId}/toggle`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchData();
    } catch (err) { console.error("Toggle failed", err); }
  };

  const handleDeleteUser = async (userId: number) => {
    if (!token) return;
    if (!window.confirm("Purge this identity from the laboratory registry?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchData();
    } catch (err) { console.error("Purge failed", err); }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await axios.post(`${API_BASE_URL}/admin/users`, {
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      if (res.data.qr_code) {
        setCreatedUserQR(res.data.qr_code);
        setCreatedUserSecret(res.data.manual_secret);
      } else {
        setIsCreatingUser(false);
        setNewUserEmail("");
        setNewUserPassword("");
        fetchData();
      }
    } catch (err) { 
        if (axios.isAxiosError(err)) alert(err.response?.data?.detail || "Establishment failed.");
    }
  };

  const handleChangeRole = async (userId: number, role: string) => {
    if (!token) return;
    try {
      await axios.post(`${API_BASE_URL}/admin/users/${userId}/role?role=${role}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchData();
    } catch (err) { console.error("Role update failed", err); }
  };

  const handleStartTraining = async (type: string, path: string, epochs: number, extra: Record<string, unknown> = {}) => {
    if (!token) return;
    try {
        await axios.post(`${API_BASE_URL}/training/start`, {
            model_type: type,
            dataset_path: path,
            epochs: epochs,
            ...extra
        }, { headers: { Authorization: `Bearer ${token}` } });
        fetchData();
    } catch (err) { console.error("Training start failed", err); }
  };

  const handleStopTraining = async (jobId: string) => {
    if (!token) return;
    try {
        await axios.post(`${API_BASE_URL}/training/stop/${jobId}`, {}, {
            headers: { Authorization: `Bearer ${token}` }
        });
        fetchData();
    } catch (err) { console.error("Training stop failed", err); }
  };

  const vramDisplay = currentStats?.vram_usage 
    ? (currentStats.vram_usage / 1024).toFixed(1) 
    : "0.0";

  return (
    <PageTransition>
      <div className="h-[100dvh] bg-[#FDFDFF] flex flex-col lg:flex-row overflow-hidden pt-28">
        <NeuralGrid />
        
        {/* Mobile Sidebar Overlay (Drawer) */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] lg:hidden"
              />
              <motion.aside 
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed left-0 top-0 bottom-0 w-[280px] bg-white z-[70] lg:hidden flex flex-col shadow-2xl p-6"
              >
                <div className="mb-10 px-2 flex justify-between items-start">
                  <div>
                    <h2 className="text-2xl font-black text-gray-900 italic tracking-tighter">COMMAND DECK</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Gunj <span className="text-cyan-500">·</span> Neural Governance</p>
                  </div>
                  <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-slate-900 transition-colors">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="flex-grow space-y-1.5 overflow-y-auto custom-scrollbar pr-2">
                  {allowedSidebarItems.map(item => (
                    <SidebarItem 
                      key={item.id}
                      icon={item.icon} 
                      label={item.label} 
                      id={item.id} 
                      active={activeView === item.id} 
                      onClick={(id) => {
                        setActiveView(id);
                        setIsMobileMenuOpen(false);
                      }} 
                    />
                  ))}
                </nav>

                <button 
                  onClick={handleLogout}
                  className="mt-6 flex items-center space-x-3 px-6 py-4 text-red-500 hover:bg-red-50 rounded-2xl transition-all font-bold text-xs uppercase tracking-widest border border-red-50"
                >
                  <LogOut className="h-5 w-5" />
                  <span>Terminate Session</span>
                </button>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <aside className="hidden lg:flex w-80 border-r border-slate-100 bg-white/90 backdrop-blur-xl p-6 flex-col z-40 fixed left-0 top-28 bottom-0">
          <div className="mb-8 px-2 text-left">
            <h2 className="text-2xl font-black text-gray-900 italic tracking-tighter">COMMAND DECK</h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 text-left">Gunj <span className="text-cyan-500">·</span> Neural Governance</p>
          </div>

          <nav className="flex-grow space-y-1 overflow-y-auto custom-scrollbar">
            {allowedSidebarItems.map(item => (
              <SidebarItem 
                key={item.id}
                icon={item.icon} 
                label={item.label} 
                id={item.id} 
                active={activeView === item.id} 
                onClick={setActiveView} 
              />
            ))}
          </nav>

          <button 
            onClick={handleLogout}
            className="mt-6 flex items-center space-x-3 px-6 py-3 text-red-500 hover:bg-red-50 rounded-2xl transition-all font-bold text-xs uppercase tracking-widest"
          >
            <LogOut className="h-5 w-5" />
            <span>Terminate Session</span>
          </button>
        </aside>

        <main className="flex-grow px-4 md:px-6 py-8 lg:px-8 lg:py-10 overflow-y-auto z-30 lg:ml-80 text-left">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-8">
            <div className="w-full md:w-auto flex flex-col space-y-4">
              <div className="flex items-center justify-between lg:hidden">
                <div className="text-left">
                  <p className="text-[10px] font-black text-arclogi-primary uppercase tracking-[0.3em] mb-1">Sector Control</p>
                  <h2 className="text-xl font-black text-gray-900 italic tracking-tighter">COMMAND DECK</h2>
                </div>
                <button 
                  onClick={() => setIsMobileMenuOpen(true)}
                  className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-900 shadow-sm hover:border-arclogi-primary transition-all flex items-center space-x-2 group"
                >
                  <Menu className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-widest px-1">Menu</span>
                </button>
              </div>
              <div>
                <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-gray-900 capitalize text-left">{activeView === 'mlops' ? 'MLOps Center' : activeView.replace('_', ' ')}</h1>
                <div className={`inline-flex items-center px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] mt-3 ${isConnected ? 'bg-cyan-50 text-cyan-600' : 'bg-orange-50 text-orange-600'}`}>
                    <div className={`w-1.5 h-1.5 rounded-full mr-2 ${isConnected ? 'bg-cyan-500 animate-pulse' : 'bg-orange-500'}`} />
                    {isConnected ? (window.innerWidth < 640 ? 'Neural Active' : 'Neural Link Active') : 'Offline'}
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:flex lg:flex-row gap-4 w-full lg:w-auto">
              <div className="bg-white border border-slate-100 p-5 lg:p-4 rounded-[2rem] shadow-sm flex items-center space-x-4 lg:space-x-3 shrink-0">
                <div className="p-3 lg:p-2 bg-slate-50 rounded-xl"><Cpu className="h-5 w-5 lg:h-4 lg:w-4 text-slate-400" /></div>
                <div>
                  <p className="text-[10px] lg:text-[9px] font-bold text-slate-400 uppercase text-left tracking-widest">Process Load</p>
                  <p className="text-lg lg:text-xs font-black text-gray-700 text-left">{(currentStats?.cpu_usage || 0).toFixed(1)}%</p>
                </div>
              </div>
              <div className="bg-white border border-slate-100 p-5 lg:p-4 rounded-[2rem] shadow-sm flex items-center space-x-4 lg:space-x-3 shrink-0">
                <div className="p-3 lg:p-2 bg-slate-50 rounded-xl"><Server className="h-5 w-5 lg:h-4 lg:w-4 text-slate-400" /></div>
                <div>
                  <p className="text-[10px] lg:text-[9px] font-bold text-slate-400 uppercase text-left tracking-widest">VRAM Usage</p>
                  <p className="text-lg lg:text-xs font-black text-gray-700 text-left">{vramDisplay} GB</p>
                </div>
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeView === 'dashboard' && <DashboardStats telemetry={telemetry} stats={currentStats} />}
              {activeView === 'users' && (
                <>
                  <UserManagement 
                    users={users} 
                    onToggle={handleToggleUser} 
                    onRoleChange={handleChangeRole} 
                    onDelete={handleDeleteUser}
                    onCreateClick={() => setIsCreatingUser(true)}
                  />
                  {isCreatingUser && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl border border-slate-100"
                      >
                        {!createdUserQR ? (
                          <>
                            <h3 className="text-xl font-black text-gray-900 italic tracking-tighter mb-6">ESTABLISH IDENTITY</h3>
                            <form onSubmit={handleCreateUser} className="space-y-4">
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-1 text-left">Laboratory Email</label>
                                <input 
                                  type="email" required value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)}
                                  className="w-full px-6 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-arclogi-primary"
                                  placeholder="researcher@arclogi.com"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-1 text-left">Access Key</label>
                                <input 
                                  type="password" required value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)}
                                  className="w-full px-6 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-arclogi-primary"
                                  placeholder="••••••••"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-1 text-left">Clearance Level</label>
                                <select 
                                  value={newUserRole} onChange={e => setNewUserRole(e.target.value)}
                                  className="w-full px-6 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold focus:outline-none"
                                >
                                  <option value="staff">Staff</option>
                                  <option value="researcher">Researcher</option>
                                  <option value="model_trainer">Model Trainer</option>
                                  <option value="super_admin">Super Admin</option>
                                  <option value="user">User</option>
                                </select>
                              </div>
                              <div className="flex space-x-3 pt-4">
                                <button 
                                  type="button" onClick={() => setIsCreatingUser(false)}
                                  className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-200 transition-all"
                                >
                                  Abort
                                </button>
                                <button 
                                  type="submit"
                                  className="flex-2 py-4 bg-arclogi-primary text-white rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-cyan-600 transition-all shadow-lg shadow-arclogi-primary/20"
                                >
                                  Commit Identity
                                </button>
                              </div>
                            </form>
                          </>
                        ) : (
                          <div className="text-center">
                            <h3 className="text-xl font-black text-gray-900 italic tracking-tighter mb-4 text-center">AUTHENTICATION ESTABLISHED</h3>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-6">Identity: {newUserEmail}</p>
                            <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-inner inline-block mb-6">
                              <img src={createdUserQR} alt="2FA QR" className="w-48 h-48" />
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Manual Verification Key</p>
                            <p className="text-xs font-mono bg-slate-50 p-3 rounded-xl border border-slate-100 mb-8 select-all">{createdUserSecret}</p>
                            <button 
                              onClick={() => {
                                setIsCreatingUser(false);
                                setCreatedUserQR(null);
                                setCreatedUserSecret(null);
                                setNewUserEmail("");
                                setNewUserPassword("");
                                fetchData();
                              }}
                              className="w-full py-4 bg-gray-900 text-white rounded-xl font-black uppercase tracking-widest text-xs hover:bg-arclogi-primary transition-all shadow-xl"
                            >
                              Complete Sequence
                            </button>
                          </div>
                        )}
                      </motion.div>
                    </div>
                  )}
                </>
              )}
              {activeView === 'mlops' && <MLOpsCenter datasets={datasets} jobs={trainingJobs} onStart={handleStartTraining} onStop={handleStopTraining} fetchData={fetchData} />}
              {activeView === 'asr' && <ModelManagement type="asr" models={asrModels} settings={settings} />}
              {activeView === 'tts' && <ModelManagement type="tts" models={ttsModels} settings={settings} />}
              {activeView === 'tracking' && <UserTrackingView data={userTracking} />}
              {activeView === 'analytics' && <AnalyticsView analytics={analytics} />}
              {activeView === 'logs' && <SystemLogsView logs={systemLogs} />}
              {activeView === 'security' && <SecurityControls settings={settings} onToggle={handleToggleSetting} logs={auditLogs} />}
              {activeView === 'settings' && <SystemSettingsView settings={settings} onToggle={handleToggleSetting} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </PageTransition>
  );
};

export default Admin;
