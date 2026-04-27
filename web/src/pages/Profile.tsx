
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { ShieldCheck, ShieldAlert, Smartphone, Loader2, CheckCircle2, User, Mail, Fingerprint, Camera, Mic, Volume2, RefreshCw } from 'lucide-react';
import { PageTransition, MagneticButton, NeuralGrid, FloatingOrbs, NoiseTexture } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';

interface UserProfile {
    email: string;
    role: string;
    full_name?: string;
    bio?: string;
    profile_picture?: string;
    is_2fa_enabled: boolean;
}

interface HistoryRecord {
    id: string | number;
    service: 'asr' | 'tts';
    timestamp: string;
    content: string;
}

const Profile = () => {
    const [user, setUser] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [is2faLoading, setIs2faLoading] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    
    // Form States
    const [fullName, setFullName] = useState("");
    const [bio, setBio] = useState("");
    
    const [setupData, setSetup2faData] = useState<{ qr_code: string; manual_secret: string } | null>(null);
    const [verificationToken, setVerificationToken] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryRecord[]>([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem('arclogi_token');
            const response = await axios.get(`${API_BASE_URL}/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = response.data;
            setUser(data);
            setFullName(data.full_name || "");
            setBio(data.bio || "");
        } catch (err) {
            console.error("Failed to fetch profile", err);
            setError("Session expired or laboratory connection lost.");
        } finally {
            setIsLoading(false);
        }
    };

    const fetchHistory = async () => {
        setIsHistoryLoading(true);
        try {
            const token = localStorage.getItem('arclogi_token');
            const response = await axios.get(`${API_BASE_URL}/auth/history`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHistory(response.data.history || []);
        } catch (err) {
            console.error("Failed to fetch history", err);
        } finally {
            setIsHistoryLoading(false);
        }
    };

    const handleUpdateProfile = async () => {
        setIsUpdating(true);
        setError(null);
        setSuccess(null);
        try {
            const token = localStorage.getItem('arclogi_token');
            const res = await axios.patch(`${API_BASE_URL}/auth/me`, {
                full_name: fullName,
                bio: bio
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            
            if (res.data.access_token) {
                localStorage.setItem('arclogi_token', res.data.access_token);
            }
            
            setSuccess("Identity profile updated.");
            fetchProfile();
        } catch {
            setError("Failed to update profile metadata.");
        } finally {
            setIsUpdating(false);
        }
    };

    const handlePictureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
            setError("Image too large. Max 2MB.");
            return;
        }

        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;
            setIsUpdating(true);
            try {
                const token = localStorage.getItem('arclogi_token');
                const res = await axios.post(`${API_BASE_URL}/auth/me/picture`, {
                    picture: base64String
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                
                if (res.data.access_token) {
                    localStorage.setItem('arclogi_token', res.data.access_token);
                }
                
                setSuccess("Neural avatar synchronized.");
                fetchProfile();
            } catch {
                setError("Failed to upload image.");
            } finally {
                setIsUpdating(false);
            }
        };
        reader.readAsDataURL(file);
    };

    useEffect(() => {
        fetchProfile();
        fetchHistory();
        // Refresh Neural Archive when the user returns to the tab — covers the
        // "ran ASR/TTS in another tab, expect the entry to appear" flow.
        const onFocus = () => fetchHistory();
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
    }, []);

    const initiate2faSetup = async () => {
        setIs2faLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('arclogi_token');
            const response = await axios.post(`${API_BASE_URL}/auth/2fa/setup`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSetup2faData(response.data);
        } catch {
            setError("Failed to initiate secure protocol setup.");
        } finally {
            setIs2faLoading(false);
        }
    };

    const confirm2fa = async () => {
        if (!setupData || !verificationToken) return;
        setIs2faLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('arclogi_token');
            await axios.post(`${API_BASE_URL}/auth/2fa/confirm`, {
                secret: setupData.manual_secret,
                token: verificationToken
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSuccess("Identity vault secured with 2FA.");
            setSetup2faData(null);
            setVerificationToken("");
            fetchProfile();
        } catch {
            setError("Verification failed. Protocol rejected.");
        } finally {
            setIs2faLoading(false);
        }
    };

    const disable2fa = async () => {
        if (!window.confirm("WARNING: Disabling 2FA reduces identity security. Proceed?")) return;
        setIs2faLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem('arclogi_token');
            await axios.post(`${API_BASE_URL}/auth/2fa/disable`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSuccess("2FA security layer removed.");
            fetchProfile();
        } catch {
            setError("Failed to disable security protocol.");
        } finally {
            setIs2faLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f4f4f4]">
                <Loader2 className="h-8 w-8 text-arclogi-primary animate-spin" />
            </div>
        );
    }

    return (
        <PageTransition>
            <div className="min-h-screen pt-28 pb-12 px-4 relative overflow-hidden bg-white">
                <NeuralGrid />
                <FloatingOrbs />
                <NoiseTexture />

                <div className="max-w-4xl mx-auto relative z-10 px-2 md:px-0">
                    <div className="grid md:grid-cols-12 gap-6 md:gap-8">
                        {/* Profile Info */}
                        <div className="md:col-span-4 space-y-6">
                            <motion.div 
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                className="bg-white border border-[#c6c6c6] rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-8 shadow-sm text-center relative group"
                            >
                                <div className="relative inline-block mx-auto mb-6">
                                    <div className="w-24 h-24 bg-arclogi-primary/10 rounded-full flex items-center justify-center border-4 border-white shadow-lg overflow-hidden">
                                        {user?.profile_picture ? (
                                            <img src={user.profile_picture} alt="Profile" className="w-full h-full object-cover" />
                                        ) : (
                                            <User className="h-10 w-10 text-arclogi-primary" />
                                        )}
                                    </div>
                                    <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 p-2 bg-white rounded-full shadow-md border border-[#e0e0e0] cursor-pointer hover:bg-[#f4f4f4] transition-colors">
                                        <Camera className="h-3 w-3 text-[#525252]" />
                                        <input id="avatar-upload" type="file" className="hidden" accept="image/*" onChange={handlePictureUpload} />
                                    </label>

                                </div>
                                <h2 className="text-xl font-semibold text-[#161616] mb-1">{user?.full_name || "Laboratory Identity"}</h2>
                                <p className="text-[10px] font-semibold text-arclogi-primary uppercase tracking-[0.2em] mb-6">{user?.role}</p>
                                
                                <div className="space-y-3 text-left">
                                    <div className="p-4 rounded-2xl bg-[#f4f4f4] border border-[#e0e0e0]">
                                        <div className="flex items-center text-[#6f6f6f] mb-1">
                                            <Mail className="h-3 w-3 mr-2" />
                                            <span className="text-[9px] font-semibold uppercase tracking-wider">Email Archive</span>
                                        </div>
                                        <p className="text-xs font-semibold text-[#525252] truncate">{user?.email}</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-[#f4f4f4] border border-[#e0e0e0]">
                                        <div className="flex items-center text-[#6f6f6f] mb-1">
                                            <Fingerprint className="h-3 w-3 mr-2" />
                                            <span className="text-[9px] font-semibold uppercase tracking-wider">Security Clearance</span>
                                        </div>
                                        <p className="text-xs font-semibold text-[#525252] capitalize">{user?.role.replace('_', ' ')}</p>
                                    </div>
                                </div>
                            </motion.div>
                        </div>

                        {/* Security Management & Info */}
                        <div className="md:col-span-8 space-y-4 md:space-y-6">
                            <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-white border border-[#c6c6c6] rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-xl"
                            >
                                <div className="flex items-center justify-between mb-6 md:mb-8">
                                    <div>
                                        <h1 className="text-2xl md:text-3xl font-semibold text-[#161616] uppercase tracking-normal">Identity Metadata</h1>
                                        <p className="text-[#525252] font-medium text-[10px] md:text-xs mt-1">Configure your laboratory presence.</p>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-semibold uppercase tracking-widest text-[#6f6f6f] ml-2">Full Name</label>
                                            <input 
                                                type="text" 
                                                value={fullName}
                                                onChange={(e) => setFullName(e.target.value)}
                                                className="w-full px-6 py-4 bg-[#f4f4f4] border border-[#e0e0e0] rounded-2xl text-sm font-semibold text-[#525252] focus:outline-none focus:border-arclogi-primary/30 transition-all"
                                                placeholder="Dr. John Doe"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-semibold uppercase tracking-widest text-[#6f6f6f] ml-2">Bio / Professional Brief</label>
                                            <textarea 
                                                value={bio}
                                                onChange={(e) => setBio(e.target.value)}
                                                className="w-full h-32 px-6 py-4 bg-[#f4f4f4] border border-[#e0e0e0] rounded-2xl text-sm font-medium text-[#525252] focus:outline-none focus:border-arclogi-primary/30 transition-all resize-none"
                                                placeholder="Neural architecture specialist..."
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end">
                                        <MagneticButton 
                                            onClick={handleUpdateProfile}
                                            disabled={isUpdating}
                                            className="px-10 py-3 bg-[#161616] text-white rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-arclogi-primary transition-all shadow-lg"
                                        >
                                            {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Synchronize Profile"}
                                        </MagneticButton>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="bg-white border border-[#c6c6c6] rounded-[2.5rem] p-10 shadow-xl"
                            >
                                <div className="flex items-center justify-between mb-10">
                                    <div>
                                        <h2 className="text-2xl font-semibold text-[#161616] uppercase tracking-normal">Security Vault</h2>
                                        <p className="text-[#525252] font-medium text-xs mt-1">Manage multi-factor authentication protocols.</p>
                                    </div>
                                    <div className={clsx(
                                        "p-3 rounded-2xl border",
                                        user?.is_2fa_enabled ? "bg-green-50 border-green-100 text-green-600" : "bg-orange-50 border-orange-100 text-orange-600"
                                    )}>
                                        {user?.is_2fa_enabled ? <ShieldCheck className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
                                    </div>
                                </div>

                                {error && (
                                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-xs font-semibold flex items-center">
                                        <ShieldAlert className="h-4 w-4 mr-3" />
                                        {error}
                                    </motion.div>
                                )}

                                {success && (
                                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6 p-4 bg-green-50 border border-green-100 text-green-600 rounded-2xl text-xs font-semibold flex items-center">
                                        <CheckCircle2 className="h-4 w-4 mr-3" />
                                        {success}
                                    </motion.div>
                                )}

                                <div className="space-y-8">
                                    <section>
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="space-y-1">
                                                <h3 className="text-lg font-semibold text-[#161616] flex items-center">
                                                    <Smartphone className="h-5 w-5 mr-3 text-[#6f6f6f]" />
                                                    Two-Factor Authentication (TOTP)
                                                </h3>
                                                <p className="text-sm text-[#525252] max-w-md">Add an extra layer of security using an authenticator app (Google Authenticator, Authy, etc).</p>
                                            </div>
                                            {!user?.is_2fa_enabled && !setupData && (
                                                <MagneticButton 
                                                    onClick={initiate2faSetup}
                                                    disabled={is2faLoading}
                                                    className="px-6 py-2.5 bg-[#161616] text-white rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-arclogi-primary transition-all shadow-lg"
                                                >
                                                    Enable
                                                </MagneticButton>
                                            )}
                                            {user?.is_2fa_enabled && (
                                                <button 
                                                    onClick={disable2fa}
                                                    disabled={is2faLoading}
                                                    className="px-6 py-2.5 bg-red-50 text-red-600 border border-red-100 rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all"
                                                >
                                                    {is2faLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Disable"}
                                                </button>
                                            )}
                                        </div>

                                        <AnimatePresence>
                                            {setupData && (
                                                <motion.div 
                                                    initial={{ opacity: 0, height: 0 }}
                                                    animate={{ opacity: 1, height: 'auto' }}
                                                    exit={{ opacity: 0, height: 0 }}
                                                    className="mt-8 p-8 bg-[#f4f4f4] rounded-[2rem] border border-[#e0e0e0] border-dashed relative overflow-hidden"
                                                >
                                                    <div className="grid md:grid-cols-2 gap-8 items-center">
                                                        <div className="flex flex-col items-center space-y-6">
                                                            <div className="relative group">
                                                                <div className="bg-white p-5 rounded-[2.5rem] shadow-2xl border border-[#e0e0e0] relative z-10">
                                                                    <img src={setupData.qr_code} alt="QR Code" className="w-48 h-48 rounded-2xl" />
                                                                </div>
                                                                <div className="absolute inset-0 bg-arclogi-primary/20 -z-10 group-hover:bg-arclogi-primary/30 transition-colors" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-[0.2em] mb-1">Step 1</p>
                                                                <p className="text-xs font-semibold text-[#525252]">Scan with Authenticator App</p>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-8">
                                                            <div className="space-y-3">
                                                                <div className="flex items-center justify-between px-1">
                                                                    <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-[0.2em]">Manual Entry Key</p>
                                                                    <button 
                                                                        onClick={() => {
                                                                            navigator.clipboard.writeText(setupData.manual_secret);
                                                                            setSuccess("Neural key copied to clipboard.");
                                                                            setTimeout(() => setSuccess(null), 3000);
                                                                        }}
                                                                        className="text-[10px] font-semibold text-arclogi-primary hover:underline"
                                                                    >
                                                                        Copy Key
                                                                    </button>
                                                                </div>
                                                                <div className="block p-4 bg-white border border-[#c6c6c6] rounded-2xl text-sm font-mono font-semibold text-[#161616] shadow-sm text-center tracking-wider">
                                                                    {setupData.manual_secret}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-4">
                                                                <div className="text-center">
                                                                    <p className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-[0.2em] mb-4">Step 2: Verification</p>
                                                                </div>
                                                                <input 
                                                                    type="text" 
                                                                    value={verificationToken}
                                                                    onChange={(e) => setVerificationToken(e.target.value.replace(/\D/g, ''))}
                                                                    placeholder="000 000"
                                                                    maxLength={6}
                                                                    className="w-full px-5 py-5 bg-white border-2 border-[#e0e0e0] rounded-3xl text-center text-3xl font-semibold tracking-[0.3em] text-arclogi-primary focus:outline-none focus:border-arclogi-primary shadow-inner"
                                                                />
                                                                <div className="flex gap-4 pt-2">
                                                                    <button 
                                                                        onClick={() => setSetup2faData(null)}
                                                                        className="flex-1 py-4 text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest hover:text-red-500 transition-colors"
                                                                    >
                                                                        Abort Protocol
                                                                    </button>
                                                                    <MagneticButton 
                                                                        onClick={confirm2fa}
                                                                        disabled={verificationToken.length !== 6 || is2faLoading}
                                                                        className="flex-[2] py-4 bg-[#161616] text-white rounded-2xl text-[10px] font-semibold uppercase tracking-widest shadow-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-arclogi-primary"
                                                                    >
                                                                        {is2faLoading ? "Verifying..." : "Establish Security"}
                                                                    </MagneticButton>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </section>


                                </div>
                            </motion.div>

                            <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="bg-white border border-[#c6c6c6] rounded-[2.5rem] p-10 shadow-xl overflow-hidden"
                            >
                                <div className="flex items-center justify-between mb-8">
                                    <div>
                                        <h2 className="text-2xl font-semibold text-[#161616] uppercase tracking-normal">Neural Archive</h2>
                                        <p className="text-[#525252] font-medium text-xs mt-1">Auto-saved TTS inputs and ASR transcriptions for your account.</p>
                                    </div>
                                    <div className="flex items-center space-x-3 text-[#6f6f6f]">
                                        <span className="text-[10px] font-semibold uppercase tracking-widest">{history.length} Records</span>
                                        <button
                                            onClick={fetchHistory}
                                            disabled={isHistoryLoading}
                                            className="p-2 rounded-full border border-[#e0e0e0] hover:border-arclogi-primary/40 hover:text-arclogi-primary transition-colors disabled:opacity-40"
                                            title="Refresh archive"
                                            aria-label="Refresh Neural Archive"
                                        >
                                            <RefreshCw className={clsx("h-3.5 w-3.5", isHistoryLoading && "animate-spin")} />
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                                    {history.length === 0 && !isHistoryLoading ? (
                                        <div className="py-20 text-center border-2 border-dashed border-[#e0e0e0] rounded-3xl">
                                            <p className="text-[10px] font-semibold text-[#8d8d8d] uppercase tracking-[0.2em]">Archival vaults empty</p>
                                        </div>
                                    ) : (
                                        history.map((record, idx) => (
                                            <motion.div 
                                                initial={{ opacity: 0, x: -10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: idx * 0.05 }}
                                                key={record.id}
                                                className="group p-5 bg-[#f4f4f4] hover:bg-white border border-[#e0e0e0] hover:border-arclogi-primary/20 rounded-2xl transition-all shadow-sm hover:shadow-md"
                                            >
                                                <div className="flex items-start justify-between mb-3">
                                                    <div className="flex items-center">
                                                        <div className={clsx(
                                                            "p-2 rounded-xl mr-3",
                                                            record.service === 'asr'
                                                                ? "bg-arclogi-primary/10 text-arclogi-primary"
                                                                : "bg-[#161616] text-white"
                                                        )}>
                                                            {record.service === 'asr' ? <Mic className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                                                        </div>
                                                        <span className={clsx(
                                                            "text-[10px] font-semibold uppercase tracking-widest",
                                                            record.service === 'asr' ? "text-arclogi-primary" : "text-[#161616]"
                                                        )}>
                                                            {record.service === 'asr' ? "ASR · Output" : "TTS · Input"}
                                                        </span>
                                                    </div>
                                                    <span className="text-[8px] font-semibold text-[#8d8d8d] uppercase tracking-widest">
                                                        {new Date(record.timestamp).toLocaleString()}
                                                    </span>
                                                </div>
                                                <p className="text-sm font-semibold text-[#525252] leading-relaxed">
                                                    "{record.content}"
                                                </p>
                                            </motion.div>
                                        ))
                                    )}
                                </div>
                            </motion.div>
                        </div>
                    </div>
                </div>
            </div>
        </PageTransition>
    );
};

export default Profile;
