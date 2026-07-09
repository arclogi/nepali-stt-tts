import React, { useState } from 'react';
import axios from 'axios';
import { Database, UploadCloud, RefreshCw, Archive, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { API_BASE_URL } from '../utils/config';
import { errorDetail } from '../utils/errors';
import clsx from 'clsx';

interface Dataset {
    id: string;
    name: string;
    description: string;
    path: string;
    size_bytes: number;
    sample_count: number;
    format: string;
}

export const DatasetManagement = ({ datasets, onRefresh }: { datasets: Dataset[], onRefresh: () => void }) => {
    const [file, setFile] = useState<File | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [uploading, setUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [statusMessage, setStatusMessage] = useState("");

    const token = localStorage.getItem('arclogi_token');

    const handleDelete = async (id: string) => {
        if (!token || !window.confirm("Are you sure you want to remove this dataset and all associated files?")) return;
        try {
            await axios.delete(`${API_BASE_URL}/mlops/datasets/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            onRefresh();
        } catch (err) {
            console.error("Delete error:", err);
            alert("Failed to delete dataset.");
        }
    };

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file || !name || !token) return;

        setUploading(true);
        setUploadStatus('idle');
        setStatusMessage("");

        const formData = new FormData();
        formData.append("file", file);
        formData.append("name", name);
        formData.append("description", description);

        try {
            const res = await axios.post(`${API_BASE_URL}/mlops/datasets/upload`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            });
            setUploadStatus('success');
            setStatusMessage(res.data.message || "Dataset uploaded successfully.");
            setFile(null);
            setName("");
            setDescription("");
            onRefresh();
        } catch (err: unknown) {
            console.error("Upload error:", err);
            setUploadStatus('error');
            // Flatten FastAPI 422 arrays / structured details to a string so the
            // status banner can render them safely (audit M).
            setStatusMessage(errorDetail(err, "An error occurred during upload."));
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
            <div className="bg-white border border-[#e0e0e0] rounded-[2.5rem] p-8 shadow-sm text-left lg:col-span-1">
                <h3 className="text-sm font-semibold uppercase tracking-widest text-[#6f6f6f] mb-6 flex items-center">
                    <UploadCloud className="h-4 w-4 mr-2" /> Ingest Dataset
                </h3>
                <form onSubmit={handleUpload} className="space-y-4">
                    <div>
                        <label className="text-[9px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2">Dataset Identity (Name)</label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. Nepali_Common_Voice_V2"
                            className="w-full px-4 py-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-xs font-semibold focus:outline-none focus:border-arclogi-primary"
                        />
                    </div>
                    <div>
                        <label className="text-[9px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2">Description</label>
                        <input
                            type="text"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Optional context..."
                            className="w-full px-4 py-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-xs font-semibold focus:outline-none focus:border-arclogi-primary"
                        />
                    </div>
                    <div>
                        <label className="text-[9px] font-semibold text-[#6f6f6f] uppercase tracking-widest block mb-2">Payload (ZIP Archive)</label>
                        <input
                            type="file"
                            accept=".zip"
                            required
                            onChange={e => setFile(e.target.files?.[0] || null)}
                            className="w-full px-4 py-2 bg-[#f4f4f4] border border-[#e0e0e0] rounded-xl text-xs font-semibold focus:outline-none file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-[10px] file:font-semibold file:uppercase file:bg-arclogi-primary file:text-white"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={uploading || !file || !name}
                        className={clsx(
                            "w-full py-4 text-white rounded-xl font-semibold uppercase tracking-widest text-xs transition-all shadow-lg mt-4",
                            uploading ? "bg-[#8d8d8d] cursor-not-allowed" : "bg-arclogi-primary hover:bg-[#0353e9] shadow-arclogi-primary/30"
                        )}
                    >
                        {uploading ? "Extracting..." : "Transmit Payload"}
                    </button>

                    {uploadStatus === 'success' && (
                        <div className="flex items-center space-x-2 text-green-600 bg-green-50 p-3 rounded-xl mt-4">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-[10px] font-semibold uppercase tracking-widest">{statusMessage}</span>
                        </div>
                    )}
                    {uploadStatus === 'error' && (
                        <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-xl mt-4">
                            <AlertCircle className="h-4 w-4" />
                            <span className="text-[10px] font-semibold uppercase tracking-widest">{statusMessage}</span>
                        </div>
                    )}
                </form>
            </div>

            <div className="lg:col-span-2 bg-white border border-[#e0e0e0] rounded-[2.5rem] p-8 shadow-sm text-left">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-semibold uppercase tracking-widest text-[#6f6f6f] flex items-center">
                        <Database className="h-4 w-4 mr-2" /> Dataset Registry
                    </h3>
                    <button onClick={onRefresh} className="p-2 text-[#8d8d8d] hover:text-arclogi-primary transition-colors">
                        <RefreshCw className="h-4 w-4" />
                    </button>
                </div>
                <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
                    {datasets.length > 0 ? datasets.map((d, i) => (
                        <div key={i} className="flex items-center justify-between p-4 bg-[#f4f4f4] rounded-2xl border border-[#e0e0e0] group">
                            <div className="flex items-center space-x-4">
                                <div className="p-3 bg-white rounded-xl shadow-sm border border-[#e0e0e0] text-arclogi-primary">
                                    <Archive className="h-5 w-5" />
                                </div>
                                <div>
                                    <h4 className="font-semibold text-sm uppercase text-[#161616]">{d.name}</h4>
                                    <p className="text-[9px] font-semibold text-[#6f6f6f] uppercase tracking-widest mt-1">
                                        {d.sample_count} Samples • {(d.size_bytes / (1024 * 1024)).toFixed(2)} MB
                                    </p>
                                    <p className="text-[9px] font-medium text-[#6f6f6f] mt-1 truncate max-w-xs">{d.path}</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-2">
                                <span className="px-2 py-1 bg-[#edf5ff] text-arclogi-primary rounded-lg text-[9px] font-semibold uppercase">{d.format}</span>
                                <button 
                                    onClick={() => handleDelete(d.id)}
                                    className="p-2 text-[#8d8d8d] hover:text-red-500 transition-colors"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    )) : (
                        <div className="h-40 flex items-center justify-center text-[#6f6f6f] font-semibold uppercase tracking-widest text-xs border-2 border-dashed border-[#e0e0e0] rounded-[2rem]">
                            No datasets in registry.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
