import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Activity, Users, Mic, Volume2, BarChart3, Shield, Settings,
  LogOut, Search, Plus, Trash2, Loader2, CheckCircle2,
  Cpu, Server, ShieldAlert, ShieldCheck, Database,
  Terminal, BrainCircuit, Play, Archive, RotateCcw, Download,
  Menu, X, Eye, Clock, Lock, Unlock, Wallet, CheckCheck, XCircle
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
      "w-full flex items-center gap-3 pl-4 pr-3 py-2.5 border-l-2 transition-colors duration-150 text-left group",
      active
        ? "border-arclogi-primary bg-[#edf5ff] text-arclogi-primary"
        : "border-transparent text-[#525252] hover:bg-[#f4f4f4] hover:text-[#161616]"
    )}
  >
    <Icon
      strokeWidth={1.75}
      className={clsx(
        "h-[18px] w-[18px] flex-shrink-0 transition-colors",
        active ? "text-arclogi-primary" : "text-[#6f6f6f] group-hover:text-[#161616]"
      )}
    />
    <span className="text-xs font-semibold uppercase tracking-widest">{label}</span>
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

const MLOpsTab = ({ id, label, hint, icon: Icon, activeTab, setActiveTab }: { id:string, label: string, hint: string, icon: LucideIcon, activeTab: string, setActiveTab: (id: string) => void }) => (
    <button
        onClick={() => setActiveTab(id)}
        className={clsx(
            "relative flex items-center gap-3 px-5 py-3 transition-colors text-left flex-shrink-0",
            activeTab === id
                ? "bg-white text-[#161616]"
                : "text-[#525252] hover:text-[#161616] hover:bg-[#fafafa]"
        )}
    >
        <span className={clsx(
            "flex h-8 w-8 items-center justify-center transition-colors flex-shrink-0",
            activeTab === id ? "bg-[#161616] text-white" : "bg-[#e0e0e0] text-[#525252]"
        )}>
            <Icon strokeWidth={1.75} className="h-4 w-4" />
        </span>
        <span className="flex flex-col leading-tight">
            <span className="text-xs font-semibold uppercase tracking-widest">{label}</span>
            <span className="text-[10px] font-mono uppercase tracking-[0.32px] text-[#8d8d8d]">{hint}</span>
        </span>
        {activeTab === id && (
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-arclogi-primary" />
        )}
    </button>
);

