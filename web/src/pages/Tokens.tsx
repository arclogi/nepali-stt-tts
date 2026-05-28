import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  Copy,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Lock,
  Mic,
  Plus,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import {
  NeuralGrid,
  NoiseTexture,
  PageTransition,
  ScrollReveal,
} from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';

type Service = 'asr' | 'tts' | 'both';

type TokenRow = {
  id: number;
  name: string;
  service: Service;
  token_prefix: string;
  quota_total: number;
  quota_used: number;
  quota_remaining: number;
  created_at: string;
  expires_at: string;
  last_used_at: string | null;
  revoked: boolean;
  expired: boolean;
};

type TokenCreated = TokenRow & { token: string };

type BillingInfo = {
  tier: 'free' | 'builder' | 'scale' | 'enterprise' | string;
  role: string;
  can_mint_tokens: boolean;
  paid_tiers: string[];
};

const TIER_LABEL: Record<string, { name: string; tone: string }> = {
  free: { name: 'Free · Demo', tone: 'border-[#8d8d8d] text-[#525252]' },
  builder: { name: 'Builder', tone: 'border-arclogi-primary text-arclogi-primary' },
  scale: { name: 'Scale', tone: 'border-[#0caadc] text-[#0043ce]' },
  enterprise: { name: 'Enterprise', tone: 'border-[#24a148] text-[#24a148]' },
};

const PLANS: { id: string; label: string; quota: number; description: string }[] = [
  { id: 'starter', label: 'Starter', quota: 1_000, description: 'Quick trial · 1,000 calls' },
  { id: 'builder', label: 'Builder', quota: 10_000, description: 'Side-project · 10,000 calls' },
  { id: 'scale', label: 'Scale', quota: 100_000, description: 'Production · 100,000 calls' },
];

const EXPIRY_OPTIONS: { id: string; label: string; days: number }[] = [
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
  { id: '180d', label: '180 days', days: 180 },
  { id: '365d', label: '1 year', days: 365 },
];

const SERVICES: { id: Service; label: string; icon: typeof Mic; description: string }[] = [
  { id: 'asr', label: 'ASR only', icon: Mic, description: 'Speech-to-text · /asr/transcribe' },
  { id: 'tts', label: 'TTS only', icon: Volume2, description: 'Text-to-speech · /tts/synthesize' },
  { id: 'both', label: 'ASR + TTS', icon: Sparkles, description: 'One token, both endpoints' },
];

const formatNumber = (n: number) => new Intl.NumberFormat('en-IN').format(n);

/** Normalize an axios `response.data.detail` into a renderable string.
 *
 * FastAPI returns nested objects for structured errors (e.g. 402
 * `{detail: {code: 'tier_required', message: '…', upgrade_to: '/pricing'}}`
 * and 429 `{detail: {code: 'quota_exhausted', resets_at: '…'}}`).
 * Setting that object directly into React state and rendering it as
 * `{error}` would throw "Objects are not valid as a React child".
 * Always prefer `detail.message` when present; fall back to a generic
 * string that doesn't leak the raw payload.
 */
const detailToString = (err: unknown, fallback: string): string => {
  const detail = (err as AxiosError<{ detail?: unknown }>)?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
    const code = (detail as { code?: unknown }).code;
    if (typeof code === 'string' && code) return `${fallback} (${code})`;
  }
  return fallback;
};

const formatDate = (s: string | null) => {
  if (!s) return '—';
  try {
    const d = new Date(s.endsWith('Z') ? s : `${s}Z`);
    if (Number.isNaN(d.getTime())) return s;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return s;
  }
};

const daysBetween = (a: Date, b: Date) =>
  Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));

