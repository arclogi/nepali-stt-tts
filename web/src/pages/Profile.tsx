
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { ShieldCheck, ShieldAlert, Smartphone, Loader2, CheckCircle2, User, Mail, Camera, Mic, Volume2, RefreshCw, Pencil, X } from 'lucide-react';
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
    const [isEditing, setIsEditing] = useState(false);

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
            setIsEditing(false);
            fetchProfile();
        } catch {
            setError("Failed to update profile metadata.");
        } finally {
            setIsUpdating(false);
        }
    };

    const handleCancelEdit = () => {
        setFullName(user?.full_name || "");
        setBio(user?.bio || "");
        setIsEditing(false);
        setError(null);
        setSuccess(null);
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
            <div className="min-h-screen flex items-center justify-center bg-[#161616] relative overflow-hidden">
                <NeuralGrid />
                <Loader2 className="h-8 w-8 text-arclogi-primary animate-spin relative z-10" />
            </div>
        );
    }

    return (
        <PageTransition>
            <div className="carbon-page relative overflow-hidden bg-white">
                <NeuralGrid />
                <FloatingOrbs />
                <NoiseTexture />

                <div className="carbon-container relative z-10 py-6 md:py-10">

                    {/* ─── Identity banner ─── */}
                    <header className="mb-4 border border-[#e0e0e0] bg-white">
                        {/* Top strip — context label + live session state */}
                        <div className="flex items-center justify-between border-b border-[#e0e0e0] px-6 py-2.5 md:px-8">
                            <span className="carbon-label inline-flex items-center gap-2 text-arclogi-primary">
                                <User className="h-3.5 w-3.5" /> Account
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#24a148]" />
                                <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#525252]">Active session</span>
                            </span>
                        </div>

                        <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center md:p-8">
                            {/* Avatar with a discoverable upload badge */}
                            <div className="relative flex-shrink-0">
                                <div className="flex h-20 w-20 items-center justify-center overflow-hidden border border-arclogi-primary/30 bg-[#edf5ff]">
                                    {user?.profile_picture ? (
                                        <img src={user.profile_picture} alt="Profile" className="h-full w-full object-cover" />
                                    ) : (
                                        <User className="h-8 w-8 text-arclogi-primary" />
                                    )}
                                </div>
                                <label
                                    htmlFor="avatar-upload"
                                    className="absolute -bottom-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center border border-[#e0e0e0] bg-white text-arclogi-primary transition-colors hover:bg-arclogi-primary hover:text-white"
                                    title="Update profile photo"
                                >
                                    <Camera className="h-3.5 w-3.5" />
                                    <input id="avatar-upload" type="file" className="hidden" accept="image/*" onChange={handlePictureUpload} />
                                </label>
                            </div>

                            {/* Name / role / email */}
                            <div className="min-w-0 flex-1">
                                <h1 className="truncate text-3xl font-semibold text-[#161616] md:text-4xl">
                                    {user?.full_name || user?.email?.split('@')[0] || 'Profile'}
                                </h1>
                                <div className="mt-2 flex flex-wrap items-center gap-3">
                                    <span className="carbon-tag capitalize">{user?.role.replace('_', ' ')}</span>
                                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525252]">
                                        <Mail className="h-3.5 w-3.5 flex-shrink-0" />{user?.email}
                                    </span>
                                </div>
                            </div>

                            {/* Stats strip */}
                            <div className="grid grid-cols-3 gap-px self-stretch border border-[#e0e0e0] bg-[#e0e0e0] md:self-auto">
                                <div className="flex flex-col justify-center bg-white px-5 py-4 text-center">
                                    <div className="font-mono text-2xl font-normal text-[#161616]">{history.filter(h => h.service === 'asr').length}</div>
                                    <div className="carbon-label mt-1">ASR</div>
                                </div>
                                <div className="flex flex-col justify-center bg-white px-5 py-4 text-center">
                                    <div className="font-mono text-2xl font-normal text-[#161616]">{history.filter(h => h.service === 'tts').length}</div>
                                    <div className="carbon-label mt-1">TTS</div>
                                </div>
                                <div className="flex flex-col justify-center bg-white px-5 py-4 text-center">
                                    <div className={clsx("font-mono text-2xl font-normal", user?.is_2fa_enabled ? "text-[#24a148]" : "text-[#a26500]")}>
                                        {user?.is_2fa_enabled ? "On" : "Off"}
                                    </div>
                                    <div className="carbon-label mt-1">2FA</div>
                                </div>
                            </div>
                        </div>

                        <p className="border-t border-[#e0e0e0] px-6 py-3 text-sm text-[#525252] md:px-8">
                            Manage your identity, security protocols, and neural archive of transcription and synthesis activity.
                        </p>
                    </header>

                    {/* Global notifications */}
                    <AnimatePresence>
                        {(error || success) && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className={clsx(
                                    "mb-4 flex items-center gap-3 border px-4 py-3 text-sm font-semibold",
                                    error
                                        ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]"
                                        : "border-[#24a148] bg-[#defbe6] text-[#0e6027]"
                                )}
                            >
                                {error ? <ShieldAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                                <span>{error || success}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* ─── Identity metadata + Security vault ─── */}
                    <div className="mb-4 grid lg:grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">

                        {/* Identity metadata */}
                        <section className="flex flex-col bg-white p-6 md:p-8">
                            <div className="mb-5 flex items-start justify-between gap-3">
                                <div>
                                    <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                                        <Pencil className="h-3 w-3" /> Identity metadata
                                    </div>
                                    <h2 className="carbon-heading text-xl">Display name and bio</h2>
                                    <p className="text-sm text-[#525252] mt-1">Public-facing fields shown on shared workspace artefacts.</p>
                                </div>
                                <span className="hidden flex-shrink-0 items-center border border-[#e0e0e0] bg-[#f4f4f4] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f] sm:inline-flex">
                                    Public
                                </span>
                            </div>
                            <div className="flex flex-col flex-1 space-y-5">
                                <div>
                                    <label htmlFor="profile-name" className="carbon-label mb-2 block">Full name</label>
                                    <input
                                        id="profile-name"
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        readOnly={!isEditing}
                                        className={clsx(
                                            "carbon-input",
                                            !isEditing && "cursor-default bg-[#f4f4f4] text-[#161616]"
                                        )}
                                        placeholder="e.g. Kritish Dhital"
                                    />
                                </div>
                                <div className="flex-1 flex flex-col">
                                    <label htmlFor="profile-bio" className="carbon-label mb-2 block">Bio</label>
                                    <textarea
                                        id="profile-bio"
                                        value={bio}
                                        onChange={(e) => setBio(e.target.value)}
                                        readOnly={!isEditing}
                                        className={clsx(
                                            "carbon-input carbon-textarea flex-1 min-h-[120px]",
                                            !isEditing && "cursor-default bg-[#f4f4f4] text-[#161616]"
                                        )}
                                        placeholder="Short description shown on shared workspace artefacts."
                                    />
                                </div>
                            </div>
                            <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-[#e0e0e0]">
                                {isEditing && (
                                    <button
                                        onClick={handleCancelEdit}
                                        disabled={isUpdating}
                                        className="inline-flex items-center gap-2 border border-[#c6c6c6] bg-white px-4 py-2.5 text-sm font-semibold text-[#161616] hover:bg-[#f4f4f4] transition-colors disabled:opacity-60"
                                    >
                                        <X className="h-4 w-4" />
                                        Cancel
                                    </button>
                                )}
                                <MagneticButton
                                    onClick={isEditing ? handleUpdateProfile : () => setIsEditing(true)}
                                    disabled={isUpdating}
                                    className="carbon-button min-w-[180px] justify-between disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    <span className="flex items-center gap-2">
                                        {isUpdating
                                            ? <Loader2 className="h-4 w-4 animate-spin" />
                                            : isEditing
                                                ? <CheckCircle2 className="h-4 w-4" />
                                                : <Pencil className="h-4 w-4" />}
                                        {isUpdating ? "Saving" : isEditing ? "Save profile" : "Edit profile"}
                                    </span>
                                </MagneticButton>
                            </div>
                        </section>

                        {/* Security vault */}
                        <section className="flex flex-col bg-white p-6 md:p-8">
                            <div className="mb-5">
                                <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                                    <Smartphone className="h-3 w-3" /> Security vault
                                </div>
                                <h2 className="carbon-heading text-xl">Account security</h2>
                                <p className="text-sm text-[#525252] mt-1">Protect your account with multi-factor authentication.</p>
                            </div>

                            {/* Security status overview */}
                            <div className="mb-5 grid grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                                <div className="bg-white p-4 text-center">
                                    <div className="carbon-label mb-1.5">Account</div>
                                    <div className="font-mono text-sm font-semibold text-[#161616]">Active</div>
                                    <div className="carbon-label mt-1 inline-flex items-center gap-1 text-[#24a148]">
                                        <span className="h-1 w-1 rounded-full bg-[#24a148]" /> Verified
                                    </div>
                                </div>
                                <div className="bg-white p-4 text-center">
                                    <div className="carbon-label mb-1.5">Auth</div>
                                    <div className="font-mono text-sm font-semibold text-[#161616]">Password</div>
                                    <div className="carbon-label mt-1 inline-flex items-center gap-1 text-[#525252]">
                                        <span className="h-1 w-1 rounded-full bg-[#8d8d8d]" /> Standard
                                    </div>
                                </div>
                                <div className={clsx("p-4 text-center", user?.is_2fa_enabled ? "bg-white" : "bg-[#f4f4f4]")}>
                                    <div className="carbon-label mb-1.5">2FA</div>
                                    <div className={clsx("font-mono text-sm font-semibold", user?.is_2fa_enabled ? "text-[#24a148]" : "text-[#a26500]")}>
                                        {user?.is_2fa_enabled ? "On" : "Off"}
                                    </div>
                                    <div className={clsx("carbon-label mt-1 inline-flex items-center gap-1", user?.is_2fa_enabled ? "text-[#24a148]" : "text-[#a26500]")}>
                                        <span className={clsx("h-1 w-1 rounded-full", user?.is_2fa_enabled ? "bg-[#24a148]" : "bg-[#a26500]")} />
                                        {user?.is_2fa_enabled ? "TOTP" : "Not set"}
                                    </div>
                                </div>
                            </div>

                            {/* TOTP action row */}
                            <div className="flex items-center gap-4 border border-[#e0e0e0] bg-[#f4f4f4] p-4 mb-5">
                                <div className="hidden h-11 w-11 flex-shrink-0 items-center justify-center bg-white text-arclogi-primary sm:flex">
                                    <Smartphone className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-[#161616]">Authenticator app (TOTP)</p>
                                    <p className="text-xs text-[#525252] mt-0.5">Google Authenticator · Authy · 1Password</p>
                                </div>
                                {!user?.is_2fa_enabled && !setupData && (
                                    <MagneticButton
                                        onClick={initiate2faSetup}
                                        disabled={is2faLoading}
                                        className="carbon-button min-w-[130px] justify-between disabled:opacity-60"
                                    >
                                        <span className="flex items-center gap-2">
                                            {is2faLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                                            Enable
                                        </span>
                                    </MagneticButton>
                                )}
                                {user?.is_2fa_enabled && (
                                    <button
                                        onClick={disable2fa}
                                        disabled={is2faLoading}
                                        className="inline-flex items-center gap-2 border border-[#da1e28] bg-white px-4 py-2.5 text-sm font-semibold text-[#a2191f] hover:bg-[#fff1f1] transition-colors disabled:opacity-60"
                                    >
                                        {is2faLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
                                        Disable
                                    </button>
                                )}
                            </div>

                            {/* 2FA Setup flow */}
                            <AnimatePresence>
                                {setupData && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="grid sm:grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                                            <div className="bg-white p-5">
                                                <div className="carbon-label text-arclogi-primary mb-3">Step 1 · Scan</div>
                                                <div className="bg-white border border-[#e0e0e0] inline-block p-3">
                                                    <img src={setupData.qr_code} alt="QR Code" className="w-36 h-36" />
                                                </div>
                                                <p className="text-sm text-[#525252] mt-4">Open your authenticator app and scan this QR code.</p>
                                            </div>
                                            <div className="bg-white p-5 space-y-4">
                                                <div>
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="carbon-label">Manual entry key</div>
                                                        <button
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(setupData.manual_secret);
                                                                setSuccess("Neural key copied to clipboard.");
                                                                setTimeout(() => setSuccess(null), 3000);
                                                            }}
                                                            className="text-xs font-semibold text-arclogi-primary hover:underline"
                                                        >
                                                            Copy
                                                        </button>
                                                    </div>
                                                    <div className="bg-[#f4f4f4] border border-[#e0e0e0] p-3 font-mono text-xs font-semibold text-[#161616] tracking-wider break-all">
                                                        {setupData.manual_secret}
                                                    </div>
                                                </div>
                                                <div>
                                                    <label htmlFor="totp-verify" className="carbon-label mb-2 block">Step 2 · Verification code</label>
                                                    <input
                                                        id="totp-verify"
                                                        type="text"
                                                        value={verificationToken}
                                                        onChange={(e) => setVerificationToken(e.target.value.replace(/\D/g, ''))}
                                                        placeholder="000000"
                                                        maxLength={6}
                                                        className="carbon-input text-center font-mono text-2xl tracking-[0.4em]"
                                                    />
                                                </div>
                                                <div className="flex gap-3">
                                                    <button
                                                        onClick={() => setSetup2faData(null)}
                                                        className="flex-1 border border-[#c6c6c6] bg-white py-3 text-sm font-semibold text-[#161616] hover:bg-[#f4f4f4] transition-colors"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <MagneticButton
                                                        onClick={confirm2fa}
                                                        disabled={verificationToken.length !== 6 || is2faLoading}
                                                        className="carbon-button flex-[2] justify-between disabled:opacity-60"
                                                    >
                                                        <span className="flex items-center gap-2">
                                                            {is2faLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                                                            Verify and enable
                                                        </span>
                                                    </MagneticButton>
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Push 2FA security note to bottom */}
                            <div className="mt-auto pt-5 border-t border-[#e0e0e0]">
                                <p className="text-xs text-[#6f6f6f] leading-relaxed">
                                    Two-factor authentication adds a second layer of protection. Even if your password is compromised, attackers cannot sign in without your TOTP device.
                                </p>
                            </div>
                        </section>
                    </div>

                    {/* ─── Neural Archive ─── */}
                    <div className="border border-[#e0e0e0] bg-white">
                        <section className="p-6 md:p-8">
                            <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
                                <div>
                                    <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                                        <Volume2 className="h-3 w-3" /> Neural archive
                                    </div>
                                    <h2 className="carbon-heading text-xl">Recent activity</h2>
                                    <p className="text-sm text-[#525252] mt-1">Auto-saved transcriptions and synthesis inputs from this account.</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center border border-[#c6c6c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#525252]">
                                        {history.length} records
                                    </span>
                                    <button
                                        onClick={fetchHistory}
                                        disabled={isHistoryLoading}
                                        className="inline-flex items-center justify-center w-9 h-9 border border-[#c6c6c6] bg-white hover:bg-[#f4f4f4] hover:border-arclogi-primary text-[#525252] hover:text-arclogi-primary transition-colors disabled:opacity-40"
                                        title="Refresh archive"
                                        aria-label="Refresh Neural Archive"
                                    >
                                        <RefreshCw className={clsx("h-3.5 w-3.5", isHistoryLoading && "animate-spin")} />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-[#e0e0e0] border border-[#e0e0e0] max-h-[560px] overflow-y-auto">
                                {history.length === 0 && !isHistoryLoading ? (
                                    <div className="md:col-span-2 xl:col-span-3 bg-white py-16 text-center">
                                        <p className="carbon-label">Archive empty — run an ASR or TTS job to fill it.</p>
                                    </div>
                                ) : (
                                    history.map((record, idx) => (
                                        <motion.div
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: Math.min(idx * 0.02, 0.4) }}
                                            key={record.id}
                                            className="bg-white p-4 hover:bg-[#f4f4f4] transition-colors"
                                        >
                                            <div className="flex items-start justify-between gap-3 mb-2">
                                                <div className="flex items-center gap-2">
                                                    <div className={clsx(
                                                        "flex h-6 w-6 items-center justify-center flex-shrink-0",
                                                        record.service === 'asr' ? "bg-[#edf5ff] text-arclogi-primary" : "bg-[#161616] text-white"
                                                    )}>
                                                        {record.service === 'asr' ? <Mic className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                                                    </div>
                                                    <span className={clsx("carbon-label", record.service === 'asr' ? "text-arclogi-primary" : "text-[#161616]")}>
                                                        {record.service === 'asr' ? "ASR · Output" : "TTS · Input"}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-mono text-[#8d8d8d] tabular-nums whitespace-nowrap">
                                                    {new Date(record.timestamp).toLocaleString()}
                                                </span>
                                            </div>
                                            <p className="text-sm text-[#161616] leading-relaxed line-clamp-3">
                                                {record.content}
                                            </p>
                                        </motion.div>
                                    ))
                                )}
                            </div>
                        </section>
                    </div>

                </div>
            </div>
        </PageTransition>
    );
};

export default Profile;