const MLOpsCenter = ({ datasets, jobs, onStart, onStop, fetchData }: { datasets: Dataset[], jobs: TrainingJob[], onStart: (t: string, p: string, e: number, extra: Record<string, unknown>) => void, onStop: (id: string) => void, fetchData: () => void }) => {

    const [activeTab, setActiveTab] = useState('datasets');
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
            const timer = window.setTimeout(() => setDatasetPath(datasets[0].path), 0);
            return () => window.clearTimeout(timer);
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
        const timer = window.setTimeout(() => {
            void fetchVersions();
        }, 0);
        return () => window.clearTimeout(timer);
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
        } catch { return []; }
    };

    const trainingCount = jobs.filter(j => j.status === 'training').length;
    const completedCount = jobs.filter(j => j.status === 'completed').length;
    const failedCount = jobs.filter(j => j.status === 'failed' || j.status === 'stopped').length;

    return (
        <div className="space-y-px">
            {/* Status header strip */}
            <div className="border border-[#e0e0e0] bg-white">
                <div className="flex flex-wrap items-stretch">
                    <div className="flex items-center gap-3 px-5 py-4 border-r border-[#e0e0e0] bg-white text-[#161616] flex-1 min-w-[260px]">
                        <span className="flex h-9 w-9 items-center justify-center bg-arclogi-primary">
                            <BrainCircuit className="h-5 w-5 text-white" />
                        </span>
                        <div>
                            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">
                                Operations bay
                            </div>
                            <div className="text-base font-semibold tracking-normal text-[#161616]">
                                MLOps Center
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-1 divide-x divide-[#e0e0e0] min-w-0 overflow-x-auto no-scrollbar">
                        <div className="px-5 py-4 min-w-[120px]">
                            <div className="carbon-label">Datasets</div>
                            <div className="font-mono text-xl tabular-nums text-[#161616] mt-0.5">{datasets.length}</div>
                        </div>
                        <div className="px-5 py-4 min-w-[120px]">
                            <div className="carbon-label">Training</div>
                            <div className={clsx(
                                "font-mono text-xl tabular-nums mt-0.5",
                                trainingCount > 0 ? "text-arclogi-primary" : "text-[#161616]"
                            )}>
                                {trainingCount}
                            </div>
                        </div>
                        <div className="px-5 py-4 min-w-[120px]">
                            <div className="carbon-label">Completed</div>
                            <div className="font-mono text-xl tabular-nums text-[#0e6027] mt-0.5">{completedCount}</div>
                        </div>
                        <div className="px-5 py-4 min-w-[120px]">
                            <div className="carbon-label">Stopped/failed</div>
                            <div className="font-mono text-xl tabular-nums text-[#a26500] mt-0.5">{failedCount}</div>
                        </div>
                    </div>
                </div>
                {/* Tab strip */}
                <div className="flex border-t border-[#e0e0e0] bg-[#fafafa] overflow-x-auto no-scrollbar">
                    <MLOpsTab id="datasets" label="Datasets" hint="Sources" icon={Database} activeTab={activeTab} setActiveTab={setActiveTab} />
                    <MLOpsTab id="workbench" label="Workbench" hint="Configure & launch" icon={Play} activeTab={activeTab} setActiveTab={setActiveTab} />
                    <MLOpsTab id="monitoring" label="Monitoring" hint="Live telemetry" icon={Activity} activeTab={activeTab} setActiveTab={setActiveTab} />
                    <MLOpsTab id="registry" label="Registry" hint="Model versions" icon={Archive} activeTab={activeTab} setActiveTab={setActiveTab} />
                </div>
            </div>

            <div className="pt-6 space-y-6">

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
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0] text-left">
                            {/* Configuration column (wider) */}
                            <div className="lg:col-span-2 bg-white text-left">
                                <div className="px-6 lg:px-8 pt-6 lg:pt-8 pb-4 border-b border-[#e0e0e0]">
                                    <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                                        <Play className="h-3 w-3" /> Workbench
                                    </div>
                                    <h3 className="carbon-heading text-xl">Training configuration</h3>
                                    <p className="text-sm text-[#525252] mt-1">Compose a sequence and launch into the Monitoring queue.</p>
                                </div>

                                {/* Section: Architecture & Data */}
                                <div className="px-6 lg:px-8 py-6 border-b border-[#e0e0e0]">
                                    <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252] mb-4">
                                        01 · Architecture &amp; Data
                                    </div>
                                    <div className="space-y-5">
                                        <div>
                                            <label className="carbon-label mb-2 block">Target architecture</label>
                                            <div className="grid grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                                                {['asr', 'tts'].map(t => (
                                                    <button
                                                        key={t}
                                                        onClick={() => setModelType(t)}
                                                        className={clsx(
                                                            "flex items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-widest transition-colors",
                                                            modelType === t ? "bg-[#161616] text-white" : "bg-white text-[#6f6f6f] hover:bg-[#f4f4f4] hover:text-[#161616]"
                                                        )}
                                                    >
                                                        {t === 'asr' ? <Mic className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                                                        {t.toUpperCase()}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="mlops-dataset" className="carbon-label mb-2 block">Dataset source</label>
                                            <select
                                                id="mlops-dataset"
                                                value={datasetPath}
                                                onChange={(e) => setDatasetPath(e.target.value)}
                                                className="carbon-input text-xs font-semibold"
                                            >
                                                {datasets.map((d, i) => (
                                                    <option key={i} value={d.path}>{d.name}</option>
                                                ))}
                                                {datasets.length === 0 && <option value="">No datasets available</option>}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* Section: Hyperparameters */}
                                <div className="px-6 lg:px-8 py-6 border-b border-[#e0e0e0]">
                                    <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252] mb-4">
                                        02 · Hyperparameters
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 mb-5">
                                        <div>
                                            <label className="carbon-label mb-2 block">Batch size</label>
                                            <select value={batchSize} onChange={e => setBatchSize(parseInt(e.target.value))} className="carbon-input text-xs font-semibold">
                                                {[1, 2, 4, 8, 16, 32].map(v => <option key={v} value={v}>{v}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="carbon-label mb-2 block">Optimizer</label>
                                            <select value={optimizer} onChange={e => setOptimizer(e.target.value)} className="carbon-input text-xs font-semibold">
                                                <option value="adamw">AdamW</option>
                                                <option value="adam">Adam</option>
                                                <option value="sgd">SGD</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="carbon-label mb-2 block">Learning rate</label>
                                            <select value={learningRate} onChange={e => setLearningRate(parseFloat(e.target.value))} className="carbon-input text-xs font-semibold">
                                                {[0.001, 0.0005, 0.0002, 0.0001, 0.00005].map(v => <option key={v} value={v}>{v}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="carbon-label mb-2 block">Hardware</label>
                                            <select value={device} onChange={e => setDevice(e.target.value)} className="carbon-input text-xs font-semibold">
                                                <option value="auto">Auto detect</option>
                                                <option value="mps">MPS (Metal)</option>
                                                <option value="cuda">CUDA (NVIDIA)</option>
                                                <option value="cpu">CPU only</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label className="carbon-label">Training epochs</label>
                                            <span className="font-mono text-base font-semibold text-[#161616] tabular-nums">{epochs}</span>
                                        </div>
                                        <input
                                            type="range" min="10" max="200" step="10"
                                            value={epochs}
                                            onChange={(e) => setEpochs(parseInt(e.target.value))}
                                            className="w-full h-1 bg-[#e0e0e0] appearance-none cursor-pointer accent-arclogi-primary"
                                        />
                                        <div className="flex justify-between font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d] mt-1">
                                            <span>10</span>
                                            <span>50</span>
                                            <span>100</span>
                                            <span>200</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Section: Launch */}
                                <div className="px-6 lg:px-8 py-6 bg-[#fafafa]">
                                    <div className="flex items-center justify-between flex-wrap gap-3">
                                        <div className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
                                            03 · Stages job to <span className="text-[#161616] font-semibold">Monitoring</span>
                                        </div>
                                        <button
                                            onClick={() => { onStart(modelType, datasetPath, epochs, { batch_size: batchSize, learning_rate: learningRate, optimizer, device }); setActiveTab('monitoring'); }}
                                            disabled={!datasetPath}
                                            className="carbon-button min-w-[260px] justify-between disabled:bg-[#c6c6c6] disabled:cursor-not-allowed"
                                        >
                                            <span className="flex items-center gap-2">
                                                <Play className="h-4 w-4" />
                                                Launch neural sequence
                                            </span>
                                            <span className="font-mono text-[10px] uppercase tracking-widest opacity-80">{modelType}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Sidebar: Sequence summary + Directives */}
                            <div className="bg-[#161616] text-left flex flex-col">
                                <div className="p-6 lg:p-8 border-b border-[#393939]">
                                    <div className="carbon-label text-[#78a9ff] mb-1 inline-flex items-center gap-2">
                                        <Terminal className="h-3 w-3" /> Sequence preview
                                    </div>
                                    <h3 className="text-base font-semibold text-white tracking-normal mb-4">Job manifest</h3>
                                    <dl className="space-y-2.5 font-mono text-[11px]">
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Model</dt>
                                            <dd className="text-white font-semibold uppercase">{modelType}</dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Dataset</dt>
                                            <dd className="text-white truncate max-w-[160px]" title={datasetPath || '—'}>
                                                {datasetPath ? datasetPath.split('/').pop() : '—'}
                                            </dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Batch</dt>
                                            <dd className="text-white tabular-nums">{batchSize}</dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">LR</dt>
                                            <dd className="text-white tabular-nums">{learningRate}</dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Optimizer</dt>
                                            <dd className="text-white uppercase">{optimizer}</dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#262626] pb-2">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Device</dt>
                                            <dd className="text-white uppercase">{device}</dd>
                                        </div>
                                        <div className="flex items-baseline justify-between gap-3">
                                            <dt className="text-[#8d8d8d] uppercase tracking-widest">Epochs</dt>
                                            <dd className="text-arclogi-primary tabular-nums">{epochs}</dd>
                                        </div>
                                    </dl>
                                </div>

                                <div className="p-6 lg:p-8 flex-1 flex flex-col">
                                    <div className="carbon-label text-[#78a9ff] mb-1 inline-flex items-center gap-2">
                                        <ShieldCheck className="h-3 w-3" /> Directives
                                    </div>
                                    <h3 className="text-base font-semibold text-white tracking-normal mb-4">Pre-launch checklist</h3>
                                    <ul className="space-y-3 text-sm text-[#c6c6c6] leading-relaxed flex-1">
                                        <li className="flex gap-3">
                                            <span className="text-arclogi-primary font-mono text-xs mt-1">01</span>
                                            <span>Ensure dataset integrity before launch.</span>
                                        </li>
                                        <li className="flex gap-3">
                                            <span className="text-arclogi-primary font-mono text-xs mt-1">02</span>
                                            <span>MPS acceleration preferred for 16 GB deployments.</span>
                                        </li>
                                        <li className="flex gap-3">
                                            <span className="text-arclogi-primary font-mono text-xs mt-1">03</span>
                                            <span>Batch size &gt; 16 may cause VRAM overflow.</span>
                                        </li>
                                        <li className="flex gap-3">
                                            <span className="text-arclogi-primary font-mono text-xs mt-1">04</span>
                                            <span>Weights are staged in Registry on completion.</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'monitoring' && (
                        <div className="space-y-px bg-[#e0e0e0] border border-[#e0e0e0]">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[#e0e0e0]">
                                <div className="lg:col-span-2 bg-[#161616] p-6 lg:p-8 text-white text-left h-[400px] flex flex-col">
                                    <div className="mb-5">
                                        <div className="carbon-label text-[#78a9ff] mb-1 inline-flex items-center gap-2">
                                            <Terminal className="h-3 w-3" /> Training telemetry
                                        </div>
                                        <h3 className="text-xl font-normal text-white tracking-normal">Live log stream</h3>
                                    </div>
                                    <div className="flex-grow bg-[#0c0c0c] border border-[#262626] p-4 overflow-y-auto font-mono text-[11px] custom-scrollbar space-y-1">
                                        {selectedJob ? (
                                            logs.length > 0
                                                ? logs.map((l, i) => <div key={i} className="text-[#42be65]">{l}</div>)
                                                : <span className="text-[#6f6f6f]">Waiting for log stream…</span>
                                        ) : (
                                            <span className="text-[#6f6f6f]">Select an active job below to view telemetry.</span>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-white p-6 lg:p-8 flex flex-col items-center justify-center text-center">
                                    <div className="w-14 h-14 bg-[#edf5ff] flex items-center justify-center mb-4">
                                        <Activity className="h-7 w-7 text-arclogi-primary animate-pulse" />
                                    </div>
                                    <div className="carbon-label text-arclogi-primary mb-1">Live observation</div>
                                    <h4 className="carbon-heading text-base mb-2">Real-time stream</h4>
                                    <p className="text-sm text-[#525252] max-w-[220px] leading-relaxed">
                                        Monitoring neural convergence via Redis streams.
                                    </p>
                                </div>
                            </div>

                            <div className="bg-[#161616] p-6 lg:p-8 text-white text-left">
                                <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
                                    <div>
                                        <div className="carbon-label text-[#78a9ff] mb-1">Process queue</div>
                                        <h3 className="text-xl font-normal text-white tracking-normal">Active sequences</h3>
                                    </div>
                                    <span className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#8d8d8d]">
                                        {jobs.length} process{jobs.length === 1 ? '' : 'es'}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-px bg-[#262626] border border-[#262626]">
                                    {jobs.map((job, i) => (
                                        <div
                                            key={i}
                                            onClick={() => setSelectedJob(job.id)}
                                            className={clsx(
                                                "border-l-2 p-5 cursor-pointer transition-colors flex flex-col",
                                                selectedJob === job.id
                                                    ? "border-arclogi-primary bg-[#1f1f1f]"
                                                    : "border-transparent bg-[#161616] hover:bg-[#1f1f1f]"
                                            )}
                                        >
                                            <div className="flex justify-between items-start mb-5">
                                                <div>
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className={clsx(
                                                            "w-1.5 h-1.5",
                                                            job.status === 'training' ? 'bg-[#78a9ff] animate-pulse' : job.status === 'completed' ? 'bg-[#42be65]' : job.status === 'stopped' ? 'bg-[#f1c21b]' : 'bg-[#fa4d56]'
                                                        )} />
                                                        <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d]">{job.status}</span>
                                                    </div>
                                                    <h4 className="text-sm font-semibold uppercase tracking-wide text-white">{job.model_type} sequence</h4>
                                                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#6f6f6f] mt-1">{job.id.split('-')[0]}</p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <div className="text-right">
                                                        <p className="font-mono text-xl font-normal text-white tabular-nums">{job.current_epoch}<span className="text-[#525252]">/{job.total_epochs}</span></p>
                                                        <p className="carbon-label text-[#525252]">Epochs</p>
                                                    </div>
                                                    {job.status === 'training' && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); onStop(job.id); }}
                                                            className="p-2 border border-[#393939] text-[#fa4d56] hover:bg-[#fa4d56] hover:text-white hover:border-[#fa4d56] transition-colors"
                                                            title="Stop training"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {job.status === 'training' && (
                                                <div className="h-28 mb-5 bg-[#0c0c0c] border border-[#262626] p-2">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <LineChart data={getLossData(job)}>
                                                            <Line type="monotone" dataKey="loss" stroke="#0f62fe" strokeWidth={2} dot={false} isAnimationActive={false} />
                                                            <YAxis hide domain={['auto', 'auto']} />
                                                        </LineChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            )}

                                            <div className="mt-auto">
                                                <div className="flex justify-between font-mono text-[10px] uppercase tracking-widest mb-1.5 text-[#8d8d8d] tabular-nums">
                                                    <span>Loss: {job.current_loss || 'N/A'}</span>
                                                    <span>{Math.round((job.current_epoch / job.total_epochs) * 100)}%</span>
                                                </div>
                                                <div className="w-full h-1 bg-[#262626] overflow-hidden">
                                                    <motion.div
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${(job.current_epoch / job.total_epochs) * 100}%` }}
                                                        className={clsx("h-full", job.status === 'failed' ? 'bg-[#fa4d56]' : job.status === 'stopped' ? 'bg-[#f1c21b]' : 'bg-arclogi-primary')}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {jobs.length === 0 && (
                                        <div className="col-span-full py-12 text-center font-mono text-[11px] uppercase tracking-widest text-[#525252] bg-[#161616]">
                                            No neural processes documented.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'registry' && (
                        <div className="space-y-px bg-[#e0e0e0] border border-[#e0e0e0]">
                            <div className="flex flex-wrap gap-3 justify-between items-center bg-white p-4">
                                <div className="flex items-center gap-4">
                                    <label className="carbon-label">Architecture filter</label>
                                    <div className="flex border border-[#e0e0e0]">
                                        {['asr', 'tts'].map(t => (
                                            <button
                                                key={t}
                                                onClick={() => setModelType(t)}
                                                className={clsx(
                                                    "px-4 py-2 text-[11px] font-semibold uppercase tracking-widest transition-colors border-r border-[#e0e0e0] last:border-r-0",
                                                    modelType === t ? "bg-[#161616] text-white" : "bg-white text-[#6f6f6f] hover:bg-[#f4f4f4] hover:text-[#161616]"
                                                )}
                                            >
                                                {t.toUpperCase()}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <button
                                    onClick={handleRollback}
                                    className="inline-flex items-center gap-2 border border-[#a26500] bg-white px-4 py-2 text-[11px] font-semibold text-[#a26500] uppercase tracking-widest hover:bg-[#fff8e1] transition-colors"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    <span>System rollback</span>
                                </button>
                            </div>

                            <div className="space-y-px bg-[#e0e0e0]">
                                {versions.map((v, i) => {
                                    const stripeColor = v.is_active
                                        ? 'border-[#24a148]'
                                        : (v.shadow_percentage ?? 0) > 0
                                            ? 'border-arclogi-primary'
                                            : v.status === 'discarded'
                                                ? 'border-[#a2191f]'
                                                : 'border-[#c6c6c6]';
                                    return (
                                    <div key={i} className={clsx(
                                        "bg-white p-5 lg:p-6 flex items-center justify-between gap-4 flex-wrap hover:bg-[#f4f4f4] transition-colors border-l-2",
                                        stripeColor
                                    )}>
                                        <div className="flex items-center gap-5 flex-1 min-w-0">
                                            <div className={clsx(
                                                "flex h-12 w-12 items-center justify-center flex-shrink-0",
                                                v.is_active ? "bg-[#defbe6] text-[#0e6027]" : "bg-[#f4f4f4] text-[#525252]"
                                            )}>
                                                <BrainCircuit className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h4 className="font-mono text-sm font-semibold text-[#161616] truncate">{v.version_tag}</h4>
                                                    {v.is_active && (
                                                        <span className="border border-[#24a148] bg-[#defbe6] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#0e6027]">
                                                            Production
                                                        </span>
                                                    )}
                                                    {(v.shadow_percentage ?? 0) > 0 && (
                                                        <span className="border border-arclogi-primary bg-[#edf5ff] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-arclogi-primary">
                                                            Shadow {v.shadow_percentage}%
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f] mt-1">
                                                    WER: {v.metrics?.wer || 'N/A'} · Loss: {v.metrics?.loss || 'N/A'} · {new Date(v.created_at).toLocaleDateString()}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 flex-wrap">
                                            <button
                                                onClick={() => handleDownloadArtifact(String(v.id), v.version_tag || 'model')}
                                                className="inline-flex items-center justify-center w-9 h-9 border border-[#c6c6c6] bg-white text-[#525252] hover:border-arclogi-primary hover:text-arclogi-primary transition-colors"
                                                title="Download weights"
                                                aria-label="Download weights"
                                            >
                                                <Download className="h-4 w-4" />
                                            </button>

                                            {!v.is_active && v.status !== 'discarded' && (
                                                <>
                                                    <div className="flex items-center border border-[#c6c6c6] bg-white">
                                                        <input
                                                            type="number"
                                                            min="0" max="100"
                                                            placeholder="%"
                                                            className="w-12 px-2 py-2 bg-transparent font-mono text-[11px] font-semibold text-center text-[#161616] focus:outline-none focus:bg-[#edf5ff]"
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
                                                            className="px-3 py-2 bg-arclogi-primary text-white font-mono text-[10px] font-semibold uppercase tracking-widest hover:bg-[#0353e9] transition-colors"
                                                        >
                                                            Shadow
                                                        </button>
                                                    </div>
                                                    <button
                                                        onClick={() => handleAction(String(v.id), 'promote')}
                                                        className="inline-flex items-center bg-arclogi-primary px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-white hover:bg-[#0353e9] transition-colors"
                                                    >
                                                        Promote to production
                                                    </button>
                                                    <button
                                                        onClick={() => handleAction(String(v.id), 'discard')}
                                                        className="inline-flex items-center justify-center w-9 h-9 border border-transparent text-[#8d8d8d] hover:border-[#da1e28] hover:text-[#da1e28] transition-colors"
                                                        title="Discard"
                                                        aria-label="Discard"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </>
                                            )}
                                            {v.status === 'discarded' && (
                                                <span className="font-mono text-[11px] uppercase tracking-widest text-[#8d8d8d]">
                                                    Discarded from pipeline
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    );
                                })}
                                {versions.length === 0 && (
                                    <div className="py-16 text-center bg-white">
                                        <p className="font-mono text-[11px] uppercase tracking-widest text-[#6f6f6f]">
                                            Registry is empty — launch a training sequence to generate candidates.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </motion.div>
            </AnimatePresence>
            </div>
        </div>
    );
};

const TELEMETRY_TOOLTIP_STYLE = {
  background: '#161616',
  border: '1px solid #393939',
  borderRadius: 0,
  color: '#f4f4f4',
  fontSize: 11,
  padding: '8px 12px',
};

const formatTelemetryTime = (ts: number) => {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const DashboardStats = ({ telemetry, stats }: { telemetry: TelemetryStats[], stats: TelemetryStats | null }) => {
  const cpu = stats?.cpu_usage ?? 0;
  const mem = stats?.memory_usage ?? 0;
  const vram = stats?.vram_usage ?? null;
  const queue = stats?.queue_depth ?? 0;
  const reqRate = stats?.request_rate ?? 0;
  const latency = stats?.avg_latency ?? 0;

  const tiles: { label: string; value: string; sub: string; tone: 'primary' | 'dark' | 'plain' }[] = [
    { label: 'CPU', value: `${cpu.toFixed(0)}%`, sub: 'Process load', tone: cpu > 80 ? 'primary' : 'plain' },
    { label: 'Memory', value: `${mem.toFixed(0)}%`, sub: 'System RAM', tone: 'plain' },
    { label: 'VRAM', value: vram == null ? '—' : `${(vram / 1024).toFixed(1)} GB`, sub: 'GPU memory', tone: 'plain' },
    { label: 'Queue', value: `${queue}`, sub: 'Pending tasks', tone: queue > 0 ? 'primary' : 'plain' },
    { label: 'Req/s', value: `${reqRate.toFixed(1)}`, sub: 'Live throughput', tone: 'dark' },
    { label: 'Latency', value: `${latency.toFixed(0)} ms`, sub: 'Mean response', tone: 'plain' },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:items-stretch">
      {/* Chart — large, smooth, multi-metric */}
      <div className="lg:col-span-8 carbon-card flex flex-col p-5 md:p-6 min-h-[360px]">
        <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
          <div>
            <div className="carbon-label text-arclogi-primary mb-1">Live telemetry</div>
            <h3 className="carbon-heading text-lg">Neural flux · last 30 ticks</h3>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#0353e9] font-semibold">
              <span className="h-2 w-2 bg-[#0353e9]" /> CPU
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#525252] font-semibold">
              <span className="h-2 w-2 bg-[#525252]" /> Memory
            </span>
          </div>
        </div>
        <div className="flex-grow min-h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={telemetry || []} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="cpuFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0353e9" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0353e9" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="memFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#525252" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#525252" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="#e0e0e0" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={formatTelemetryTime}
                stroke="#8d8d8d"
                tick={{ fontSize: 10, fill: '#6f6f6f' }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                stroke="#8d8d8d"
                tick={{ fontSize: 10, fill: '#6f6f6f' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                width={32}
              />
              <Tooltip
                contentStyle={TELEMETRY_TOOLTIP_STYLE}
                cursor={{ stroke: '#0f62fe', strokeWidth: 1, strokeDasharray: '3 3' }}
                labelFormatter={(label) => formatTelemetryTime(Number(label))}
                formatter={(value, name) => [`${Number(value ?? 0).toFixed(1)}%`, name === 'cpu_usage' ? 'CPU' : 'Memory']}
              />
              <Area
                type="natural"
                dataKey="memory_usage"
                stroke="#525252"
                strokeWidth={1.5}
                fill="url(#memFill)"
                isAnimationActive={false}
              />
              <Area
                type="natural"
                dataKey="cpu_usage"
                stroke="#0353e9"
                strokeWidth={2}
                fill="url(#cpuFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Stat tiles — compact 2x3 grid that fits the same row height */}
      <div className="lg:col-span-4 grid grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
        {tiles.map((t) => (
          <div
            key={t.label}
            className={clsx(
              'p-4 flex flex-col justify-between min-h-[110px]',
              t.tone === 'dark'
                ? 'bg-[#161616] text-white'
                : t.tone === 'primary'
                  ? 'bg-[#edf5ff]'
                  : 'bg-white'
            )}
          >
            <div className={clsx(
              'carbon-label',
              t.tone === 'dark' ? 'text-[#78a9ff]' : t.tone === 'primary' ? 'text-arclogi-primary' : 'text-[#525252]'
            )}>
              {t.label}
            </div>
            <div className={clsx(
              'font-mono text-2xl tabular-nums leading-none',
              t.tone === 'dark' ? 'text-white' : 'text-[#161616]'
            )}>
              {t.value}
            </div>
            <div className={clsx(
              'text-[10px]',
              t.tone === 'dark' ? 'text-[#c6c6c6]' : 'text-[#6f6f6f]'
            )}>
              {t.sub}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface UserManagementProps {
  users: User[];
  onToggle: (id: number) => void;
  onRoleChange: (id: number, role: string) => void;
  onDelete: (id: number) => void;
  onCreateClick: () => void;
}

const ROLE_OPTIONS = [
    { value: 'super_admin', label: 'Super admin' },
    { value: 'model_trainer', label: 'Model trainer' },
    { value: 'researcher', label: 'Researcher' },
    { value: 'staff', label: 'Staff' },
    { value: 'user', label: 'User' },
];

const PROTECTED_ADMIN_EMAIL = 'admin@arclogi.com';
const isProtectedAdmin = (email: string | undefined) =>
    !!email && email.toLowerCase() === PROTECTED_ADMIN_EMAIL;

const UserManagement = ({ users, onToggle, onRoleChange, onDelete, onCreateClick }: UserManagementProps) => {
    const [search, setSearch] = useState('');
    const [assignTargetId, setAssignTargetId] = useState<number | ''>('');
    const [assignRole, setAssignRole] = useState<string>('staff');
    const list = (users || []).filter(u => !search || u.email.toLowerCase().includes(search.toLowerCase()));
    const active = list.filter(u => u.is_active).length;
    const stats = [
        { l: 'Total identities', v: `${list.length}` },
        { l: 'Active', v: `${active}` },
        { l: 'Inactive', v: `${list.length - active}` },
        { l: 'Super admins', v: `${list.filter(u => u.role === 'super_admin').length}` },
    ];
    const assignableUsers = (users || []).filter(u => !isProtectedAdmin(u.email));
    const handleAssign = () => {
        if (!assignTargetId) return;
        onRoleChange(Number(assignTargetId), assignRole);
        setAssignTargetId('');
    };

    return (
        <div className="grid gap-3 lg:grid-cols-12">
            {/* Stat strip */}
            <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                {stats.map(s => (
                    <div key={s.l} className="bg-white p-4">
                        <div className="carbon-label">{s.l}</div>
                        <div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{s.v}</div>
                    </div>
                ))}
            </div>

            {/* Assign role panel */}
            <div className="lg:col-span-12 border border-[#e0e0e0] bg-white p-5 lg:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                            <Shield className="h-3 w-3" /> Role assignment
                        </div>
                        <h3 className="carbon-heading text-xl">Assign role to identity</h3>
                        <p className="text-sm text-[#525252] mt-1">
                            Default super admin <span className="font-mono text-[#161616]">{PROTECTED_ADMIN_EMAIL}</span> is locked. Other identities — including additional super admins — can be promoted or demoted from here.
                        </p>
                        <p className="text-xs text-[#6f6f6f] mt-2 inline-flex items-center gap-1.5">
                            <Lock className="h-3 w-3 text-[#a26500]" />
                            Use <span className="font-semibold text-[#a26500]">Disable</span> in the row actions to revoke access without deleting; <span className="font-semibold text-[#0e6027]">Enable</span> restores it.
                        </p>
                    </div>
                </div>
                <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                    <div className="md:col-span-6 bg-white p-4">
                        <label htmlFor="assign-user" className="carbon-label mb-2 block">Identity</label>
                        <select
                            id="assign-user"
                            value={assignTargetId}
                            onChange={(e) => setAssignTargetId(e.target.value ? Number(e.target.value) : '')}
                            className="carbon-input text-sm"
                        >
                            <option value="">Select an identity…</option>
                            {assignableUsers.map(u => (
                                <option key={u.id} value={u.id}>{u.email} ({u.role})</option>
                            ))}
                        </select>
                    </div>
                    <div className="md:col-span-4 bg-white p-4">
                        <label htmlFor="assign-role" className="carbon-label mb-2 block">New role</label>
                        <select
                            id="assign-role"
                            value={assignRole}
                            onChange={(e) => setAssignRole(e.target.value)}
                            className="carbon-input text-sm"
                        >
                            {ROLE_OPTIONS.map(r => (
                                <option key={r.value} value={r.value}>{r.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="md:col-span-2 bg-white p-4 flex items-end">
                        <button
                            onClick={handleAssign}
                            disabled={!assignTargetId}
                            className="carbon-button w-full justify-center disabled:bg-[#c6c6c6] disabled:cursor-not-allowed"
                        >
                            <span className="flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4" />
                                Assign
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Identities table */}
            <div className="lg:col-span-12 carbon-card flex flex-col h-[calc(100vh-460px)] min-h-[360px] max-h-[640px]">
                <div className="px-4 py-3 border-b border-[#e0e0e0] flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative flex-grow">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6f6f6f]" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by email..."
                            className="carbon-input pl-10"
                        />
                    </div>
                    <button
                        onClick={onCreateClick}
                        className="carbon-button shrink-0 min-w-[200px] justify-between"
                    >
                        <span className="flex items-center gap-2"><Plus className="h-4 w-4" />Establish account</span>
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left min-w-[640px]">
                        <thead className="sticky top-0 bg-white z-[1] border-b border-[#e0e0e0]">
                            <tr className="text-left">
                                <th className="px-4 py-3 carbon-label">Email</th>
                                <th className="px-4 py-3 carbon-label">Role</th>
                                <th className="px-4 py-3 carbon-label">Status</th>
                                <th className="px-4 py-3 carbon-label">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.length === 0 ? (
                                <tr><td colSpan={4} className="py-12 text-center carbon-label">No identities matched the search.</td></tr>
                            ) : list.map((u, i) => {
                                const isLocked = isProtectedAdmin(u.email);
                                return (
                                    <tr key={i} className="border-t border-[#e0e0e0] hover:bg-[#f4f4f4] transition-colors">
                                        <td className="px-4 py-3 font-medium text-[#161616]">
                                            <div className="flex items-center gap-2">
                                                <span>{u.email}</span>
                                                {isLocked && (
                                                    <span className="inline-flex items-center gap-1 border border-[#24a148] bg-[#defbe6] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-[#0e6027]">
                                                        <ShieldCheck className="h-2.5 w-2.5" />
                                                        Default
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {isLocked ? (
                                                <span
                                                    className="inline-flex items-center gap-1.5 border border-[#24a148] bg-[#defbe6] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0e6027]"
                                                    title="Default super admin role is locked"
                                                >
                                                    <ShieldCheck className="h-3 w-3" />
                                                    Super admin · Locked
                                                </span>
                                            ) : (
                                                <select
                                                    value={u.role}
                                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onRoleChange(u.id, e.target.value)}
                                                    className="bg-[#f4f4f4] border border-[#e0e0e0] text-xs font-semibold text-[#525252] py-1 px-2 focus:outline-none focus:border-arclogi-primary"
                                                >
                                                    {ROLE_OPTIONS.map(r => (
                                                        <option key={r.value} value={r.value}>{r.value}</option>
                                                    ))}
                                                </select>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={clsx(
                                                "inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest",
                                                u.is_active
                                                    ? "border-[#24a148] bg-[#defbe6] text-[#0e6027]"
                                                    : "border-[#a26500] bg-[#fff8e1] text-[#a26500]"
                                            )}>
                                                <span className={clsx("h-1.5 w-1.5", u.is_active ? "bg-[#24a148]" : "bg-[#a26500]")} />
                                                {u.is_active ? 'Active' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                {!isLocked && (
                                                    u.is_active ? (
                                                        <button
                                                            onClick={() => onToggle(u.id)}
                                                            className="inline-flex items-center gap-1.5 border border-[#a26500] bg-white px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#a26500] hover:bg-[#fff8e1] transition-colors"
                                                            title="Temporarily disable this identity"
                                                        >
                                                            <Lock className="h-3 w-3" />
                                                            Disable
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => onToggle(u.id)}
                                                            className="inline-flex items-center gap-1.5 border border-[#24a148] bg-white px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#0e6027] hover:bg-[#defbe6] transition-colors"
                                                            title="Re-enable this identity"
                                                        >
                                                            <Unlock className="h-3 w-3" />
                                                            Enable
                                                        </button>
                                                    )
                                                )}
                                                {isLocked && (
                                                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d]">
                                                        Locked
                                                    </span>
                                                )}
                                                <button
                                                    onClick={() => onDelete(u.id)}
                                                    disabled={isLocked}
                                                    className={clsx(
                                                        "p-1.5 transition-colors",
                                                        isLocked
                                                            ? "text-[#c6c6c6] cursor-not-allowed"
                                                            : "text-[#6f6f6f] hover:text-[#a2191f] hover:bg-[#fff1f1]"
                                                    )}
                                                    title={isLocked ? 'Default super admin cannot be deleted' : 'Delete identity'}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const ModelManagement = ({ type, models, settings }: { type: 'asr' | 'tts', models: AsrModel[] | TtsModel[], settings: SystemSettings | null }) => {
    const isEnabled = type === 'asr' ? settings?.asr_enabled !== false : settings?.tts_enabled !== false;
    const activeModel = (models as (AsrModel | TtsModel)[]).find(m => m.is_active);
    const list = (models || []) as (AsrModel | TtsModel)[];

    // ASR active-model metric helpers (v1.4.0 MMS-300M + KenLM 4-gram unpruned).
    // wer_score / cer_score in `asr_models` are stored as percentages.
    const asrActive = type === 'asr' ? (activeModel as AsrModel | undefined) : undefined;
    const asrWer = typeof asrActive?.wer_score === 'number' ? asrActive.wer_score : null;
    const asrCer = typeof asrActive?.cer_score === 'number' ? asrActive.cer_score : null;
    const asrAccuracy = asrWer !== null ? Math.max(0, 100 - asrWer) : null;
    const asrWerLabel = asrWer !== null ? `${asrWer.toFixed(2)}%` : '—';
    const asrCerLabel = asrCer !== null ? `${asrCer.toFixed(2)}%` : '—';
    const asrArchitecture = 'Wav2Vec2 MMS-300M';
    const asrDecoder = 'CTC + KenLM 4-gram';
    const asrDataset = asrActive?.dataset_source || 'OpenSLR-43 + Common Voice';

    const stats: { l: string; v: string }[] = type === 'asr'
        ? [
            { l: 'Engine', v: isEnabled ? 'Online' : 'Offline' },
            { l: 'Parameters', v: asrActive?.parameters || '300M' },
            { l: 'WER (test set)', v: asrWerLabel },
            { l: 'CER (test set)', v: asrCerLabel },
        ]
        : [
            { l: 'Engine', v: isEnabled ? 'Online' : 'Offline' },
            { l: 'Parameters', v: '86M' },
            { l: 'Output', v: '22.05 kHz' },
            { l: 'Voices', v: '4 speakers' },
        ];

    return (
        <div className="grid gap-3 lg:grid-cols-12">
            {/* Stat strip */}
            <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                {stats.map(s => (
                    <div key={s.l} className="bg-white p-4">
                        <div className="carbon-label">{s.l}</div>
                        <div className="font-mono text-xl tabular-nums text-[#161616] mt-1">{s.v}</div>
                    </div>
                ))}
            </div>

            {/* Active model card (8) + dark spec panel (4) */}
            <div className="lg:col-span-8 carbon-card p-5 md:p-6 min-h-[300px] flex flex-col">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <div className="carbon-label text-arclogi-primary mb-1">Active {type.toUpperCase()} model</div>
                        <h3 className="carbon-heading text-base">
                            {activeModel
                                ? (type === 'asr' ? 'MMS-300M Nepali' : 'arclogi-vits-v1 Multi-Speaker')
                                : 'No active model'}
                        </h3>
                    </div>
                    <span className={clsx(
                        "carbon-tag",
                        isEnabled ? "" : "bg-[#fff8e1] text-[#a26500]"
                    )}>
                        {isEnabled ? 'Serving' : 'Suspended'}
                    </span>
                </div>

                {activeModel ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                        {([
                            ['Architecture', type === 'asr' ? asrArchitecture : 'VITS Multi-Speaker'],
                            ['Version', activeModel.version || '1.0.0'],
                            ['Sample rate', type === 'asr' ? '16 kHz' : '22.05 kHz'],
                            ['Dataset', type === 'asr' ? asrDataset : 'Multi-speaker Nepali corpus'],
                            type === 'asr' ? ['WER (test)', asrWerLabel] : ['Voices', '4 speakers'],
                            type === 'asr' ? ['CER (test)', asrCerLabel] : ['Output', 'WAV / MP3'],
                            type === 'asr' ? ['Decoder', asrDecoder] : null,
                            type === 'asr' ? ['Base', 'facebook/mms-300m'] : null,
                            type === 'asr' ? ['Beam · α · β', '100 · 0.5 · 0.5'] : null,
                        ].filter(Boolean) as Array<[string, string]>).map(([k, v]) => (
                            <div key={k} className="bg-white p-3">
                                <div className="carbon-label">{k}</div>
                                <div className="text-sm font-semibold text-[#161616] mt-1">{v}</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex-1 flex items-center justify-center">
                        <span className="carbon-label">Establishing neural link...</span>
                    </div>
                )}
            </div>

            <div className="lg:col-span-4 carbon-dark-panel p-5 md:p-6 min-h-[300px] flex flex-col">
                <div className="carbon-label text-[#78a9ff] mb-1">Engine specs</div>
                <h3 className="carbon-heading text-base text-white mb-5">Capabilities</h3>

                <div className="space-y-5">
                    <div>
                        <div className="flex items-baseline justify-between mb-2">
                            <span className="text-xs font-semibold text-[#c6c6c6]">Parameters</span>
                            <span className="font-mono text-lg tabular-nums text-white">{type === 'asr' ? '300M+' : '86M'}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#393939] overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} className="h-full bg-arclogi-primary" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-baseline justify-between mb-2">
                            <span className="text-xs font-semibold text-[#c6c6c6]">{type === 'asr' ? 'Accuracy (1 − WER)' : 'Syllabic clarity'}</span>
                            <span className="font-mono text-lg tabular-nums text-[#78a9ff]">
                                {type === 'asr'
                                    ? (asrAccuracy !== null ? `${asrAccuracy.toFixed(2)}%` : '—')
                                    : '—'}
                            </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#393939] overflow-hidden">
                            <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: type === 'asr' ? `${asrAccuracy ?? 0}%` : '0%' }}
                                className="h-full bg-[#78a9ff]"
                            />
                        </div>
                    </div>
                </div>

                <div className="mt-auto pt-5 border-t border-[#393939] space-y-2 text-[11px]">
                    <div className="flex justify-between text-[#c6c6c6]"><span>Backend</span><span className="text-white">Auto · CPU / CUDA / MPS</span></div>
                    <div className="flex justify-between text-[#c6c6c6]"><span>Mode</span><span className="text-white">Async · Celery</span></div>
                    <div className="flex justify-between text-[#c6c6c6]"><span>Pipeline</span><span className="text-white truncate ml-2">{type === 'asr' ? '16 kHz · energy VAD · fp16' : 'Text → Mel → Vocoder'}</span></div>
                </div>
            </div>

            {/* Repository — height-bounded grid that scrolls inside */}
            <div className="lg:col-span-12 carbon-card p-5 md:p-6 flex flex-col h-[calc(100vh-540px)] min-h-[200px] max-h-[320px]">
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <div className="carbon-label text-arclogi-primary mb-1">Repository</div>
                        <h3 className="carbon-heading text-base">All registered {type.toUpperCase()} models</h3>
                    </div>
                    <span className="carbon-tag">{list.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar -mx-1 px-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                        {list.length === 0 ? (
                            <div className="bg-white p-6 col-span-full text-center carbon-label">No models registered.</div>
                        ) : list.map((model, i) => (
                            <div key={i} className="bg-white p-4 hover:bg-[#f4f4f4] transition-colors">
                                <div className="flex items-start justify-between mb-2">
                                    <Database className="h-4 w-4 text-[#8d8d8d]" />
                                    <span className={clsx("carbon-tag text-[9px]", model.is_active ? "" : "bg-[#e0e0e0] text-[#6f6f6f]")}>
                                        {model.is_active ? 'Active' : `v${model.version || '1.0.0'}`}
                                    </span>
                                </div>
                                <p className="text-sm font-semibold text-[#161616] truncate">
                                    {type === 'asr' ? (model.name || 'MMS-300M Nepali') : (model.name || 'arclogi-vits-v1')}
                                </p>
                                <p className="carbon-label mt-1 truncate">{type === 'asr' ? ((model as AsrModel).dataset_source || 'OpenSLR-43 + Common Voice') : 'Multi-speaker Nepali corpus'}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};


const AnalyticsView = ({ analytics }: { analytics: Analytics | null }) => {
    const traffic = (analytics?.traffic_data || []).map((val: number, i: number) => ({ name: i, value: val }));
    const peakHour = traffic.reduce((acc, d, i) => d.value > traffic[acc].value ? i : acc, 0);
    return (
        <div className="grid gap-3 lg:grid-cols-12">
            {/* Top stats — single row */}
            <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                {[
                    { l: 'Requests today', v: `${analytics?.requests_today || 0}` },
                    { l: 'Active model WER', v: analytics?.avg_wer != null ? `${(analytics.avg_wer * 100).toFixed(2)}%` : '—' },
                    { l: 'Active personnel', v: `${analytics?.active_users || 0}` },
                    { l: 'Success rate', v: analytics != null ? `${analytics.success_rate}%` : '—' },
                ].map((s) => (
                    <div key={s.l} className="bg-white p-4">
                        <div className="carbon-label">{s.l}</div>
                        <div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{s.v}</div>
                    </div>
                ))}
            </div>

            {/* Traffic chart (8) + model perf (4) */}
            <div className="lg:col-span-8 carbon-card p-5 flex flex-col min-h-[260px]">
                <div className="flex items-start justify-between mb-3">
                    <div>
                        <div className="carbon-label text-arclogi-primary mb-1">Traffic flow</div>
                        <h3 className="carbon-heading text-base">Hourly requests · last 24 h</h3>
                    </div>
                    <span className="carbon-tag">Peak {peakHour.toString().padStart(2, '0')}:00</span>
                </div>
                <div className="flex-grow min-h-[180px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={traffic} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="#e0e0e0" />
                            <XAxis dataKey="name" stroke="#8d8d8d" tick={{ fontSize: 10, fill: '#6f6f6f' }} axisLine={false} tickLine={false} tickFormatter={(h) => `${h}`} />
                            <YAxis stroke="#8d8d8d" tick={{ fontSize: 10, fill: '#6f6f6f' }} axisLine={false} tickLine={false} width={28} />
                            <Tooltip contentStyle={TELEMETRY_TOOLTIP_STYLE} cursor={{ fill: '#edf5ff' }} formatter={(v) => [`${Number(v ?? 0)} req`, 'Volume']} labelFormatter={(h) => `${h}:00`} />
                            <Bar dataKey="value" fill="#0f62fe" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="lg:col-span-4 carbon-dark-panel p-5 flex flex-col min-h-[260px]">
                <div className="carbon-label text-[#78a9ff] mb-1">Model performance</div>
                <h3 className="carbon-heading text-base text-white mb-5">Quality metrics</h3>

                <div className="space-y-5">
                    <div>
                        <div className="flex items-baseline justify-between mb-2">
                            <span className="text-xs font-semibold text-[#c6c6c6]">ASR confidence</span>
                            <span className="font-mono text-xl tabular-nums text-[#78a9ff]">{analytics?.avg_confidence != null ? `${(analytics.avg_confidence * 100).toFixed(1)}%` : '—'}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#393939] overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: analytics?.avg_confidence != null ? `${(analytics.avg_confidence * 100).toFixed(1)}%` : '0%' }} className="h-full bg-arclogi-primary" />
                        </div>
                    </div>
                    <div>
                        <div className="flex items-baseline justify-between mb-2">
                            <span className="text-xs font-semibold text-[#c6c6c6]">TTS syllabic clarity</span>
                            <span className="font-mono text-xl tabular-nums text-[#78a9ff]">—</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#393939] overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: '0%' }} className="h-full bg-[#78a9ff]" />
                        </div>
                    </div>
                </div>

                <div className="mt-auto pt-5 border-t border-[#393939]">
                    <p className="text-[11px] text-[#8d8d8d] leading-relaxed">
                        Engines operating at <span className="text-white font-semibold">optimal efficiency</span>. Latency within laboratory parameters.
                    </p>
                </div>
            </div>
        </div>
    );
};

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
        const timer = window.setTimeout(() => {
            void fetchBlocked();
        }, 0);
        return () => window.clearTimeout(timer);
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

    const protocols = [
        { label: 'Rate limiting', key: 'rate_limiting_enabled', desc: 'Per-IP throttle on auth + signup' },
        { label: 'IP blocking', key: 'ip_blocking_enabled', desc: 'Hard-block listed addresses' },
        { label: 'File validation', key: 'file_validation_enabled', desc: 'Magic-byte audio check' },
    ];

    return (
        <div className="grid gap-3 lg:grid-cols-12">
            {/* Top stat strip */}
            <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                <div className="bg-white p-4">
                    <div className="carbon-label">Blocked IPs</div>
                    <div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{blockedIps.length}</div>
                </div>
                <div className="bg-white p-4">
                    <div className="carbon-label">Audit events</div>
                    <div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{(logs || []).length}</div>
                </div>
                <div className="bg-white p-4">
                    <div className="carbon-label">Active protocols</div>
                    <div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{protocols.filter(p => settings?.[p.key]).length}/{protocols.length}</div>
                </div>
                <div className="bg-white p-4">
                    <div className="carbon-label">Status</div>
                    <div className="font-mono text-xl tabular-nums text-[#24a148] mt-1">Hardened</div>
                </div>
            </div>

            {/* Protocols (4) + Blocked IPs (8) */}
            <div className="lg:col-span-4 carbon-dark-panel p-5 md:p-6 min-h-[280px]">
                <div className="carbon-label text-[#78a9ff] mb-1">Security protocols</div>
                <h3 className="carbon-heading text-base text-white mb-5">Governance toggles</h3>
                <div className="space-y-px bg-[#393939] border border-[#393939]">
                    {protocols.map((p) => {
                        const on = !!settings?.[p.key];
                        return (
                            <div key={p.key} className="bg-[#262626] flex items-center justify-between gap-3 p-3">
                                <div className="min-w-0">
                                    <div className="text-sm font-semibold text-white">{p.label}</div>
                                    <div className="text-[11px] text-[#8d8d8d] truncate">{p.desc}</div>
                                </div>
                                <button
                                    onClick={() => onToggle(p.key)}
                                    aria-pressed={on}
                                    role="switch"
                                    className={clsx(
                                        "inline-flex items-center gap-2 flex-shrink-0 group focus:outline-none"
                                    )}
                                >
                                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d] group-hover:text-white transition-colors">
                                        {on ? 'On' : 'Off'}
                                    </span>
                                    <span
                                        className={clsx(
                                            "relative h-6 w-11 overflow-hidden border transition-colors",
                                            on
                                                ? "bg-arclogi-primary border-arclogi-primary"
                                                : "bg-[#393939] border-[#525252] group-hover:border-[#8d8d8d]"
                                        )}
                                    >
                                        <motion.span
                                            initial={false}
                                            animate={{ x: on ? 26 : 2 }}
                                            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                            className="absolute top-[4px] h-4 w-4 bg-white"
                                        />
                                    </span>
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="lg:col-span-8 carbon-card flex flex-col h-[calc(100vh-460px)] min-h-[280px] max-h-[440px]">
                <div className="px-4 py-3 border-b border-[#e0e0e0] flex items-center justify-between">
                    <div className="inline-flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-[#a2191f]" />
                        <span className="carbon-label">Blocked identities</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            value={newIp}
                            onChange={(e) => setNewIp(e.target.value)}
                            placeholder="IP to block"
                            className="carbon-input w-44 min-h-[36px]"
                        />
                        <button onClick={handleBlock} className="inline-flex items-center justify-center min-h-[36px] px-3 bg-[#a2191f] text-white text-xs font-semibold hover:bg-[#750e13] transition-colors">
                            <Plus className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {blockedIps.length === 0 ? (
                        <div className="h-full flex items-center justify-center">
                            <p className="carbon-label">No restricted identities.</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-[#e0e0e0]">
                            {blockedIps.map((ip, i) => (
                                <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#f4f4f4]">
                                    <div className="min-w-0">
                                        <p className="text-sm font-mono font-semibold text-[#161616] truncate">{ip.ip}</p>
                                        <p className="text-[11px] text-[#6f6f6f] truncate">{ip.reason || 'Manual restriction'} · {ip.blocked_at}</p>
                                    </div>
                                    <button onClick={() => handleUnblock(ip.ip)} className="p-1.5 text-[#6f6f6f] hover:text-[#a2191f] hover:bg-[#fff1f1] transition-colors">
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            {/* Audit log feed */}
            <div className="lg:col-span-12 carbon-card flex flex-col h-[calc(100vh-460px)] min-h-[200px] max-h-[300px]">
                <div className="px-4 py-3 border-b border-[#e0e0e0] flex items-center gap-2">
                    <Activity className="h-4 w-4 text-arclogi-primary" />
                    <span className="carbon-label">Recent audit events</span>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {(logs || []).length === 0 ? (
                        <div className="h-full flex items-center justify-center">
                            <p className="carbon-label">No recent events.</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-[#e0e0e0]">
                            {(logs || []).map((l, i) => (
                                <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#f4f4f4]">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className={clsx("h-2 w-2 flex-shrink-0", l.action.includes('BLOCK') ? 'bg-[#a2191f]' : 'bg-arclogi-primary')} />
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-[#161616] uppercase tracking-[0.2em] truncate">{l.action}</p>
                                            <p className="text-[11px] text-[#6f6f6f] truncate">{l.ip_address} · {l.timestamp}</p>
                                        </div>
                                    </div>
                                    <span className="text-[11px] font-mono text-[#525252] truncate ml-2">{l.admin_id}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
};

const SETTING_DESCRIPTIONS: Record<string, string> = {
    asr_enabled: 'Speech-to-text engine accepts inference requests',
    tts_enabled: 'Text-to-speech engine accepts synthesis requests',
    maintenance_mode: 'Block all ASR/TTS traffic with a 503 banner',
    rate_limiting_enabled: 'Per-IP throttle on auth, signup, and inference',
    ip_blocking_enabled: 'Hard-block requests from listed IP addresses',
    file_validation_enabled: 'Magic-byte audio validation on upload',
    asr_max_file_size_mb: 'Hard cap on audio file size for ASR uploads',
    asr_max_duration_seconds: 'Hard cap on audio duration for ASR (WAV)',
    tts_max_chars: 'Maximum input characters for TTS synthesis',
    tts_max_words: 'Maximum input words for TTS synthesis',
};

const SystemSettingsView = ({ settings, onToggle }: { settings: SystemSettings | null, onToggle: (k: string) => void }) => {
    if (!settings) {
        return <p className="carbon-label animate-pulse">Synchronizing neural configurations...</p>;
    }
    const entries = Object.entries(settings);
    const toggles = entries.filter(([, v]) => typeof v === 'boolean');
    const numerics = entries.filter(([, v]) => typeof v === 'number');
    const enabled = toggles.filter(([, v]) => v === true).length;

    return (
        <div className="grid gap-3 lg:grid-cols-12">
            <div className="lg:col-span-12 grid grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                <div className="bg-white p-4"><div className="carbon-label">Toggles enabled</div><div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{enabled}/{toggles.length}</div></div>
                <div className="bg-white p-4"><div className="carbon-label">Numeric caps</div><div className="font-mono text-2xl tabular-nums text-[#161616] mt-1">{numerics.length}</div></div>
                <div className="bg-white p-4"><div className="carbon-label">Maintenance</div><div className={clsx("font-mono text-xl tabular-nums mt-1", settings.maintenance_mode ? "text-[#a26500]" : "text-[#24a148]")}>{settings.maintenance_mode ? 'Active' : 'Off'}</div></div>
            </div>

            <div className="lg:col-span-7 carbon-card flex flex-col">
                <div className="px-4 py-3 border-b border-[#e0e0e0]">
                    <div className="carbon-label text-arclogi-primary mb-1">Governance toggles</div>
                    <h3 className="carbon-heading text-base">Module switches</h3>
                </div>
                <ul className="divide-y divide-[#e0e0e0]">
                    {toggles.map(([k, v]) => (
                        <li key={k} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#f4f4f4]">
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#161616] capitalize">{k.replace(/_/g, ' ')}</p>
                                <p className="text-[11px] text-[#6f6f6f]">{SETTING_DESCRIPTIONS[k] || 'Toggle state for module governance'}</p>
                            </div>
                            <button
                                onClick={() => onToggle(k)}
                                aria-pressed={!!v}
                                role="switch"
                                className="inline-flex items-center gap-2 flex-shrink-0 group focus:outline-none"
                            >
                                <span className={clsx(
                                    "carbon-label tabular-nums transition-colors",
                                    v ? "text-arclogi-primary" : "text-[#8d8d8d] group-hover:text-[#525252]"
                                )}>
                                    {v ? 'On' : 'Off'}
                                </span>
                                <span
                                    className={clsx(
                                        "relative h-6 w-11 overflow-hidden border transition-colors",
                                        v
                                            ? "bg-arclogi-primary border-arclogi-primary"
                                            : "bg-[#c6c6c6] border-[#a8a8a8] group-hover:border-[#525252]"
                                    )}
                                >
                                    <motion.span
                                        initial={false}
                                        animate={{ x: v ? 26 : 2 }}
                                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                        className="absolute top-[4px] h-4 w-4 bg-white"
                                    />
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="lg:col-span-5 carbon-card flex flex-col">
                <div className="px-4 py-3 border-b border-[#e0e0e0]">
                    <div className="carbon-label text-arclogi-primary mb-1">Resource caps</div>
                    <h3 className="carbon-heading text-base">Multi-tenant limits</h3>
                </div>
                <ul className="divide-y divide-[#e0e0e0]">
                    {numerics.map(([k, v]) => (
                        <li key={k} className="px-4 py-3">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-[#161616] capitalize">{k.replace(/_/g, ' ')}</p>
                                <span className="font-mono text-base tabular-nums text-arclogi-primary">{v}</span>
                            </div>
                            <p className="text-[11px] text-[#6f6f6f]">{SETTING_DESCRIPTIONS[k] || 'Resource cap'}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};

const SystemLogsView = ({ logs }: { logs: SystemLog[] }) => {
    const errorCount = (logs || []).filter(l => l.level === 'ERROR').length;
    const warnCount = (logs || []).filter(l => l.level === 'WARNING').length;
    const infoCount = (logs || []).filter(l => l.level === 'INFO').length;

    return (
        <div className="grid gap-3 lg:grid-cols-12">
            {/* Stat strip */}
            <div className="lg:col-span-12 grid grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                <div className="bg-white p-3"><div className="carbon-label">Errors</div><div className="font-mono text-xl tabular-nums text-[#a2191f] mt-1">{errorCount}</div></div>
                <div className="bg-white p-3"><div className="carbon-label">Warnings</div><div className="font-mono text-xl tabular-nums text-[#a26500] mt-1">{warnCount}</div></div>
                <div className="bg-white p-3"><div className="carbon-label">Info</div><div className="font-mono text-xl tabular-nums text-[#0353e9] mt-1">{infoCount}</div></div>
            </div>

            {/* Log stream — fixed height with internal scroll */}
            <div className="lg:col-span-12 carbon-dark-panel flex flex-col h-[calc(100vh-360px)] min-h-[300px] max-h-[600px]">
                <div className="flex items-center justify-between border-b border-[#393939] px-4 py-3">
                    <div className="inline-flex items-center gap-2 text-[#c6c6c6]">
                        <Terminal className="h-4 w-4" />
                        <span className="carbon-label text-[#78a9ff]">Event stream</span>
                    </div>
                    <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.32px] text-[#c6c6c6]">
                        <span className="h-2 w-2 bg-[#24a148] animate-pulse" />
                        Live
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar font-mono text-[11px]">
                    {(logs || []).length > 0 ? (logs || []).map((l, i) => (
                        <div
                            key={i}
                            className="flex flex-col sm:flex-row sm:items-baseline sm:gap-4 border-l-2 px-4 py-2 hover:bg-white/[0.03] transition-colors"
                            style={{ borderColor: l.level === 'ERROR' ? '#da1e28' : l.level === 'WARNING' ? '#f1c21b' : '#0f62fe' }}
                        >
                            <span className="text-[#6f6f6f] tabular-nums w-20 shrink-0">{l.timestamp.split(' ')[1]}</span>
                            <span className={clsx(
                                "font-semibold uppercase w-16 shrink-0 text-[10px]",
                                l.level === 'ERROR' ? 'text-[#fa4d56]' : l.level === 'WARNING' ? 'text-[#f1c21b]' : 'text-[#78a9ff]'
                            )}>{l.level}</span>
                            <span className="text-[#8d8d8d] w-28 shrink-0 truncate uppercase tracking-[0.2em] text-[10px]">{l.module}</span>
                            <span className="text-[#e0e0e0] leading-relaxed flex-1 break-all">{l.message}</span>
                        </div>
                    )) : (
                        <div className="h-full flex flex-col items-center justify-center text-[#6f6f6f] py-10">
                            <Database className="h-10 w-10 mb-3 opacity-20" />
                            <span className="carbon-label">No events yet</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const getReadableActivity = (service: string, _method: string, path: string) => {
    const p = path.toLowerCase();
    if (service === 'asr') {
        if (p.includes('transcribe')) return 'Transcribed an audio clip';
        if (p.includes('export-srt')) return 'Downloaded subtitle file';
        if (p.includes('history')) return 'Opened transcription history';
        if (p.includes('status')) return 'Waiting for transcription to finish';
        return 'Used the transcription service';
    } else if (service === 'tts') {
        if (p.includes('synthesize')) return 'Generated speech from text';
        if (p.includes('voices')) return 'Browsed available voices';
        if (p.includes('history')) return 'Opened synthesis history';
        if (p.includes('status')) return 'Waiting for speech to be ready';
        return 'Used the speech service';
    }
    return `Used the ${service.toUpperCase()} service`;
};

const ServiceSplitCard = ({ icon: Icon, label, registered, anonymous, accent }: {
    icon: LucideIcon;
    label: string;
    registered: number;
    anonymous: number;
    accent: 'asr' | 'tts';
}) => {
    const total = registered + anonymous;
    const regPct = total > 0 ? (registered / total) * 100 : 0;
    const anonPct = total > 0 ? (anonymous / total) * 100 : 0;
    const isAsr = accent === 'asr';
    return (
        <div className="bg-white p-5 lg:p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <span className={clsx(
                        "flex h-9 w-9 items-center justify-center",
                        isAsr ? "bg-[#edf5ff] text-arclogi-primary" : "bg-[#161616] text-white"
                    )}>
                        <Icon className="h-4 w-4" />
                    </span>
                    <div>
                        <div className={clsx(
                            "carbon-label",
                            isAsr ? "text-arclogi-primary" : "text-[#161616]"
                        )}>
                            {label}
                        </div>
                        <div className="text-[11px] text-[#6f6f6f] mt-0.5">Live in window</div>
                    </div>
                </div>
                <div className="font-mono text-3xl tabular-nums text-[#161616]">{total}</div>
            </div>

            {/* Stacked usage bar */}
            <div className="flex h-2 w-full bg-[#f4f4f4] overflow-hidden">
                {total > 0 ? (
                    <>
                        <div
                            className={clsx("h-full transition-all", isAsr ? "bg-arclogi-primary" : "bg-[#161616]")}
                            style={{ width: `${regPct}%` }}
                        />
                        <div className="h-full bg-[#c6c6c6] transition-all" style={{ width: `${anonPct}%` }} />
                    </>
                ) : (
                    <div className="h-full w-full" />
                )}
            </div>

            <div className="grid grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0] mt-4">
                <div className="bg-white p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className={clsx("h-2 w-2", isAsr ? "bg-arclogi-primary" : "bg-[#161616]")} />
                        <span className="carbon-label">Registered</span>
                    </div>
                    <div className="font-mono text-xl tabular-nums text-[#161616]">{registered}</div>
                    <div className="text-[10px] text-[#6f6f6f] mt-0.5 tabular-nums">{regPct.toFixed(0)}% of session</div>
                </div>
                <div className="bg-white p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className="h-2 w-2 bg-[#c6c6c6]" />
                        <span className="carbon-label">Anonymous</span>
                    </div>
                    <div className="font-mono text-xl tabular-nums text-[#161616]">{anonymous}</div>
                    <div className="text-[10px] text-[#6f6f6f] mt-0.5 tabular-nums">{anonPct.toFixed(0)}% of session</div>
                </div>
            </div>
        </div>
    );
};

const UserTrackingView = ({ data }: { data: UserTrackingData | null }) => {
    const totalActive = data?.total_active || 0;
    const asrReg = data?.asr_registered || 0;
    const asrAnon = data?.asr_anonymous || 0;
    const ttsReg = data?.tts_registered || 0;
    const ttsAnon = data?.tts_anonymous || 0;
    const asrTotal = asrReg + asrAnon;
    const ttsTotal = ttsReg + ttsAnon;
    const windowH = data?.window_hours ?? 1;

    return (
        <div className="space-y-px">
            {/* Hero + KPI strip */}
            <div className="border border-[#e0e0e0] bg-white">
                <div className="flex flex-wrap items-stretch">
                    <div className="flex items-center gap-3 px-5 py-4 border-r border-[#e0e0e0] bg-white text-[#161616] flex-1 min-w-[280px]">
                        <span className="flex h-9 w-9 items-center justify-center bg-arclogi-primary">
                            <Eye className="h-5 w-5 text-white" />
                        </span>
                        <div>
                            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary">
                                Live observability
                            </div>
                            <div className="text-base font-semibold tracking-normal text-[#161616]">
                                User tracking · last {windowH} h
                            </div>
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                            <span className="h-2 w-2 bg-[#24a148] animate-pulse" />
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252]">
                                Streaming
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-1 divide-x divide-[#e0e0e0] min-w-0 overflow-x-auto no-scrollbar">
                        <div className="px-5 py-4 min-w-[140px]">
                            <div className="carbon-label">Total active</div>
                            <div className="font-mono text-2xl tabular-nums text-[#161616] mt-0.5">{totalActive}</div>
                        </div>
                        <div className="px-5 py-4 min-w-[140px]">
                            <div className="carbon-label text-arclogi-primary">ASR users</div>
                            <div className="font-mono text-2xl tabular-nums text-[#161616] mt-0.5">{asrTotal}</div>
                        </div>
                        <div className="px-5 py-4 min-w-[140px]">
                            <div className="carbon-label">TTS users</div>
                            <div className="font-mono text-2xl tabular-nums text-[#161616] mt-0.5">{ttsTotal}</div>
                        </div>
                        <div className="px-5 py-4 min-w-[140px]">
                            <div className="carbon-label">Window</div>
                            <div className="font-mono text-xl tabular-nums text-[#161616] mt-0.5 inline-flex items-center gap-2">
                                <Clock className="h-4 w-4" />{windowH} h
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Service split + All-time + Recent activity */}
            <div className="pt-6 grid gap-3 lg:grid-cols-12">
                {/* Service split panels (full width) */}
                <div className="lg:col-span-12 grid gap-px bg-[#e0e0e0] border border-[#e0e0e0] md:grid-cols-2">
                    <ServiceSplitCard icon={Mic} label="ASR · Speech-to-text" registered={asrReg} anonymous={asrAnon} accent="asr" />
                    <ServiceSplitCard icon={Volume2} label="TTS · Text-to-speech" registered={ttsReg} anonymous={ttsAnon} accent="tts" />
                </div>

                {/* All-time totals */}
                {data?.total_stats && (
                    <div className="lg:col-span-4 border border-[#e0e0e0] bg-white flex flex-col">
                        <div className="px-4 py-3 border-b border-[#e0e0e0] flex items-center justify-between">
                            <div className="inline-flex items-center gap-2">
                                <Database className="h-4 w-4 text-arclogi-primary" />
                                <span className="carbon-label">All-time totals</span>
                            </div>
                            <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d]">Cumulative</span>
                        </div>
                        <div className="grid grid-cols-2 gap-px bg-[#e0e0e0] border-t border-[#e0e0e0]">
                            {[
                                { l: 'ASR · reg', v: data.total_stats.asr_registered_total, dot: 'bg-arclogi-primary' },
                                { l: 'ASR · anon', v: data.total_stats.asr_anonymous_total, dot: 'bg-[#c6c6c6]' },
                                { l: 'TTS · reg', v: data.total_stats.tts_registered_total, dot: 'bg-[#161616]' },
                                { l: 'TTS · anon', v: data.total_stats.tts_anonymous_total, dot: 'bg-[#c6c6c6]' },
                            ].map(s => (
                                <div key={s.l} className="bg-white p-3">
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <span className={clsx("h-2 w-2", s.dot)} />
                                        <span className="carbon-label">{s.l}</span>
                                    </div>
                                    <div className="font-mono text-lg tabular-nums text-[#161616]">{s.v}</div>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-[#e0e0e0] px-4 py-3 mt-auto bg-[#fafafa]">
                            <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d]">
                                Counters since pipeline boot
                            </span>
                        </div>
                    </div>
                )}

                {/* Recent activity */}
                <div className={clsx(
                    "border border-[#e0e0e0] bg-white flex flex-col h-[calc(100vh-460px)] min-h-[320px] max-h-[560px]",
                    data?.total_stats ? "lg:col-span-8" : "lg:col-span-12"
                )}>
                    <div className="px-4 py-3 border-b border-[#e0e0e0] flex items-center justify-between">
                        <div className="inline-flex items-center gap-2">
                            <Clock className="h-4 w-4 text-arclogi-primary" />
                            <span className="carbon-label">Recent activity</span>
                            <span className="font-mono text-[10px] text-[#8d8d8d] tabular-nums">
                                · {(data?.recent_activity || []).length}
                            </span>
                        </div>
                        <div className="inline-flex items-center gap-2 carbon-label">
                            <span className="h-2 w-2 bg-[#24a148] animate-pulse" />Live
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                        {(data?.recent_activity || []).length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center py-12 text-[#8d8d8d]">
                                <Eye className="h-8 w-8 mb-3 opacity-30" />
                                <span className="carbon-label">No recent activity</span>
                            </div>
                        ) : (
                            <ul>
                                {(data?.recent_activity || []).map((activity, i) => (
                                    <li
                                        key={i}
                                        className={clsx(
                                            "relative flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#f4f4f4] transition-colors border-l-2",
                                            activity.service === 'asr' ? "border-arclogi-primary/40" : "border-[#161616]/40",
                                            i !== 0 && "border-t border-t-[#e0e0e0]"
                                        )}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={clsx(
                                                "flex h-7 w-7 items-center justify-center flex-shrink-0",
                                                activity.service === 'asr' ? "bg-[#edf5ff] text-arclogi-primary" : "bg-[#161616] text-white"
                                            )}>
                                                {activity.service === 'asr' ? <Mic className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <p className="text-sm font-semibold text-[#161616] truncate">{activity.user_email}</p>
                                                    <span className={clsx(
                                                        "px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] flex-shrink-0 border",
                                                        activity.is_anonymous
                                                            ? "border-[#c6c6c6] bg-[#f4f4f4] text-[#525252]"
                                                            : "border-[#24a148] bg-[#defbe6] text-[#0e6027]"
                                                    )}>
                                                        {activity.is_anonymous ? "Anon" : "Reg"}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-[#525252] truncate">
                                                    {getReadableActivity(activity.service, activity.method, activity.path)}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="font-mono text-[10px] uppercase tracking-widest text-[#8d8d8d] tabular-nums flex-shrink-0">
                                            {activity.timestamp}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

// ── Upgrade Requests ──────────────────────────────────────────────────────────
interface UpgradeRequest {
  id: number; user_email: string; tier: string; billing_cycle: string;
  amount_npr: number; payment_method: string; wallet_number?: string;
  transaction_id?: string; depositor_name?: string; voucher_number?: string;
  reference_id?: string; note?: string; receipt_path?: string;
  status: string; created_at: string;
}

const UpgradeRequestsView = ({ token }: { token: string | null }) => {
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [acting, setActing]     = useState<number | null>(null);

  const fetchRequests = async (status = filter) => {
    if (!token) return;
    setLoading(true);
    try {
      const { data } = await axios.get(`${API_BASE_URL}/billing/upgrade-requests?status=${status}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRequests(data.requests || []);
    } catch { setRequests([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRequests(filter); }, [filter]);

  const act = async (id: number, action: 'approve' | 'reject') => {
    if (!token) return;
    setActing(id);
    try {
      await axios.post(`${API_BASE_URL}/billing/upgrade-requests/${id}/${action}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchRequests(filter);
    } catch (e) { alert('Action failed'); }
    finally { setActing(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="carbon-label text-arclogi-primary mb-1">Billing</div>
          <h2 className="carbon-heading text-2xl">Upgrade Requests</h2>
        </div>
        <div className="flex gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
          {(['pending', 'approved', 'rejected'] as const).map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-widest transition-colors ${
                filter === s ? 'bg-arclogi-primary text-white' : 'bg-white text-[#525252] hover:bg-[#f4f4f4]'
              }`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-arclogi-primary" />
        </div>
      ) : requests.length === 0 ? (
        <div className="border border-[#e0e0e0] bg-white py-12 text-center">
          <Wallet className="mx-auto h-8 w-8 text-[#c6c6c6] mb-3" />
          <p className="carbon-label">No {filter} requests</p>
        </div>
      ) : (
        <div className="space-y-px bg-[#e0e0e0] border border-[#e0e0e0]">
          {requests.map(req => (
            <div key={req.id} className="bg-white p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-mono text-sm font-semibold text-[#161616]">{req.user_email}</span>
                    <span className={`px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest border ${
                      req.status === 'pending'  ? 'border-[#f1c21b] text-[#8a6a00] bg-[#fdf8e1]' :
                      req.status === 'approved' ? 'border-[#24a148] text-[#0e6027] bg-[#defbe6]' :
                                                  'border-[#da1e28] text-[#a2191f] bg-[#fff1f1]'
                    }`}>{req.status}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-xs text-[#525252]">
                    <div><span className="carbon-label">Tier</span> <span className="font-semibold text-[#161616] capitalize">{req.tier}</span></div>
                    <div><span className="carbon-label">Cycle</span> {req.billing_cycle}</div>
                    <div><span className="carbon-label">Method</span> {req.payment_method}</div>
                    <div><span className="carbon-label">Amount</span> NPR {req.amount_npr.toLocaleString('en-IN')}</div>
                    {req.wallet_number  && <div><span className="carbon-label">Wallet</span> {req.wallet_number}</div>}
                    {req.transaction_id && <div><span className="carbon-label">Txn ID</span> {req.transaction_id}</div>}
                    {req.depositor_name && <div><span className="carbon-label">Depositor</span> {req.depositor_name}</div>}
                    {req.voucher_number && <div><span className="carbon-label">Voucher</span> {req.voucher_number}</div>}
                    {req.reference_id   && <div><span className="carbon-label">Ref</span> {req.reference_id}</div>}
                    <div className="col-span-2 sm:col-span-4"><span className="carbon-label">Submitted</span> {new Date(req.created_at).toLocaleString()}</div>
                    {req.note && <div className="col-span-2 sm:col-span-4"><span className="carbon-label">Note</span> {req.note}</div>}
                  </div>
                </div>
                {req.status === 'pending' && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => act(req.id, 'approve')}
                      disabled={acting === req.id}
                      className="inline-flex items-center gap-1.5 bg-[#24a148] px-4 py-2 text-xs font-semibold text-white hover:bg-[#198038] transition-colors disabled:opacity-50"
                    >
                      {acting === req.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
                      Approve
                    </button>
                    <button
                      onClick={() => act(req.id, 'reject')}
                      disabled={acting === req.id}
                      className="inline-flex items-center gap-1.5 border border-[#da1e28] bg-white px-4 py-2 text-xs font-semibold text-[#a2191f] hover:bg-[#fff1f1] transition-colors disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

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
    { id: 'billing', label: 'Upgrade Requests', roles: ['super_admin'] },
  ];

  const sidebarWithIcons = sidebarConfig.map(item => {
    const icons: Record<string, LucideIcon> = {
      dashboard: Activity, users: Users, tracking: Eye, mlops: BrainCircuit,
      asr: Mic, tts: Volume2, analytics: BarChart3,
      logs: Terminal, security: Shield, settings: Settings, billing: Wallet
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
  }, [token, userRole]);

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
      <div className="h-[100dvh] bg-[#161616] flex flex-col items-center justify-center p-8 text-center">
        <NeuralGrid />
        <Loader2 className="h-12 w-12 text-arclogi-primary animate-spin mb-4" />
        <p className="text-[#6f6f6f] font-semibold uppercase tracking-widest text-[10px]">Verifying Clearance...</p>
      </div>
    );
  }

  if (userRole === 'user') {
    return (
      <div className="h-[100dvh] bg-[#161616] flex flex-col items-center justify-center p-8 text-center">
        <NeuralGrid />
        <div className="z-50 bg-white/5 backdrop-blur-2xl p-12 rounded-[3rem] border border-white/10 shadow-2xl max-w-md">
          <ShieldAlert className="h-20 w-20 text-red-500 mx-auto mb-6 animate-pulse" />
          <h1 className="text-3xl font-semibold text-white tracking-normal mb-4">COMMAND DECK RESTRICTED</h1>
          <p className="text-[#6f6f6f] font-semibold uppercase tracking-widest text-[10px] mb-8 leading-relaxed">
            Unauthorized for this position. The laboratory Command Deck is restricted to authorized personnel. Standard identities can access core services via the main dashboard.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="w-full py-4 bg-white text-[#161616] rounded-2xl font-semibold uppercase tracking-widest text-xs hover:bg-[#e0e0e0] transition-all"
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
      if (key === 'maintenance_mode' && newValue === true) {
        await Promise.all([
          axios.post(`${API_BASE_URL}/admin/settings/update`, { key: 'maintenance_mode', value: true }, { headers: { Authorization: `Bearer ${token}` } }),
          axios.post(`${API_BASE_URL}/admin/settings/update`, { key: 'asr_enabled', value: false }, { headers: { Authorization: `Bearer ${token}` } }),
          axios.post(`${API_BASE_URL}/admin/settings/update`, { key: 'tts_enabled', value: false }, { headers: { Authorization: `Bearer ${token}` } })
        ]);
        setSettings({ ...settings, maintenance_mode: true, asr_enabled: false, tts_enabled: false });
      } else {
        await axios.post(
          `${API_BASE_URL}/admin/settings/update`,
          { key, value: newValue },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setSettings({ ...settings, [key]: newValue });
      }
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
      <div className="h-[100dvh] bg-white flex flex-col lg:flex-row overflow-hidden pt-28">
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
                className="fixed inset-0 bg-[#161616]/60 backdrop-blur-sm z-[60] lg:hidden"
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
                    <h2 className="text-2xl font-semibold text-[#161616] tracking-normal">COMMAND DECK</h2>
                    <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest mt-1">Laboratory Governance</p>
                  </div>
                  <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 bg-[#f4f4f4] rounded-xl text-[#6f6f6f] hover:text-[#161616] transition-colors">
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
                  className="mt-6 flex items-center gap-3 pl-4 pr-3 py-2.5 border-l-2 border-transparent text-[#a2191f] hover:bg-[#fff1f1] hover:border-[#da1e28] transition-colors text-[10px] font-semibold uppercase tracking-widest"
                >
                  <LogOut strokeWidth={1.75} className="h-4 w-4 flex-shrink-0" />
                  <span>Terminate Session</span>
                </button>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <aside className="hidden lg:flex w-80 border-r border-[#e0e0e0] bg-white/90 backdrop-blur-xl p-6 flex-col z-40 fixed left-0 top-28 bottom-0">
          <div className="mb-8 px-2 text-left">
            <h2 className="text-2xl font-semibold text-[#161616] tracking-normal">COMMAND DECK</h2>
            <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest mt-1 text-left">Laboratory Governance</p>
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
            className="mt-6 flex items-center gap-3 pl-4 pr-3 py-2.5 border-l-2 border-transparent text-[#a2191f] hover:bg-[#fff1f1] hover:border-[#da1e28] transition-colors text-[10px] font-semibold uppercase tracking-widest"
          >
            <LogOut strokeWidth={1.75} className="h-4 w-4 flex-shrink-0" />
            <span>Terminate Session</span>
          </button>
        </aside>

        <main className="flex-grow px-4 md:px-6 lg:px-8 overflow-y-auto z-30 lg:ml-80 text-left">
          <header className="sticky top-0 z-20 -mx-4 md:-mx-6 lg:-mx-8 px-4 md:px-6 lg:px-8 pt-8 lg:pt-10 pb-6 mb-8 bg-white/95 backdrop-blur-xl border-b border-[#e0e0e0] flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
            <div className="w-full md:w-auto flex flex-col space-y-4">
              <div className="flex items-center justify-between lg:hidden">
                <div className="text-left">
                  <p className="text-[10px] font-semibold text-arclogi-primary uppercase tracking-[0.3em] mb-1">Sector Control</p>
                  <h2 className="text-xl font-semibold text-[#161616] tracking-normal">COMMAND DECK</h2>
                </div>
                <button
                  onClick={() => setIsMobileMenuOpen(true)}
                  className="p-3 bg-white border border-[#e0e0e0] rounded-2xl text-[#161616] shadow-sm hover:border-arclogi-primary transition-all flex items-center space-x-2 group"
                >
                  <Menu className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-semibold uppercase tracking-widest px-1">Menu</span>
                </button>
              </div>
              <div>
                <h1 className="text-3xl lg:text-4xl font-semibold tracking-normal text-[#161616] capitalize text-left">{activeView === 'mlops' ? 'MLOps Center' : activeView.replace('_', ' ')}</h1>
                <div className={`inline-flex items-center border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.32px] mt-3 ${isConnected ? 'border-arclogi-primary/30 bg-[#edf5ff] text-arclogi-primary' : 'border-orange-300 bg-orange-50 text-orange-600'}`}>
                    <div className={`w-1.5 h-1.5 mr-2 ${isConnected ? 'bg-arclogi-primary animate-pulse' : 'bg-orange-500'}`} />
                    {isConnected ? (window.innerWidth < 640 ? 'Neural Active' : 'Neural Link Active') : 'Offline'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:flex lg:flex-row gap-4 w-full lg:w-auto">
              <div className="bg-white border border-[#e0e0e0] p-5 lg:p-4 rounded-[2rem] shadow-sm flex items-center space-x-4 lg:space-x-3 shrink-0">
                <div className="p-3 lg:p-2 bg-[#f4f4f4] rounded-xl"><Cpu className="h-5 w-5 lg:h-4 lg:w-4 text-[#6f6f6f]" /></div>
                <div>
                  <p className="text-[10px] lg:text-[9px] font-semibold text-[#6f6f6f] uppercase text-left tracking-widest">Process Load</p>
                  <p className="text-lg lg:text-xs font-semibold text-[#525252] text-left">{(currentStats?.cpu_usage || 0).toFixed(1)}%</p>
                </div>
              </div>
              <div className="bg-white border border-[#e0e0e0] p-5 lg:p-4 rounded-[2rem] shadow-sm flex items-center space-x-4 lg:space-x-3 shrink-0">
                <div className="p-3 lg:p-2 bg-[#f4f4f4] rounded-xl"><Server className="h-5 w-5 lg:h-4 lg:w-4 text-[#6f6f6f]" /></div>
                <div>
                  <p className="text-[10px] lg:text-[9px] font-semibold text-[#6f6f6f] uppercase text-left tracking-widest">VRAM Usage</p>
                  <p className="text-lg lg:text-xs font-semibold text-[#525252] text-left">{vramDisplay} GB</p>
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
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#161616]/60 backdrop-blur-sm">
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl border border-[#e0e0e0]"
                      >
                        {!createdUserQR ? (
                          <>
                            <h3 className="text-xl font-semibold text-[#161616] tracking-normal mb-6">ESTABLISH IDENTITY</h3>
                            <form onSubmit={handleCreateUser} className="space-y-4">
                              <div>
                                <label className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2 px-1 text-left">Laboratory Email</label>
                                <input
                                  type="email" required value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)}
                                  className="w-full px-6 py-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-sm focus:outline-none focus:border-arclogi-primary"
                                  placeholder="researcher@arclogi.com"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2 px-1 text-left">Access Key</label>
                                <input
                                  type="password" required value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)}
                                  className="w-full px-6 py-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-sm focus:outline-none focus:border-arclogi-primary"
                                  placeholder="••••••••"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2 px-1 text-left">Clearance Level</label>
                                <select
                                  value={newUserRole} onChange={e => setNewUserRole(e.target.value)}
                                  className="w-full px-6 py-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-sm font-semibold focus:outline-none"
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
                                  className="flex-1 py-4 bg-[#e0e0e0] text-[#525252] rounded-xl font-semibold uppercase tracking-widest text-[10px] hover:bg-[#e0e0e0] transition-all"
                                >
                                  Abort
                                </button>
                                <button
                                  type="submit"
                                  className="flex-2 py-4 bg-arclogi-primary text-white rounded-xl font-semibold uppercase tracking-widest text-[10px] hover:bg-[#0353e9] transition-all shadow-lg shadow-arclogi-primary/20"
                                >
                                  Commit Identity
                                </button>
                              </div>
                            </form>
                          </>
                        ) : (
                          <div className="text-center">
                            <h3 className="text-xl font-semibold text-[#161616] tracking-normal mb-4 text-center">AUTHENTICATION ESTABLISHED</h3>
                            <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest mb-6">Identity: {newUserEmail}</p>
                            <div className="bg-white p-4 rounded-3xl border border-[#e0e0e0] shadow-inner inline-block mb-6">
                              <img src={createdUserQR} alt="2FA QR" className="w-48 h-48" />
                            </div>
                            <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest mb-2">Manual Verification Key</p>
                            <p className="text-xs font-mono bg-[#f4f4f4] p-3 rounded-xl border border-[#e0e0e0] mb-8 select-all">{createdUserSecret}</p>
                            <button
                              onClick={() => {
                                setIsCreatingUser(false);
                                setCreatedUserQR(null);
                                setCreatedUserSecret(null);
                                setNewUserEmail("");
                                setNewUserPassword("");
                                fetchData();
                              }}
                              className="w-full py-4 bg-[#161616] text-white rounded-xl font-semibold uppercase tracking-widest text-xs hover:bg-arclogi-primary transition-all shadow-xl"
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
              {activeView === 'billing' && <UpgradeRequestsView token={token} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </PageTransition>
  );
};

export default Admin;
