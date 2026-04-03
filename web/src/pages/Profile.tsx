
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { ShieldCheck, ShieldAlert, Key, Smartphone, Loader2, CheckCircle2, User, Mail, Fingerprint, Camera } from 'lucide-react';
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
        } catch (err) {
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
            } catch (err) {
                setError("Failed to upload image.");
            } finally {
                setIsUpdating(false);
            }
        };
        reader.readAsDataURL(file);
    };

    useEffect(() => {
        fetchProfile();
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
        } catch (err) {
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
        } catch (err) {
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
        } catch (err) {
            setError("Failed to disable security protocol.");
        } finally {
            setIs2faLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <Loader2 className="h-8 w-8 text-arclogi-primary animate-spin" />
            </div>
        );
    }

    return (
        <PageTransition>
            <div className="min-h-screen pt-28 pb-12 px-4 relative overflow-hidden bg-[#FDFDFF]">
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
                                className="bg-white border border-slate-200 rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-8 shadow-sm text-center relative group"
                            >
                                <div className="relative inline-block mx-auto mb-6">
                                    <div className="w-24 h-24 bg-arclogi-primary/10 rounded-full flex items-center justify-center border-4 border-white shadow-lg overflow-hidden">
                                        {user?.profile_picture ? (
                                            <img src={user.profile_picture} alt="Profile" className="w-full h-full object-cover" />
                                        ) : (
                                            <User className="h-10 w-10 text-arclogi-primary" />
                                        )}
                                    </div>
                                    <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 p-2 bg-white rounded-full shadow-md border border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors">
                                        <Camera className="h-3 w-3 text-slate-500" />
                                        <input id="avatar-upload" type="file" className="hidden" accept="image/*" onChange={handlePictureUpload} />
                                    </label>

                                </div>
                                <h2 className="text-xl font-bold text-gray-900 mb-1">{user?.full_name || "Laboratory Identity"}</h2>
                                <p className="text-[10px] font-black text-arclogi-primary uppercase tracking-[0.2em] mb-6">{user?.role}</p>
                                
                                <div className="space-y-3 text-left">
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                        <div className="flex items-center text-slate-400 mb-1">
                                            <Mail className="h-3 w-3 mr-2" />
                                            <span className="text-[9px] font-bold uppercase tracking-wider">Email Archive</span>
                                        </div>
                                        <p className="text-xs font-bold text-gray-700 truncate">{user?.email}</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                        <div className="flex items-center text-slate-400 mb-1">
                                            <Fingerprint className="h-3 w-3 mr-2" />
                                            <span className="text-[9px] font-bold uppercase tracking-wider">Security Clearance</span>
                                        </div>
                                        <p className="text-xs font-bold text-gray-700 capitalize">{user?.role.replace('_', ' ')}</p>
                                    </div>
                                </div>
                            </motion.div>
                        </div>

                        {/* Security Management & Info */}
                        <div className="md:col-span-8 space-y-4 md:space-y-6">
                            <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-white border border-slate-200 rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-xl"
                            >
                                <div className="flex items-center justify-between mb-6 md:mb-8">
                                    <div>
                                        <h1 className="text-2xl md:text-3xl font-black text-gray-900 uppercase italic tracking-tighter">Identity Metadata</h1>
                                        <p className="text-slate-500 font-medium text-[10px] md:text-xs mt-1">Configure your laboratory presence.</p>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Full Name</label>
                                            <input 
                                                type="text" 
                                                value={fullName}
                                                onChange={(e) => setFullName(e.target.value)}
                                                className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-gray-700 focus:outline-none focus:border-arclogi-primary/30 transition-all"
                                                placeholder="Dr. John Doe"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Bio / Professional Brief</label>
                                            <textarea 
                                                value={bio}
                                                onChange={(e) => setBio(e.target.value)}
                                                className="w-full h-32 px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium text-gray-700 focus:outline-none focus:border-arclogi-primary/30 transition-all resize-none"
                                                placeholder="Neural architecture specialist..."
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end">
                                        <MagneticButton 
                                            onClick={handleUpdateProfile}
                                            disabled={isUpdating}
                                            className="px-10 py-3 bg-gray-900 text-white rounded-full text-xs font-bold uppercase tracking-widest hover:bg-arclogi-primary transition-all shadow-lg"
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
                                className="bg-white border border-slate-200 rounded-[2.5rem] p-10 shadow-xl"
                            >
                                <div className="flex items-center justify-between mb-10">
                                    <div>
                                        <h2 className="text-2xl font-black text-gray-900 uppercase italic tracking-tighter">Security Vault</h2>
                                        <p className="text-slate-500 font-medium text-xs mt-1">Manage multi-factor authentication protocols.</p>
                                    </div>
                                    <div className={clsx(
                                        "p-3 rounded-2xl border",
                                        user?.is_2fa_enabled ? "bg-green-50 border-green-100 text-green-600" : "bg-orange-50 border-orange-100 text-orange-600"
                                    )}>
                                        {user?.is_2fa_enabled ? <ShieldCheck className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
                                    </div>
                                </div>

                                {error && (
                                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-xs font-bold flex items-center">
                                        <ShieldAlert className="h-4 w-4 mr-3" />
                                        {error}
                                    </motion.div>
                                )}

                                {success && (
                                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6 p-4 bg-green-50 border border-green-100 text-green-600 rounded-2xl text-xs font-bold flex items-center">
                                        <CheckCircle2 className="h-4 w-4 mr-3" />
                                        {success}
                                    </motion.div>
                                )}

                                <div className="space-y-8">
                                    <section>
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="space-y-1">
                                                <h3 className="text-lg font-bold text-gray-900 flex items-center">
                                                    <Smartphone className="h-5 w-5 mr-3 text-slate-400" />
                                                    Two-Factor Authentication (TOTP)
                                                </h3>
                                                <p className="text-sm text-slate-500 max-w-md">Add an extra layer of security using an authenticator app (Google Authenticator, Authy, etc).</p>
                                            </div>
                                            {!user?.is_2fa_enabled && !setupData && (
                                                <MagneticButton 
                                                    onClick={initiate2faSetup}
                                                    disabled={is2faLoading}
                                                    className="px-6 py-2.5 bg-gray-900 text-white rounded-full text-xs font-bold uppercase tracking-widest hover:bg-arclogi-primary transition-all shadow-lg"
                                                >
                                                    Enable
                                                </MagneticButton>
                                            )}
                                            {user?.is_2fa_enabled && (
                                                <button 
                                                    onClick={disable2fa}
                                                    disabled={is2faLoading}
                                                    className="px-6 py-2.5 bg-red-50 text-red-600 border border-red-100 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all"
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
                                                    className="mt-8 p-8 bg-slate-50 rounded-[2rem] border border-slate-100 border-dashed relative overflow-hidden"
                                                >
                                                    <div className="grid md:grid-cols-2 gap-8 items-center">
                                                        <div className="flex flex-col items-center space-y-4">
                                                            <div className="bg-white p-4 rounded-3xl shadow-md border border-slate-200">
                                                                <img src={setupData.qr_code} alt="QR Code" className="w-40 h-40" />
                                                            </div>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scan with Authenticator</p>
                                                        </div>
                                                        <div className="space-y-6">
                                                            <div>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Manual Entry Key</p>
                                                                <code className="block p-3 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-arclogi-primary select-all">
                                                                    {setupData.manual_secret}
                                                                </code>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Verify Verification Code</p>
                                                                <input 
                                                                    type="text" 
                                                                    value={verificationToken}
                                                                    onChange={(e) => setVerificationToken(e.target.value)}
                                                                    placeholder="000000"
                                                                    maxLength={6}
                                                                    className="w-full px-5 py-3 bg-white border border-slate-200 rounded-xl text-center text-xl font-bold tracking-[0.5em] focus:outline-none focus:border-arclogi-primary"
                                                                />
                                                                <div className="flex gap-3 pt-2">
                                                                    <button 
                                                                        onClick={() => setSetup2faData(null)}
                                                                        className="flex-1 py-3 text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                    <button 
                                                                        onClick={confirm2fa}
                                                                        disabled={verificationToken.length !== 6 || is2faLoading}
                                                                        className="flex-1 py-3 bg-arclogi-primary text-white rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                                                                    >
                                                                        Confirm Setup
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </section>

                                    <div className="h-px bg-slate-100" />

                                    <section className="opacity-50 pointer-events-none">
                                        <div className="flex items-center justify-between">
                                            <div className="space-y-1">
                                                <h3 className="text-lg font-bold text-gray-900 flex items-center">
                                                    <Key className="h-5 w-5 mr-3 text-slate-400" />
                                                    Session Governance
                                                </h3>
                                                <p className="text-sm text-slate-500">Revoke all active sessions except for this machine.</p>
                                            </div>
                                            <button className="px-6 py-2.5 text-xs font-bold text-slate-400 uppercase tracking-widest">Revoke Others</button>
                                        </div>
                                    </section>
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