const Tokens = () => {
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [billing, setBilling] = useState<BillingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [revealed, setRevealed] = useState<TokenCreated | null>(null);
  const [busy, setBusy] = useState<number | 'create' | null>(null);

  const authHeaders = useMemo(() => {
    const token = localStorage.getItem('arclogi_token');
    return token ? { Authorization: `Bearer ${token}` } : undefined;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tokensRes, billingRes] = await Promise.all([
        axios.get<TokenRow[]>(`${API_BASE_URL}/tokens`, { headers: authHeaders }),
        axios.get<BillingInfo>(`${API_BASE_URL}/tokens/billing`, { headers: authHeaders }),
      ]);
      setTokens(tokensRes.data);
      setBilling(billingRes.data);
    } catch (err) {
      setError(detailToString(err, 'Could not load API tokens. Make sure you are signed in.'));
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  const canMint = billing?.can_mint_tokens ?? false;
  const tierMeta = TIER_LABEL[billing?.tier ?? 'free'] ?? TIER_LABEL.free;

  const handleCreate = async (payload: {
    name: string;
    service: Service;
    quota_total: number;
    expires_in_days: number;
  }) => {
    setBusy('create');
    setError(null);
    try {
      const { data } = await axios.post<TokenCreated>(`${API_BASE_URL}/tokens`, payload, {
        headers: authHeaders,
      });
      setRevealed(data);
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(detailToString(err, 'Could not create token.'));
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async (id: number) => {
    if (!confirm('Revoke this token? Any service using it will start getting 401s.')) return;
    setBusy(id);
    try {
      await axios.delete(`${API_BASE_URL}/tokens/${id}`, { headers: authHeaders });
      await load();
    } catch (err) {
      setError(detailToString(err, 'Could not revoke token.'));
    } finally {
      setBusy(null);
    }
  };

  const handleRegenerate = async (id: number) => {
    if (
      !confirm(
        'Rotate this token? The old secret stops working immediately and quota_used resets to 0.'
      )
    )
      return;
    setBusy(id);
    setError(null);
    try {
      const { data } = await axios.post<TokenCreated>(
        `${API_BASE_URL}/tokens/${id}/regenerate`,
        null,
        { headers: authHeaders }
      );
      setRevealed(data);
      await load();
    } catch (err) {
      setError(detailToString(err, 'Could not regenerate token.'));
    } finally {
      setBusy(null);
    }
  };

  const activeTokens = tokens.filter((t) => !t.revoked && !t.expired);
  const totalQuota = activeTokens.reduce((s, t) => s + t.quota_total, 0);
  const totalUsed = activeTokens.reduce((s, t) => s + t.quota_used, 0);
  const totalRemaining = Math.max(0, totalQuota - totalUsed);

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden scroll-smooth">
        <NeuralGrid />
        <NoiseTexture />

        {/* Hero */}
        <section className="relative border-b border-[#e0e0e0] bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
              <ScrollReveal y={12} className="lg:col-span-8">
                <div className="mb-6 flex flex-wrap items-center gap-2">
                  <span className="carbon-label text-arclogi-primary">API Tokens · Workspace</span>
                  {billing && (
                    <span
                      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] ${tierMeta.tone}`}
                    >
                      <BadgeCheck className="h-3 w-3" />
                      {tierMeta.name}
                    </span>
                  )}
                </div>
                <h1 className="carbon-display text-4xl md:text-5xl">
                  API keys for your server-side code.
                </h1>
                <p className="carbon-body carbon-readable mt-6">
                  Mint a token here, copy it once, and drop it into <strong>your own
                  backend's</strong>{' '}
                  <code className="border border-[#e0e0e0] bg-[#f4f4f4] px-1.5 py-0.5 font-mono text-xs text-arclogi-primary">
                    Authorization: Bearer
                  </code>{' '}
                  header. Each token is bound to one service (or both), has its own quota
                  you choose at mint time, and expires on a date you pick. Keys are{' '}
                  <strong>never used inside this site's workspace</strong> — the workspace bills
                  your weekly credit grant directly.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  {canMint ? (
                    <button onClick={() => setShowCreate(true)} className="carbon-button">
                      <Plus className="h-4 w-4" />
                      Create new token
                    </button>
                  ) : (
                    <Link to="/pricing#tier-builder" className="carbon-button">
                      <Rocket className="h-4 w-4" />
                      Upgrade to mint tokens
                    </Link>
                  )}
                  <Link to="/api-docs#tokens" className="carbon-button-ghost">
                    <Key className="h-4 w-4" />
                    How tokens work
                  </Link>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.08} y={12} className="lg:col-span-4">
                <div className="grid grid-cols-3 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                  <StatTile
                    label="Active"
                    value={activeTokens.length.toString()}
                    sub="tokens"
                  />
                  <StatTile
                    label="Remaining"
                    value={formatNumber(totalRemaining)}
                    sub="calls"
                  />
                  <StatTile
                    label="Used"
                    value={formatNumber(totalUsed)}
                    sub="of quota"
                  />
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Free-tier upsell banner. Lives between the hero and the table so
            it's the first thing free users see, but never blocks the page. */}
        {billing && !canMint && (
          <section className="border-b border-[#e0e0e0] bg-[#edf5ff] py-8 md:py-10">
            <div className="carbon-container">
              <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center bg-arclogi-primary text-white">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="carbon-label text-arclogi-primary">Premium feature</div>
                      <h2 className="carbon-heading text-2xl">
                        Server-side API tokens are part of Builder, Scale, and Enterprise.
                      </h2>
                    </div>
                  </div>
                  <p className="carbon-body mt-3">
                    Free accounts get full workspace access (5 ASR + 5 TTS calls per month, refreshes monthly).
                    Paid tiers get a much larger weekly-refresh grant in the workspace <em>and</em> the
                    ability to mint API keys for their own backend integrations. Starting at{' '}
                    <strong>NPR 3,900 / month</strong> (annual) or pay-as-you-go.
                  </p>
                </div>
                <div className="lg:col-span-4 flex flex-col gap-2.5">
                  <Link to="/pricing#tier-builder" className="carbon-button justify-center">
                    <Wallet className="h-4 w-4" />
                    See pricing &amp; upgrade
                  </Link>
                  <Link to="/api-docs#tokens" className="carbon-button-ghost justify-center">
                    Read token docs first
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Reveal modal — one-time plaintext */}
        {revealed && (
          <RevealModal
            payload={revealed}
            onClose={() => setRevealed(null)}
          />
        )}

        {/* Create modal — only opens when canMint is true */}
        {showCreate && canMint && (
          <CreateModal
            onClose={() => setShowCreate(false)}
            onSubmit={handleCreate}
            submitting={busy === 'create'}
          />
        )}

        {/* Table section */}
        <section className="bg-white py-12 md:py-16">
          <div className="carbon-container">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="carbon-label mb-3">Your tokens</div>
                <h2 className="carbon-heading text-2xl md:text-3xl">
                  Active, expired, and revoked.
                </h2>
              </div>
              <button
                onClick={load}
                className="carbon-button-ghost"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Refresh
              </button>
            </div>

            {error && (
              <div className="mb-6 flex items-start gap-3 border border-[#da1e28] bg-[#fff1f1] p-4">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#da1e28]" />
                <p className="text-sm text-[#161616]">{error}</p>
              </div>
            )}

            {loading ? (
              <div className="flex items-center gap-3 border border-[#e0e0e0] bg-white p-8 text-sm text-[#525252]">
                <Loader2 className="h-4 w-4 animate-spin text-arclogi-primary" />
                Loading tokens...
              </div>
            ) : tokens.length === 0 ? (
              <EmptyState canMint={canMint} onCreate={() => setShowCreate(true)} />
            ) : (
              <div className="border border-[#e0e0e0] bg-white">
                {/* Header row */}
                <div className="hidden grid-cols-12 gap-px border-b border-[#e0e0e0] bg-[#e0e0e0] font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252] md:grid">
                  <div className="col-span-3 bg-white p-4">Name · Service</div>
                  <div className="col-span-3 bg-white p-4">Token</div>
                  <div className="col-span-2 bg-white p-4">Quota</div>
                  <div className="col-span-2 bg-white p-4">Created · Expires</div>
                  <div className="col-span-2 bg-white p-4 text-right">Actions</div>
                </div>

                {tokens.map((t) => (
                  <TokenRowView
                    key={t.id}
                    token={t}
                    busy={busy === t.id}
                    onRevoke={() => handleRevoke(t.id)}
                    onRegenerate={() => handleRegenerate(t.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Educational footer */}
        <section className="carbon-band border-y border-[#e0e0e0] py-12 md:py-16">
          <div className="carbon-container">
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              <HowTile
                icon={Key}
                title="Use the token"
                body={
                  <>
                    Send it as a Bearer header. Works identically to a JWT —
                    every request debits one call from the token's quota.
                  </>
                }
                code={`curl https://gunj.arclogi.com/api/v1/tts/synthesize \\
  -H "Authorization: Bearer gunj_tts_..." \\
  -H "Content-Type: application/json" \\
  -d '{ "text": "नमस्ते", "voice": "Sita" }'`}
              />
              <HowTile
                icon={ShieldCheck}
                title="Service-scoped"
                body={
                  <>
                    An <code className="font-mono text-arclogi-primary">asr</code> token cannot call{' '}
                    <code className="font-mono text-arclogi-primary">/tts/synthesize</code> (and
                    vice-versa). Use <strong>ASR + TTS</strong> if you want one key for everything.
                  </>
                }
              />
              <HowTile
                icon={RefreshCw}
                title="Rotate any time"
                body={
                  <>
                    Hit <strong>Regenerate</strong> on any row to rotate the secret while keeping
                    the row's name, service, quota total, and expiry. Quota usage resets to 0.
                  </>
                }
              />
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────

const StatTile = ({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) => (
  <div className="bg-white p-4 md:p-5">
    <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
      {label}
    </div>
    <div className="mt-2 font-mono text-2xl font-semibold text-[#161616] md:text-3xl">
      {value}
    </div>
    <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.32px] text-[#525252]">
      {sub}
    </div>
  </div>
);

const EmptyState = ({ canMint, onCreate }: { canMint: boolean; onCreate: () => void }) => (
  <div className="border border-dashed border-[#c6c6c6] bg-white p-10 text-center">
    <Key className="mx-auto h-8 w-8 text-arclogi-primary" />
    <h3 className="mt-4 font-semibold text-[#161616]">No API tokens yet</h3>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#525252]">
      {canMint
        ? <>Create one to call <code className="font-mono text-arclogi-primary">/asr/transcribe</code> or <code className="font-mono text-arclogi-primary">/tts/synthesize</code> from your backend without juggling a JWT.</>
        : <>Upgrade to <strong>Builder</strong>, <strong>Scale</strong>, or <strong>Enterprise</strong> to mint API tokens for server-side integrations.</>}
    </p>
    {canMint ? (
      <button onClick={onCreate} className="carbon-button mx-auto mt-6 w-fit">
        <Plus className="h-4 w-4" />
        Create your first token
      </button>
    ) : (
      <Link to="/pricing#tier-builder" className="carbon-button mx-auto mt-6 w-fit">
        <Rocket className="h-4 w-4" />
        See pricing
      </Link>
    )}
  </div>
);

const TokenRowView = ({
  token,
  busy,
  onRevoke,
  onRegenerate,
}: {
  token: TokenRow;
  busy: boolean;
  onRevoke: () => void;
  onRegenerate: () => void;
}) => {
  const pct = token.quota_total === 0 ? 0 : Math.min(100, (token.quota_used / token.quota_total) * 100);
  const expiresInDays = (() => {
    try {
      return daysBetween(new Date(`${token.expires_at}Z`), new Date());
    } catch {
      return null;
    }
  })();
  const status = token.revoked
    ? { label: 'Revoked', tone: 'border-[#da1e28] text-[#da1e28]' }
    : token.expired
      ? { label: 'Expired', tone: 'border-[#8d8d8d] text-[#525252]' }
      : token.quota_remaining === 0
        ? { label: 'Exhausted', tone: 'border-[#f1c21b] text-[#7d5e00]' }
        : { label: 'Active', tone: 'border-[#24a148] text-[#24a148]' };
  const ServiceIcon =
    token.service === 'asr' ? Mic : token.service === 'tts' ? Volume2 : Sparkles;

  return (
    <div className="grid grid-cols-1 gap-px border-b border-[#e0e0e0] bg-[#e0e0e0] last:border-b-0 md:grid-cols-12">
      <div className="col-span-3 flex items-start gap-3 bg-white p-4">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-[#f4f4f4] text-arclogi-primary">
          <ServiceIcon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[#161616]">{token.name}</div>
          <div className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#6f6f6f]">
            {token.service === 'both' ? 'ASR + TTS' : token.service.toUpperCase()}
          </div>
          <span
            className={`mt-2 inline-flex border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] ${status.tone}`}
          >
            {status.label}
          </span>
        </div>
      </div>

      <div className="col-span-3 bg-white p-4">
        <div className="font-mono text-xs text-[#525252]">Identifier</div>
        <code className="mt-1 block break-all font-mono text-xs text-[#161616]">
          {token.token_prefix}
        </code>
        {token.last_used_at && (
          <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
            Last used · {formatDate(token.last_used_at)}
          </div>
        )}
      </div>

      <div className="col-span-2 bg-white p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-xs text-[#161616]">
            {formatNumber(token.quota_used)} / {formatNumber(token.quota_total)}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
            calls
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full bg-[#e0e0e0]">
          <div
            className={`h-1.5 ${
              pct >= 100
                ? 'bg-[#da1e28]'
                : pct >= 80
                  ? 'bg-[#f1c21b]'
                  : 'bg-arclogi-primary'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 font-mono text-[11px] text-[#525252]">
          {formatNumber(token.quota_remaining)} remaining
        </div>
      </div>

      <div className="col-span-2 bg-white p-4">
        <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
          Created
        </div>
        <div className="text-xs text-[#161616]">{formatDate(token.created_at)}</div>
        <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
          Expires
        </div>
        <div className="text-xs text-[#161616]">{formatDate(token.expires_at)}</div>
        {!token.expired && !token.revoked && expiresInDays !== null && (
          <div
            className={`mt-1 font-mono text-[10px] uppercase tracking-[0.32px] ${
              expiresInDays <= 7
                ? 'text-[#da1e28]'
                : expiresInDays <= 30
                  ? 'text-[#7d5e00]'
                  : 'text-[#24a148]'
            }`}
          >
            In {expiresInDays} day{expiresInDays === 1 ? '' : 's'}
          </div>
        )}
      </div>

      <div className="col-span-2 flex flex-wrap items-start justify-end gap-2 bg-white p-4">
        <button
          onClick={onRegenerate}
          disabled={busy || token.revoked}
          className="inline-flex items-center gap-1.5 border border-[#161616] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#161616] transition-colors hover:bg-[#161616] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-[#161616]"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          Rotate
        </button>
        <button
          onClick={onRevoke}
          disabled={busy || token.revoked}
          className="inline-flex items-center gap-1.5 border border-[#da1e28] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#da1e28] transition-colors hover:bg-[#da1e28] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-[#da1e28]"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
          Revoke
        </button>
      </div>
    </div>
  );
};

const CreateModal = ({
  onClose,
  onSubmit,
  submitting,
}: {
  onClose: () => void;
  onSubmit: (p: {
    name: string;
    service: Service;
    quota_total: number;
    expires_in_days: number;
  }) => void;
  submitting: boolean;
}) => {
  const [name, setName] = useState('');
  const [service, setService] = useState<Service>('both');
  const [planId, setPlanId] = useState(PLANS[1].id);
  const [expiryId, setExpiryId] = useState(EXPIRY_OPTIONS[1].id);

  const plan = PLANS.find((p) => p.id === planId)!;
  const expiry = EXPIRY_OPTIONS.find((e) => e.id === expiryId)!;
  const isValid = name.trim().length > 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#161616]/60 p-4">
      <div className="relative w-full max-w-2xl border border-[#e0e0e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e0e0e0] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center bg-arclogi-primary text-white">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <div className="font-semibold text-[#161616]">Create API token</div>
              <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                Plaintext shown once · keep it safe
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center border border-transparent text-[#525252] hover:border-[#161616] hover:text-[#161616]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-5 md:p-6">
          <label className="block">
            <div className="carbon-label mb-2">Name</div>
            <input
              className="carbon-input w-full"
              placeholder="e.g. mobile-backend-prod"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={64}
              autoFocus
            />
            <div className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              You'll see this in audit logs and billing.
            </div>
          </label>

          <div>
            <div className="carbon-label mb-2">Service binding</div>
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              {SERVICES.map((s) => {
                const Icon = s.icon;
                const active = service === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setService(s.id)}
                    className={`flex items-start gap-3 p-4 text-left transition-colors ${
                      active
                        ? 'bg-[#edf5ff] outline outline-2 -outline-offset-2 outline-arclogi-primary'
                        : 'bg-white hover:bg-[#f4f4f4]'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 flex-shrink-0 items-center justify-center ${
                        active
                          ? 'bg-arclogi-primary text-white'
                          : 'bg-[#f4f4f4] text-arclogi-primary'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#161616]">{s.label}</div>
                      <div className="mt-1 text-xs leading-5 text-[#525252]">{s.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="carbon-label mb-2">Quota plan</div>
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
              {PLANS.map((p) => {
                const active = planId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={`flex items-start justify-between gap-3 p-4 text-left transition-colors ${
                      active
                        ? 'bg-[#edf5ff] outline outline-2 -outline-offset-2 outline-arclogi-primary'
                        : 'bg-white hover:bg-[#f4f4f4]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#161616]">{p.label}</div>
                      <div className="mt-1 text-xs leading-5 text-[#525252]">{p.description}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-semibold text-[#161616]">
                        {formatNumber(p.quota)}
                      </div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                        calls
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="carbon-label mb-2">Expires</div>
            <div className="grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] grid-cols-2 md:grid-cols-4">
              {EXPIRY_OPTIONS.map((e) => {
                const active = expiryId === e.id;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setExpiryId(e.id)}
                    className={`px-4 py-3 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-arclogi-primary text-white'
                        : 'bg-white text-[#161616] hover:bg-[#f4f4f4]'
                    }`}
                  >
                    {e.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border border-[#e0e0e0] bg-[#f4f4f4] p-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">
              Summary
            </div>
            <div className="mt-2 text-sm text-[#161616]">
              A <strong>{service === 'both' ? 'ASR + TTS' : service.toUpperCase()}</strong> token
              with <strong>{formatNumber(plan.quota)}</strong> calls, valid for{' '}
              <strong>{expiry.label}</strong>.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#e0e0e0] bg-[#f4f4f4] px-5 py-4">
          <button onClick={onClose} className="carbon-button-ghost">
            Cancel
          </button>
          <button
            onClick={() =>
              onSubmit({
                name: name.trim(),
                service,
                quota_total: plan.quota,
                expires_in_days: expiry.days,
              })
            }
            disabled={!isValid || submitting}
            className="carbon-button disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create token
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const RevealModal = ({
  payload,
  onClose,
}: {
  payload: TokenCreated;
  onClose: () => void;
}) => {
  const [reveal, setReveal] = useState(true);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payload.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* noop */
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#161616]/70 p-4">
      <div className="relative w-full max-w-2xl border border-[#0caadc] bg-white">
        <div className="flex items-center justify-between border-b border-[#e0e0e0] bg-[#edf5ff] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center bg-arclogi-primary text-white">
              <Check className="h-4 w-4" />
            </div>
            <div>
              <div className="font-semibold text-[#161616]">Your token is ready</div>
              <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-arclogi-primary">
                Copy it now — we cannot show this secret again
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center border border-transparent text-[#525252] hover:border-[#161616] hover:text-[#161616]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 md:p-6">
          <div className="border border-[#393939] bg-[#161616] p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-[#78a9ff]">
                Bearer token
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setReveal((r) => !r)}
                  className="flex items-center gap-1 border border-[#393939] bg-[#262626] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.32px] text-[#78a9ff] hover:bg-[#393939]"
                >
                  {reveal ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {reveal ? 'Hide' : 'Show'}
                </button>
                <button
                  onClick={copy}
                  className="flex items-center gap-1 border border-arclogi-primary bg-arclogi-primary px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.32px] text-white hover:bg-arclogi-primary/85"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all font-mono text-sm text-[#f4f4f4]">
              {reveal ? payload.token : '•'.repeat(payload.token.length)}
            </pre>
          </div>

          <div className="mt-5 grid gap-px border border-[#e0e0e0] bg-[#e0e0e0] md:grid-cols-3">
            <Tile label="Service" value={payload.service === 'both' ? 'ASR + TTS' : payload.service.toUpperCase()} />
            <Tile label="Quota" value={`${formatNumber(payload.quota_total)} calls`} />
            <Tile label="Expires" value={formatDate(payload.expires_at)} />
          </div>

          <div className="mt-5 flex items-start gap-2 border border-[#f1c21b] bg-[#fcf4d6] p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#7d5e00]" />
            <p className="text-xs leading-5 text-[#161616]">
              We only store a hash of this token. If you lose it, rotate the row (resets quota
              usage to 0) — the old secret stops working immediately.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#e0e0e0] bg-[#f4f4f4] px-5 py-4">
          <button onClick={onClose} className="carbon-button">
            <Check className="h-4 w-4" />
            I've saved it
          </button>
        </div>
      </div>
    </div>
  );
};

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-white p-4">
    <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">{label}</div>
    <div className="mt-1.5 text-sm font-semibold text-[#161616]">{value}</div>
  </div>
);

const HowTile = ({
  icon: Icon,
  title,
  body,
  code,
}: {
  icon: typeof Key;
  title: string;
  body: React.ReactNode;
  code?: string;
}) => (
  <div className="bg-white p-6">
    <div className="flex h-10 w-10 items-center justify-center bg-arclogi-primary text-white">
      <Icon className="h-5 w-5" />
    </div>
    <h3 className="mt-4 font-semibold text-[#161616]">{title}</h3>
    <p className="mt-2 text-sm leading-6 text-[#525252]">{body}</p>
    {code && (
      <pre className="mt-4 overflow-x-auto border border-[#393939] bg-[#161616] p-3 font-mono text-[11px] leading-5 text-[#f4f4f4]">
        {code}
      </pre>
    )}
  </div>
);

export default Tokens;
