export interface User {
    id: number;
    email: string;
    role: 'super_admin' | 'model_trainer' | 'researcher' | 'staff' | 'user';
    is_active: boolean;
    created_at: string;
}

export interface ModelVersionMetrics {
    wer?: number;
    cer?: number;
    loss?: number;
    decoder?: string;
    lm_alpha?: number;
    lm_beta?: number;
    beam_width?: number;
    test_n?: number;
    greedy_wer?: number;
    greedy_cer?: number;
    base_model?: string;
    delta_vs_baseline_wer_pp?: number;
    delta_vs_baseline_cer_pp?: number;
}

export interface ModelBase {
    id: string | number;
    name: string;
    version: string;
    parameters: string;
    is_active: boolean;
    created_at: string;
    version_tag?: string;
    metrics?: ModelVersionMetrics;
    status?: 'production' | 'archived' | 'candidate' | 'discarded';
    shadow_percentage?: number;
}

export interface AsrModel extends ModelBase {
    wer_score?: number;
    cer_score?: number;
    dataset_source?: string;
}

export interface TtsModel extends ModelBase {
    architecture?: string;
    type?: string;
}

export interface TrainingJob {
    id: string;
    model_type: 'asr' | 'tts';
    status: 'pending' | 'training' | 'completed' | 'failed' | 'stopped';
    dataset_path: string;
    current_epoch: number;
    total_epochs: number;
    current_loss: number | null;
    logs?: string; // Used to store JSON loss history
    created_at: string;
}

export interface Analytics {
    requests_today: number;
    avg_wer: number;
    avg_latency: number;
    success_rate: number;
    active_users: number;
    traffic_data: number[];
    model_stats: {
        asr_active: number;
        tts_active: number;
    };
    avg_confidence?: number;
}

export interface SystemSettings {
    asr_enabled: boolean;
    tts_enabled: boolean;
    maintenance_mode: boolean;
    rate_limiting_enabled: boolean;
    ip_blocking_enabled: boolean;
    file_validation_enabled: boolean;
    asr_max_file_size_mb?: number;
    asr_max_duration_seconds?: number;
    tts_max_chars?: number;
    tts_max_words?: number;
    [key: string]: boolean | string | number | undefined;
}

export interface AuditLog {
    id: number;
    admin_id: string;
    action: string;
    old_value: string;
    new_value: string;
    ip_address: string;
    timestamp: string;
}

export interface SystemLog {
    id: number;
    level: string;
    module: string;
    message: string;
    metadata: string;
    timestamp: string;
}

export interface TelemetryStats {
    cpu_usage: number;
    memory_usage: number;
    vram_usage: number | null;
    queue_depth: number;
    request_rate: number;
    avg_latency: number;
    timestamp: number;
}

export interface UserActivity {
    user_email: string;
    service: 'asr' | 'tts';
    method: string;
    path: string;
    timestamp: string;
    is_anonymous: boolean;
}

export interface UserTrackingData {
    asr_anonymous: number;
    asr_registered: number;
    tts_anonymous: number;
    tts_registered: number;
    total_active: number;
    total_stats?: {
        asr_anonymous_total: number;
        asr_registered_total: number;
        tts_anonymous_total: number;
        tts_registered_total: number;
    };
    recent_activity: UserActivity[];
    window_hours?: number;
}

export interface ServiceCredits {
  used: number;
  total: number;
  remaining: number;
}

export interface BillingSnapshot {
  tier: 'free' | 'builder' | 'scale' | 'enterprise' | string;
  role: string;
  can_mint_tokens: boolean;
  paid_tiers: string[];
  asr: ServiceCredits;
  tts: ServiceCredits;
  period_started_at: string;
  period_ends_at: string;
  period_days?: number;
}
