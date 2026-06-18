
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Upload, Play, Pause, Loader2, AlertCircle, Download, Copy, Check, Square, ArrowRight, X, Shuffle } from 'lucide-react';
import { CoinsIcon } from '../components/CoinsIcon';
import { AsrIcon, TtsIcon, WaveIcon, ShieldAlertIcon } from '../components/icons';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { NeuralGrid, FloatingOrbs, NoiseTexture, MagneticButton, PageTransition, ScrollReveal } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import type { SystemSettings } from '../types';

/** Normalize an axios error `response.data.detail` into a renderable
 * string. FastAPI returns structured objects for 402 / 429 (see audit
 * #8); setting one directly into React state crashes the page with
 * "Objects are not valid as a React child". */
const errorDetail = (err: unknown, fallback: string): string => {
  if (!axios.isAxiosError(err)) return fallback;
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
    const code = (detail as { code?: unknown }).code;
    if (typeof code === 'string' && code) return `${fallback} (${code})`;
  }
  return fallback;
};

interface DashboardResult {
  transcription: string;
  latency_ms: number;
  audioBlob?: Blob;
  confidence?: number;
}

interface QueueItem {
  id: string;
  file: File;
  name: string;
  addedAt: number;
}

interface ServiceCredits {
  used: number;
  total: number;
  remaining: number;
}

interface BillingSnapshot {
  tier: 'free' | 'builder' | 'scale' | 'enterprise' | string;
  role: string;
  can_mint_tokens: boolean;
  paid_tiers: string[];
  asr: ServiceCredits;
  tts: ServiceCredits;
  period_started_at: string;
  period_ends_at: string;
  /** 30 for free, 7 for paid tiers. Surfaced so the CreditBadge can
   * tell the user "refreshes weekly" vs "monthly" without hard-coding. */
  period_days?: number;
}

// NST-107: the in-workspace API-token card has been retired.
//
// API keys are for the customer's own server-side code (cURL, Python
// SDK, server SDKs) — never for this site's workspace. The workspace
// always authenticates with the user's session JWT and bills against the
// user's weekly (paid) or monthly (free) credit grant.
//
// Mixing keys with workspace calls created two problems:
//   1. A stale `gunj_*` value lingering in localStorage from an older
//      session caused free users to see "Invalid or expired API token"
//      instead of being able to use their free credits.
//   2. It blurred the contract: workspace = subscription credits, API
//      key = server-to-server quota. Customers were confused about
//      which counter was being debited.
//
// We also wipe any legacy `arclogi_api_token_*` entries on mount so
// existing users never get the stale-token error after this deploy.

// ── Credit badge (NST-110) ────────────────────────────────────────────────
// Shows the signed-in user's remaining credits for the active workspace
// service plus a discreet "upgrade" link when usage crosses 75%. The
// component is fed by /tokens/billing — the same source of truth the
// backend uses for the gate — so the visible counter and the actual
// quota can never disagree.
const CreditBadge = ({
  billing,
  service,
}: {
  billing: BillingSnapshot;
  service: 'asr' | 'tts';
}) => {
  const credits = service === 'asr' ? billing.asr : billing.tts;
  const used = credits.used;
  const total = credits.total;
  const remaining = credits.remaining;
  const pct = total === 0 ? 100 : Math.min(100, (used / total) * 100);
  const overConsumed = remaining === 0;
  const lowOnCredits = !overConsumed && pct >= 75;
  const resetAt = billing.period_ends_at ? new Date(billing.period_ends_at) : null;
  const resetLabel = resetAt && !Number.isNaN(resetAt.getTime())
    ? resetAt.toLocaleDateString(undefined, { month: 'short', day: '2-digit' })
    : null;
  const cadenceLabel =
    billing.period_days === 7 ? 'refreshes weekly'
      : billing.period_days === 30 ? 'refreshes monthly'
      : 'auto-refreshes';
  const tier = billing.tier.toUpperCase();
  const formatN = (n: number) => new Intl.NumberFormat('en-IN').format(n);

  return (
    <div className="carbon-card mb-3 p-3 md:px-4 md:py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={clsx(
            'flex h-9 w-9 flex-shrink-0 items-center justify-center transition-colors',
            overConsumed ? 'bg-[#fff1f1] text-[#da1e28]' : 'bg-[#edf5ff] text-arclogi-primary',
          )}>
            <CoinsIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-sm font-semibold text-[#161616]">
                {formatN(remaining)}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
                of {formatN(total)} {service.toUpperCase()} credits left
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.32px] text-[#6f6f6f]">
              <span className={clsx(
                'border px-1.5 py-0.5 font-mono font-semibold',
                billing.tier === 'free'
                  ? 'border-[#8d8d8d] text-[#525252]'
                  : 'border-arclogi-primary text-arclogi-primary',
              )}>
                {tier}
              </span>
              <span className="font-mono">{cadenceLabel}</span>
              {resetLabel && (
                <span className="font-mono">· next {resetLabel}</span>
              )}
            </div>
          </div>
        </div>

        {/* Bar + upgrade link */}
        <div className="flex items-center gap-3 ml-auto">
          <div className="hidden sm:block w-32 h-1.5 bg-[#e0e0e0]">
            <div
              className={clsx(
                'h-1.5 transition-all',
                overConsumed ? 'bg-[#da1e28]' : lowOnCredits ? 'bg-[#f1c21b]' : 'bg-arclogi-primary',
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
          {(billing.tier === 'free' || overConsumed || lowOnCredits) && (
            <Link
              to="/pricing#tier-builder"
              className="inline-flex items-center gap-1 border border-arclogi-primary bg-white px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.32px] text-arclogi-primary transition-colors hover:bg-arclogi-primary hover:text-white"
            >
              Upgrade
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      {overConsumed && (
        <div className="mt-2 flex items-start gap-2 border border-[#da1e28] bg-[#fff1f1] p-2 text-[11px] text-[#161616]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[#da1e28]" />
          <span>
            You're out of {service.toUpperCase()} credits for this period.
            {' '}
            {billing.tier === 'free'
              ? <>Upgrade to <strong>Builder</strong> for 3,000 ASR / 5,000 TTS credits per month, or wait until your monthly grant refreshes.</>
              : <>Wait for the period to refresh on <strong>{resetLabel}</strong> or upgrade to a higher tier.</>}
          </span>
        </div>
      )}
    </div>
  );
};

const MaintenanceView = ({ type }: { type: 'ASR' | 'TTS' }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="relative flex flex-col items-center justify-center min-h-[62vh] bg-[#161616] overflow-hidden"
  >
    <NeuralGrid />
    <div className="relative z-10 bg-white/5 backdrop-blur-2xl p-10 md:p-12 rounded-[3rem] border border-white/10 shadow-2xl max-w-md w-full mx-4 text-center">
      <ShieldAlertIcon className="h-16 w-16 text-[#f1c21b] mx-auto mb-6 animate-pulse" />
      <h2 className="text-3xl font-semibold text-white tracking-normal mb-4 uppercase">{type} Engine Suspended</h2>
      <p className="text-[#6f6f6f] font-semibold uppercase tracking-widest text-[10px] mb-8 leading-relaxed">
        Maintenance Protocol Active · The {type === 'ASR' ? 'speech recognition' : 'speech synthesis'} engine has been temporarily suspended by the administrator.
      </p>
      <a
        href="/"
        className="block w-full py-4 bg-white text-[#161616] rounded-2xl font-semibold uppercase tracking-widest text-xs hover:bg-[#e0e0e0] transition-all"
      >
        Return to Core
      </a>
    </div>
  </motion.div>
);


/* ─── Field requirement badges ─── */
const ReqTag = () => (
  <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.32px] bg-[#fff1f1] text-[#a2191f] border border-[#ffd7d9]">
    Required
  </span>
);
const OptTag = () => (
  <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.32px] bg-[#f4f4f4] text-[#6f6f6f] border border-[#e0e0e0]">
    Optional
  </span>
);

/* ─── Voice Card ─── */
const VoiceCard = ({ name, subtitle, badge, selected, modelInfo, onClick }: {
  id: string; name: string; subtitle: string; badge: string; selected: boolean; modelInfo?: string; onClick: () => void;
}) => {
  const sep = name.indexOf(' · ');
  const englishName = sep > -1 ? name.slice(0, sep) : name;
  const nativeName = sep > -1 ? name.slice(sep + 3) : '';
  return (
    <button
      onClick={onClick}
      className={clsx(
        "relative w-full overflow-hidden border text-left transition-all p-4 flex flex-col",
        selected
          ? "border-arclogi-primary bg-[#edf5ff]"
          : "border-[#e0e0e0] bg-white hover:border-[#c6c6c6] hover:bg-[#f4f4f4]"
      )}
    >
      {/* Badge + check */}
      <div className="flex items-center justify-between mb-4">
        <span className={clsx(
          "text-[9px] font-semibold uppercase tracking-[0.32px] px-1.5 py-0.5",
          selected ? "bg-arclogi-primary text-white" : "bg-[#f4f4f4] text-[#6f6f6f] border border-[#e0e0e0]"
        )}>
          {badge}
        </span>
        {selected && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex h-5 w-5 flex-shrink-0 items-center justify-center bg-arclogi-primary">
            <Check className="h-3 w-3 text-white" />
          </motion.div>
        )}
      </div>

      {/* Native name — visual anchor */}
      {nativeName && (
        <div className={clsx(
          "text-2xl font-light leading-none mb-1",
          selected ? "text-arclogi-primary" : "text-[#161616]"
        )}>{nativeName}</div>
      )}

      {/* English name */}
      <div className={clsx(
        "text-sm font-semibold mb-3",
        selected ? "text-arclogi-primary" : "text-[#161616]"
      )}>{englishName}</div>

      {/* Subtitle */}
      <p className={clsx(
        "text-[11px] leading-relaxed mt-auto",
        selected ? "text-arclogi-primary/70" : "text-[#6f6f6f]"
      )}>{subtitle}</p>

      {modelInfo && (
        <p className={clsx(
          "mt-2 text-[9px] font-semibold uppercase tracking-[0.32px]",
          selected ? "text-arclogi-primary/50" : "text-[#a8a8a8]"
        )}>{modelInfo}</p>
      )}
    </button>
  );
};


/* ─── TTS voices — multi-speaker arclogi-vits-v1 ─── */
const TTS_VOICES = [
  { id: 'Sita', name: 'Sita', native: 'सीता', subtitle: 'Studio-grade female Nepali voice', badge: 'Neural Female', modelInfo: 'arclogi-vits-v1 • Best quality' },
  { id: 'Gita', name: 'Gita', native: 'गीता', subtitle: 'Warm, natural female Nepali voice', badge: 'Neural Female', modelInfo: 'arclogi-vits-v1 • Good quality' },
  { id: 'Bibek', name: 'Bibek', native: 'विवेक', subtitle: 'Clear, grounded male Nepali voice', badge: 'Neural Male', modelInfo: 'arclogi-vits-v1 • Best quality' },
  { id: 'Prakash', name: 'Prakash', native: 'प्रकाश', subtitle: 'Natural, even male Nepali voice', badge: 'Neural Male', modelInfo: 'arclogi-vits-v1 • Good quality' },
];

/* ─── VoxCPM multilingual sample scripts (per supported language) ───
   When the multilingual engine + a language are picked, the script box loads a
   matching native-language sample. Two samples each so the Sample button can
   shuffle. Keys MUST match the language names from /tts/engines. */
const VOX_SAMPLES: Record<string, string[]> = {
  'English': ["Hello, welcome to our multilingual speech studio.", "The quick brown fox jumps over the lazy dog near the river."],
  'Mandarin Chinese': ["你好，欢迎使用我们的多语言语音合成系统。", "今天天气很好，我们一起去公园散步吧。"],
  'Cantonese': ["你好，歡迎使用我哋嘅多語言語音系統。", "今日天氣好好，不如一齊去飲茶啦。"],
  'Spanish': ["Hola, bienvenido a nuestro estudio de voz multilingüe.", "El sol brilla sobre las montañas en una mañana tranquila."],
  'French': ["Bonjour et bienvenue dans notre studio vocal multilingue.", "Le soleil se lève doucement sur la ville endormie."],
  'German': ["Hallo und willkommen in unserem mehrsprachigen Sprachstudio.", "Die Sonne geht langsam über den ruhigen Bergen auf."],
  'Italian': ["Ciao e benvenuto nel nostro studio vocale multilingue.", "Il sole sorge lentamente sulle colline silenziose."],
  'Portuguese': ["Olá, bem-vindo ao nosso estúdio de voz multilíngue.", "O sol nasce devagar sobre as montanhas tranquilas."],
  'Russian': ["Здравствуйте, добро пожаловать в нашу мультиязычную голосовую студию.", "Солнце медленно встаёт над тихими горами."],
  'Japanese': ["こんにちは、多言語音声スタジオへようこそ。", "朝の光が静かな街をやさしく照らしています。"],
  'Korean': ["안녕하세요, 다국어 음성 스튜디오에 오신 것을 환영합니다.", "아침 햇살이 고요한 도시를 부드럽게 비춥니다."],
  'Arabic': ["مرحبًا، أهلًا بك في استوديو الصوت متعدد اللغات.", "تشرق الشمس بهدوء فوق الجبال في الصباح الباكر."],
  'Turkish': ["Merhaba, çok dilli ses stüdyomuza hoş geldiniz.", "Güneş sessiz dağların üzerinde yavaşça yükseliyor."],
  'Vietnamese': ["Xin chào, chào mừng bạn đến với phòng thu giọng nói đa ngôn ngữ.", "Mặt trời từ từ mọc lên trên những ngọn núi yên tĩnh."],
  'Thai': ["สวัสดีค่ะ ยินดีต้อนรับสู่สตูดิโอเสียงหลายภาษาของเรา", "แสงแดดยามเช้าส่องสว่างเหนือเมืองอันเงียบสงบ"],
  'Indonesian': ["Halo, selamat datang di studio suara multibahasa kami.", "Matahari terbit perlahan di atas pegunungan yang tenang."],
  'Hindi': ["नमस्ते, हमारे बहुभाषी वॉइस स्टूडियो में आपका स्वागत है।", "सुबह की धूप शांत पहाड़ों पर धीरे-धीरे फैल रही है।"],
  'Dutch': ["Hallo en welkom in onze meertalige spraakstudio.", "De zon komt langzaam op boven de stille bergen."],
  'Polish': ["Cześć, witaj w naszym wielojęzycznym studiu głosowym.", "Słońce powoli wschodzi nad cichymi górami."],
  'Swedish': ["Hej och välkommen till vår flerspråkiga röststudio.", "Solen går långsamt upp över de tysta bergen."],
  'Greek': ["Γεια σας, καλώς ήρθατε στο πολύγλωσσο φωνητικό μας στούντιο.", "Ο ήλιος ανατέλλει αργά πάνω από τα ήσυχα βουνά."],
  'Czech': ["Ahoj, vítejte v našem vícejazyčném hlasovém studiu.", "Slunce pomalu vychází nad tichými horami."],
  'Hungarian': ["Üdvözöljük a többnyelvű hangstúdiónkban.", "A nap lassan felkel a csendes hegyek fölött."],
  'Finnish': ["Hei ja tervetuloa monikieliseen äänistudioomme.", "Aurinko nousee hitaasti hiljaisten vuorten ylle."],
  'Hebrew': ["שלום, ברוכים הבאים לאולפן הקול הרב-לשוני שלנו.", "השמש זורחת לאט מעל ההרים השקטים."],
  'Romanian': ["Bună ziua și bine ați venit în studioul nostru vocal multilingv.", "Soarele răsare încet peste munții liniștiți."],
  'Ukrainian': ["Привіт, ласкаво просимо до нашої багатомовної голосової студії.", "Сонце повільно сходить над тихими горами."],
  'Malay': ["Helo, selamat datang ke studio suara pelbagai bahasa kami.", "Matahari terbit perlahan di atas pergunungan yang tenang."],
  'Filipino': ["Kumusta, maligayang pagdating sa aming multilingguwal na voice studio.", "Dahan-dahang sumisikat ang araw sa ibabaw ng tahimik na kabundukan."],
  'Danish': ["Hej og velkommen til vores flersprogede stemmestudie.", "Solen står langsomt op over de stille bjerge."],
};
const VOX_DEFAULT_SAMPLE = "Hello, welcome to our multilingual speech studio.";
const pickVoxSample = (lang: string, avoid?: string): string => {
  const list = VOX_SAMPLES[lang] || VOX_SAMPLES['English'] || [VOX_DEFAULT_SAMPLE];
  const pool = list.length > 1 && avoid ? list.filter(s => s !== avoid) : list;
  return (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length ? pool.length : list.length))];
};

type HistoryItem = { id: number; service: string; content: string; timestamp: string };

const relativeTime = (ts: string): string => {
  // SQLite CURRENT_TIMESTAMP is UTC "YYYY-MM-DD HH:MM:SS". Convert to valid
  // ISO 8601 (space -> 'T', append 'Z') so every browser parses it as UTC.
  // The previous "ts + 'Z'" left a space in the string, which Safari/Firefox
  // treat as Invalid Date and Chrome mis-parses — hence bogus "27d ago".
  const parsed = new Date(ts.replace(' ', 'T') + 'Z').getTime();
  if (Number.isNaN(parsed)) return '';
  const diff = Math.floor((Date.now() - parsed) / 1000);
  if (diff < 0) return 'just now';            // tolerate minor clock skew
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};


const Dashboard = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'asr' | 'tts'>('asr');

  // NST-107: clear any legacy `arclogi_api_token_*` localStorage entries
  // left over from before we retired the workspace API-token card. They
  // would otherwise still be shipped on every workspace call and cause
  // 401 "Invalid or expired API token" for free users with stale keys.
  useEffect(() => {
    localStorage.removeItem('arclogi_api_token_asr');
    localStorage.removeItem('arclogi_api_token_tts');
  }, []);

  // Workspace auth is always the session JWT. API keys (gunj_*) are for
  // the customer's own server-side code and live entirely in their
  // backend — never reach this UI.
  const buildAuthHeaders = useCallback((): Record<string, string> | undefined => {
    const jwt = localStorage.getItem('arclogi_token');
    return jwt ? { Authorization: `Bearer ${jwt}` } : undefined;
  }, []);

  // ── Billing + credits (NST-110) ────────────────────────────────────────
  // The workspace fetches /tokens/billing once on mount. It gives us
  // the user's tier (free vs paid), their remaining ASR/TTS credits this
  // period, and the can_mint_tokens flag we use to hide the API-token card
  // from non-paid users. We re-fetch after each successful submission so
  // the badge stays current without polling.
  const [billing, setBilling] = useState<BillingSnapshot | null>(null);
  const refreshBilling = useCallback(async () => {
    const jwt = localStorage.getItem('arclogi_token');
    if (!jwt) {
      setBilling(null);
      return;
    }
    try {
      const { data } = await axios.get<BillingSnapshot>(`${API_BASE_URL}/tokens/billing`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      setBilling(data);
    } catch {
      setBilling(null);
    }
  }, []);
  useEffect(() => { refreshBilling(); }, [refreshBilling]);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const fetchHistory = useCallback(async () => {
    const jwt = localStorage.getItem('arclogi_token');
    if (!jwt) return;
    try {
      const { data } = await axios.get<{ history: HistoryItem[] }>(`${API_BASE_URL}/auth/history`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      setHistory(data.history || []);
    } catch { /* silent */ }
  }, []);
  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Auto-refresh history every 30 s and whenever the tab regains focus
  useEffect(() => {
    const interval = setInterval(fetchHistory, 30_000);
    const onFocus = () => fetchHistory();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(interval); window.removeEventListener('focus', onFocus); };
  }, [fetchHistory]);

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<DashboardResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isCopied, setIsCopied] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  // Microphone & Audio References
  const [isRecording, setIsRecording] = useState(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);

  const ttsSamples = [
    "नेपालको प्रकृति संसारकै सबैभन्दा सुन्दर मानिन्छ। हिमाल, पहाड र तराईको विविधताले यो देशलाई अनुपम बनाउँछ। बिहानको उज्यालोमा हिमालको शिखर सुनको रंगमा चम्किन्छ। हावाले ल्याएको चिसो सुगन्धले मन शान्त पार्छ। यहाँको प्रकृतिमा एक पटक आउनेले पटक पटक फर्कन मन गर्छ।",
    "आजको युगमा प्रविधिले हाम्रो जीवन सजिलो बनाएको छ। मोबाइल फोनबाट हामी विश्वका जुनसुकै कुनामा रहेका मान्छेसँग कुरा गर्न सक्छौँ। इन्टरनेटको माध्यमबाट ज्ञान र सूचनाको ढोका सबैका लागि खुलेको छ। नेपालमा पनि डिजिटल क्रान्तिले नयाँ सम्भावनाहरू ल्याएको छ। युवा पुस्ताले यो अवसरलाई राम्रोसँग उपयोग गर्नुपर्छ।",
    "नेपालमा वर्षभरि विभिन्न चाडपर्वहरू मनाइन्छन्। दसैँ र तिहार नेपालीहरूका सबैभन्दा ठूला चाड हुन्। दसैँमा टीका र जमरा लगाउने परम्परा पुस्तौँपुस्तादेखि चलिआएको छ। घरपरिवार एकठाउँमा जम्मा हुँदा मनमा आनन्द र उत्साह भरिन्छ। यी चाडपर्वहरूले हाम्रो सांस्कृतिक पहिचानलाई जीवन्त राख्छन्।",
    "काठमाडौँको साँघुरो गल्लीमा एक वृद्ध महिला बस्थिन्। उनी हरेक बिहान आफ्नो साना बगैँचामा फूल फुलाउँथिन्। छिमेकी सबैले उनको बगैँचाको प्रशंसा गर्थे। एक दिन एक सानो बच्चाले सोध्यो — यति सुन्दर फूल कसरी फुलाउनु हुन्छ? उनले मुस्कुराउँदै भनिन् — माटोलाई माया दिए माटोले पनि माया फर्काउँछ।",
    "नेपाल दक्षिण एसियामा अवस्थित एक सुन्दर देश हो। यहाँ संसारका सबैभन्दा अग्ला दश चुचुरामध्ये आठ वटा पर्छन्। सगरमाथा संसारकै सबैभन्दा अग्लो पर्वत हो, जसको उचाइ आठ हजार आठ सय उनान्साठी मिटर छ। नेपालमा एकसय भन्दा बढी जातजाति र भाषाहरू पाइन्छन्। यो विविधता नै नेपालको सबैभन्दा ठूलो सम्पत्ति हो।",
  ];
  const [ttsText, setTtsText] = useState(() => ttsSamples[Math.floor(Math.random() * ttsSamples.length)]);
  const [selectedVoice, setSelectedVoice] = useState("Sita");
  const activeVoice = TTS_VOICES.find(v => v.id === selectedVoice);

  // ─── TTS engine: Nepali VITS (default) vs VoxCPM2 multilingual + cloning ───
  const [ttsEngine, setTtsEngine] = useState<'vits' | 'voxcpm'>('vits');
  const [voxMode, setVoxMode] = useState<'standard' | 'design' | 'clone' | 'ultimate'>('standard');
  const [voxLanguage, setVoxLanguage] = useState('English');
  const [voxDesign, setVoxDesign] = useState('');
  const [voxStyle, setVoxStyle] = useState('');
  const [voxRefB64, setVoxRefB64] = useState<string | null>(null);
  const [voxRefName, setVoxRefName] = useState<string | null>(null);
  const [voxRefText, setVoxRefText] = useState('');
  const [voxCfg, setVoxCfg] = useState(2.0);
  const [voxSteps, setVoxSteps] = useState(10);
  const [voxAdvanced, setVoxAdvanced] = useState(false);
  // Sidecar status + supported languages, fetched from /tts/engines.
  const [voxStatus, setVoxStatus] = useState<{ ready: boolean; device?: string; model?: string; error?: string | null } | null>(null);
  // Voice design + style guidance are VoxCPM2-only.
  const voxIs2B = (voxStatus?.model || '').toLowerCase().includes('voxcpm2');
  const [voxLanguages, setVoxLanguages] = useState<string[]>([]);
  // Mic-recording state for the cloning reference (own refs so it never clashes
  // with the ASR recorder above).
  const [voxRecording, setVoxRecording] = useState(false);
  const voxStreamRef = useRef<MediaStream | null>(null);
  const voxCtxRef = useRef<AudioContext | null>(null);
  const voxProcRef = useRef<ScriptProcessorNode | null>(null);
  const voxChunksRef = useRef<Float32Array[]>([]);

  const blobToVoxRef = (blob: Blob, name: string) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setVoxRefB64(result.includes(',') ? result.split(',')[1] : result);
      setVoxRefName(name);
    };
    reader.readAsDataURL(blob);
  };

  const startVoxRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no mic");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voxStreamRef.current = stream;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC({ sampleRate: 16000 });
      voxCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      voxProcRef.current = proc;
      voxChunksRef.current = [];
      proc.onaudioprocess = (e) => { voxChunksRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
      source.connect(proc); proc.connect(ctx.destination);
      setVoxRecording(true); setError(null);
    } catch {
      setError("Microphone access denied or not available.");
    }
  };

  const stopVoxRecording = () => {
    if (voxProcRef.current) {
      const blob = encodeWAV(voxChunksRef.current, 16000);
      blobToVoxRef(blob, "recorded_reference.wav");
    }
    voxProcRef.current?.disconnect();
    voxCtxRef.current?.close().catch(() => {});
    voxStreamRef.current?.getTracks().forEach(t => t.stop());
    voxProcRef.current = null; voxCtxRef.current = null; voxStreamRef.current = null;
    setVoxRecording(false);
  };

  const loadVoxReference = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      // Strip the "data:audio/wav;base64," prefix → raw base64.
      setVoxRefB64(result.includes(',') ? result.split(',')[1] : result);
      setVoxRefName(file.name);
    };
    reader.readAsDataURL(file);
  };

  // Poll the VoxCPM sidecar status when the multilingual engine is in view, so
  // the UI can show "warming up" while the 2B model loads. Nepali stays usable.
  useEffect(() => {
    if (ttsEngine !== 'voxcpm') return;
    let alive = true;
    const fetchEngines = async () => {
      try {
        const { data } = await axios.get(`${API_BASE_URL}/tts/engines`);
        const vox = (data.engines || []).find((e: { id: string }) => e.id === 'voxcpm');
        if (!alive || !vox) return;
        setVoxStatus({ ready: !!vox.ready, ...(vox.status || {}) });
        if (Array.isArray(vox.languages) && vox.languages.length) setVoxLanguages(vox.languages);
      } catch { /* sidecar may be down — handled by the banner */ }
    };
    fetchEngines();
    const id = setInterval(fetchEngines, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [ttsEngine]);

  // Swap the script box to a sample in the matching language when the engine or
  // the VoxCPM language changes. Nepali engine restores a Nepali sample.
  useEffect(() => {
    if (ttsEngine === 'voxcpm') {
      setTtsText(prev => pickVoxSample(voxLanguage, prev));
    } else {
      setTtsText(ttsSamples[Math.floor(Math.random() * ttsSamples.length)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsEngine, voxLanguage]);

  // Engine-aware labels for the shared script/output panels below.
  const voxModeLabel = ({ standard: 'Standard', design: 'Voice Design', clone: 'Voice Clone', ultimate: 'Ultimate Clone' } as const)[voxMode];
  const ttsDisplayName = ttsEngine === 'voxcpm' ? 'VoxCPM2' : (activeVoice?.name || '');
  const ttsDisplaySub = ttsEngine === 'voxcpm' ? `${voxLanguage} · ${voxModeLabel}` : (activeVoice?.native || '');
  const ttsDisplayBadge = ttsEngine === 'voxcpm' ? 'Multilingual' : (activeVoice?.badge || '');
  const ttsFileLabel = ttsEngine === 'voxcpm' ? 'voxcpm' : selectedVoice.toLowerCase();

  // Resource caps — admin-controlled, fetched via /admin/settings/public
  const asrMaxFileMb = Number(settings?.asr_max_file_size_mb ?? 10);
  const asrMaxDurationSec = Number(settings?.asr_max_duration_seconds ?? 180);
  const ttsMaxChars = Number(settings?.tts_max_chars ?? 2000);
  const ttsMaxWords = Number(settings?.tts_max_words ?? 350);
  const ttsWordCount = ttsText.trim() ? ttsText.trim().split(/\s+/).length : 0;
  const ttsOverLimit = ttsText.length > ttsMaxChars || ttsWordCount > ttsMaxWords;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Audio Analyzer for Waveform
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const [frequencyBars, setFrequencyBars] = useState<number[]>(new Array(64).fill(0));

  // Audit H16/H17: a dedicated ref so the recorder's AudioContext never clobbers
  // the playback analyzer's (the two used to share audioContextRef and leak),
  // plus trackers to revoke the last TTS blob URL and to cancel the status-poll
  // loop on unmount.
  const recorderCtxRef = useRef<AudioContext | null>(null);
  const ttsObjectUrlRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollActiveRef = useRef(false);

  // Memoize the selected-file preview URL so the JSX doesn't mint (and leak) a
  // fresh blob URL on every render; revoke it when the file changes / unmounts.
  const filePreviewUrl = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => { if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl); };
  }, [filePreviewUrl]);

  const initAudioAnalyzer = () => {
    if (!audioRef.current || analyserRef.current) return;

    try {
      const AudioContextClass = window.AudioContext || (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256; // Increased from 128 for better resolution

      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(new ArrayBuffer(bufferLength));

      analyserRef.current = analyser;
      dataArrayRef.current = dataArray;
      sourceRef.current = source;
      audioContextRef.current = ctx;
    } catch (err) {
      console.error("Failed to initialize audio analyzer:", err);
    }
  };

  const playAudio = async () => {
    if (!audioRef.current) return;

    if (!analyserRef.current) initAudioAnalyzer();

    if (audioContextRef.current?.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    try {
      await audioRef.current.play();
      setIsPlaying(true);
    } catch (err) {
      console.error("Playback failed:", err);
    }
  };

  const updateWaveform = React.useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current || !isPlaying) return;

    analyserRef.current.getByteFrequencyData(dataArrayRef.current);

    // Create a symmetric/mirrored waveform for a more premium centered look
    const samples = [];
    const binCount = dataArrayRef.current.length;

    // Focus on the core speech frequencies (approx 100Hz - 4kHz)
    // Most energy is in the first 25-30% of the bins for a 256 fftSize
    const activeBins = Math.floor(binCount * 0.4);
    const step = activeBins / 32;

    for (let i = 0; i < 32; i++) {
        const startBin = Math.floor(i * step);
        const endBin = Math.floor((i + 1) * step);
        let sum = 0;
        for (let j = startBin; j < endBin; j++) sum += dataArrayRef.current[j];
        const avg = sum / (endBin - startBin || 1);

        // Intensity scaling for more organic-looking motion
        const intensity = (avg / 255) * 100;
        samples.push(Math.max(8, intensity * 1.5));
    }

    // Mirror the 32 samples to create 64 bars (left mirrors right)
    const mirroredBars = [...[...samples].reverse(), ...samples];
    setFrequencyBars(mirroredBars);

    animationRef.current = requestAnimationFrame(updateWaveform);
  }, [isPlaying]);

  useEffect(() => {
    if (isPlaying) {
        animationRef.current = requestAnimationFrame(updateWaveform);
    } else {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        setFrequencyBars(new Array(64).fill(6));
    }
    return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, updateWaveform]);
  // Audio queue for batch processing
  const [audioQueue, setAudioQueue] = useState<QueueItem[]>([]);
  const [processingFileName, setProcessingFileName] = useState<string | null>(null);

  useEffect(() => {
    if (location.hash === '#tts') {
      setActiveTab('tts');
    } else if (location.hash === '#asr') {
      setActiveTab('asr');
    }
  }, [location.hash]);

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
    // Poll every 60s instead of 5s — settings rarely change and this was causing 400+ requests
    const interval = setInterval(fetchSettings, 60000);
    return () => {
        clearInterval(interval);
        stopRecordingResources();
    };
  }, []);

  const stopRecordingResources = () => {
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    // Only the recorder context here — the playback analyzer context lives on
    // audioContextRef and is closed by the unmount cleanup (audit H16).
    if (recorderCtxRef.current) {
        recorderCtxRef.current.close();
        recorderCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
    }
    chunksRef.current = [];
  };

  // Unmount cleanup (audit H16/H17): cancel the status-poll loop so it can't
  // keep hitting the API after we leave the page, close the playback analyzer
  // AudioContext, and revoke the last TTS object URL.
  useEffect(() => {
    return () => {
      pollActiveRef.current = false;
      if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }
      if (sourceRef.current) { try { sourceRef.current.disconnect(); } catch { /* noop */ } sourceRef.current = null; }
      if (analyserRef.current) { try { analyserRef.current.disconnect(); } catch { /* noop */ } analyserRef.current = null; }
      if (audioContextRef.current) { try { audioContextRef.current.close(); } catch { /* noop */ } audioContextRef.current = null; }
      if (ttsObjectUrlRef.current) { URL.revokeObjectURL(ttsObjectUrlRef.current); ttsObjectUrlRef.current = null; }
    };
  }, []);



  // Auto-process queue when current transcription completes
  useEffect(() => {
    if (!isLoading && result && audioQueue.length > 0 && activeTab === 'asr') {
      const timer = setTimeout(async () => {
        const nextItem = audioQueue[0];
        setAudioQueue(prev => prev.slice(1));
        setFile(nextItem.file);
        setProcessingFileName(nextItem.name);
        setResult(null);
        setError(null);
        setIsLoading(true);
        const formData = new FormData();
        formData.append('file', nextItem.file);
        try {
          const auth = buildAuthHeaders();
          const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
            headers: {
              'Content-Type': 'multipart/form-data',
              ...(auth || {}),
            },
          });
          if (response.data.job_id) { pollTaskStatus(response.data.job_id, 'asr'); refreshBilling(); }
        } catch (err) {
          setError(errorDetail(err, "An error occurred."));
          setIsLoading(false);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, result, audioQueue.length, activeTab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const newFile = e.target.files[0];
      const cap = asrMaxFileMb * 1024 * 1024;
      if (newFile.size > cap) {
        setError(`File ${(newFile.size / (1024 * 1024)).toFixed(1)} MB exceeds the ${asrMaxFileMb} MB limit.`);
        e.target.value = "";
        return;
      }
      if (isLoading) {
        setAudioQueue(prev => [...prev, {
          id: Date.now().toString(),
          file: newFile,
          name: newFile.name,
          addedAt: Date.now()
        }]);
      } else {
        setFile(newFile);
        setProcessingFileName(null);
        setResult(null);
        setError(null);
      }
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
      // Keep the recorder context on its OWN ref — overwriting audioContextRef
      // here used to strand the playback analyzer's context (audit H16).
      recorderCtxRef.current = audioContext;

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
      if (isLoading) {
        setAudioQueue(prev => [...prev, {
          id: Date.now().toString(),
          file: recordedFile,
          name: "recorded_audio.wav",
          addedAt: Date.now()
        }]);
      } else {
        setFile(recordedFile);
        setProcessingFileName(null);
        setResult(null);
        setError(null);
      }
    }
    stopRecordingResources();
    setIsRecording(false);
  };

  const encodeWAV = (samples: Float32Array[], sampleRate: number) => {
    const flatSamples = flattenArray(samples);
    const buffer = new ArrayBuffer(44 + flatSamples.length * 2);
    const view = new DataView(buffer);
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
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
    for (const b of channelBuffer) { result.set(b, offset); offset += b.length; }
    return result;
  };

  const handleTranscribe = async (overrideFile?: File) => {
    const targetFile = overrideFile || file;
    if (!targetFile) { setError("Please select or record an audio file first."); return; }
    setIsLoading(true);
    setError(null);
    setProcessingFileName(targetFile.name);
    const formData = new FormData();
    formData.append('file', targetFile);
    try {
      const auth = buildAuthHeaders();
      const response = await axios.post(`${API_BASE_URL}/asr/transcribe`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          ...(auth || {}),
        },
      });
      if (response.data.job_id) pollTaskStatus(response.data.job_id, 'asr');
    } catch (err) {
      setError(errorDetail(err, "An error occurred during transcription."));
      setIsLoading(false);
    }
  };

  const pollTaskStatus = async (jobId: string, type: 'asr' | 'tts') => {
    const endpoint = type === 'asr' ? 'asr/status' : 'tts/status';
    let transientFailures = 0;
    const MAX_TRANSIENT = 5;
    const POLL_DEADLINE_MS = 3 * 60 * 1000; // give up after 3 min (audit H17)
    const deadline = Date.now() + POLL_DEADLINE_MS;

    // Supersede any previous poll loop and arm this one.
    if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }
    pollActiveRef.current = true;

    const stop = () => { pollActiveRef.current = false; };
    const schedule = (ms: number) => {
        pollTimerRef.current = setTimeout(() => { if (pollActiveRef.current) poll(); }, ms);
    };

    const poll = async () => {
        // Bail if cancelled (navigation/unmount/new job) or past the deadline.
        if (!pollActiveRef.current) return;
        if (Date.now() > deadline) {
            stop();
            setError("The job is taking longer than expected. Please try again.");
            setIsLoading(false);
            return;
        }
        try {
            const auth = buildAuthHeaders();
            const res = await axios.get(`${API_BASE_URL}/${endpoint}/${jobId}`, {
                ...(type === 'tts' ? { responseType: 'blob' } : {}),
                headers: auth,
            });
            if (!pollActiveRef.current) return; // cancelled while awaiting
            transientFailures = 0; // reset on success
            const contentType = String(res.headers['content-type'] ?? '');
            if (type === 'tts' && contentType === 'audio/wav') {
                stop();
                const audioBlob = res.data;
                // Revoke the previous synthesis URL before minting a new one.
                if (ttsObjectUrlRef.current) URL.revokeObjectURL(ttsObjectUrlRef.current);
                const audioUrl = URL.createObjectURL(audioBlob);
                ttsObjectUrlRef.current = audioUrl;
                const latency = res.headers['x-latency-ms'];
                setResult({ transcription: `Neural synthesis complete. Profile: ${selectedVoice}`, latency_ms: parseInt(latency || "0"), audioBlob });
                if (audioRef.current) {
                  audioRef.current.src = audioUrl;
                  playAudio();
                }
                setIsLoading(false);
                fetchHistory();
                return;
            }
            if (type === 'asr' && res.data.status === 'SUCCESS') {
                stop();
                const r = res.data.result;
                // The worker now flags engine failures explicitly (audit H3) —
                // surface them instead of rendering the error as a transcript.
                if (r && r.error) { setError("Transcription failed. Your credit was not charged. Please try again."); }
                else { setResult(r); }
                setIsLoading(false); fetchHistory(); return;
            }
            let data = res.data;
            if (type === 'tts' && contentType?.includes('application/json')) {
                const text = await res.data.text(); data = JSON.parse(text);
            }
            if (data.status === 'FAILURE') { stop(); setError(`Engine reported a failure: ${data.error || 'Unknown error'}`); setIsLoading(false); }
            else if (data.status === 'SUCCESS' && type === 'asr') { stop(); setResult(data.result); setIsLoading(false); fetchHistory(); }
            else { schedule(1500); }
        } catch (err) {
            if (!pollActiveRef.current) return;
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;
                // Hard stop only on ownership denial
                if (status === 403) {
                    stop();
                    setError(errorDetail(err, "Access denied."));
                    setIsLoading(false);
                    return;
                }
                // Retry on transient network / server errors
                transientFailures++;
                if (transientFailures < MAX_TRANSIENT) {
                    schedule(2000 * transientFailures);
                    return;
                }
            }
            stop();
            console.error("Polling failed after retries", err);
            setError("Engine unreachable. Please try again.");
            setIsLoading(false);
        }
    };
    poll();
  };

  const handleSynthesize = async () => {
    if (!ttsText) return;
    // Guard VoxCPM modes that need extra inputs before spending a credit.
    if (ttsEngine === 'voxcpm') {
      if ((voxMode === 'clone' || voxMode === 'ultimate') && !voxRefB64) {
        setError('Upload or record a reference audio clip to clone a voice.'); return;
      }
      if (voxMode === 'ultimate' && !voxRefText.trim()) {
        setError('Ultimate Clone needs the transcript of your reference clip.'); return;
      }
      if (voxMode === 'design' && !voxDesign.trim()) {
        setError('Describe the voice you want to design.'); return;
      }
    }
    setIsLoading(true); setError(null);
    if (audioRef.current) { audioRef.current.pause(); setIsPlaying(false); }
    try {
      const auth = buildAuthHeaders();
      const payload = ttsEngine === 'voxcpm'
        ? {
            text: ttsText,
            engine: 'voxcpm',
            mode: voxMode,
            language: voxLanguage,
            voice_design: voxMode === 'design' ? voxDesign : undefined,
            style: voxMode === 'clone' ? (voxStyle || undefined) : undefined,
            reference_audio_b64: (voxMode === 'clone' || voxMode === 'ultimate') ? voxRefB64 : undefined,
            reference_text: voxMode === 'ultimate' ? (voxRefText || undefined) : undefined,
            cfg_value: voxCfg,
            inference_timesteps: voxSteps,
          }
        : { text: ttsText, voice: selectedVoice, tempo: 1.0, pitch: 0.0, engine: 'vits' };
      const response = await axios.post(`${API_BASE_URL}/tts/synthesize`, payload, {
        headers: auth,
      });
      if (response.data.job_id) { pollTaskStatus(response.data.job_id, 'tts'); refreshBilling(); }
    } catch (err) {
      setError(errorDetail(err, "An error occurred during synthesis."));
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (result?.transcription) { navigator.clipboard.writeText(result.transcription); setIsCopied(true); setTimeout(() => setIsCopied(false), 2000); }
  };

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        playAudio();
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) { audioRef.current.currentTime = time; setCurrentTime(time); }
  };

  const downloadAudio = () => {
    if (result?.audioBlob) {
      const url = window.URL.createObjectURL(result.audioBlob);
      const link = document.createElement('a'); link.href = url;
      link.setAttribute('download', `gunj_tts_${ttsFileLabel}.wav`);
      document.body.appendChild(link); link.click(); link.remove();
      // Revoke once the download has had time to start (audit H16).
      setTimeout(() => window.URL.revokeObjectURL(url), 10000);
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden bg-white">
        <NeuralGrid />
        <FloatingOrbs />
        <NoiseTexture />

        <audio
            ref={audioRef}
            crossOrigin="anonymous"
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onEnded={() => setIsPlaying(false)}
        />

        <div className="carbon-container relative z-10 py-4 md:py-6">

          {/* ─── Header ─── */}
          <ScrollReveal>
            <div className="mb-6 border-b border-[#e0e0e0] pb-0">
              <div className="carbon-label mb-4 text-arclogi-primary inline-flex items-center gap-2">
                <WaveIcon className="h-3.5 w-3.5" />
                Gunj Workspace
              </div>
              {/* ─── Mode switcher — unified full-width segmented control ─── */}
              <div className="grid grid-cols-2 gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                {([
                  { id: 'asr', title: 'ASR', sub: 'Speech to text', Icon: AsrIcon, activeBg: 'bg-arclogi-primary' },
                  { id: 'tts', title: 'TTS', sub: 'Text to speech', Icon: TtsIcon, activeBg: 'bg-[#161616]' },
                ] as const).map(({ id, title, sub, Icon, activeBg }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      onClick={() => { setActiveTab(id); setResult(null); setError(null); }}
                      aria-pressed={isActive}
                      className={clsx(
                        "group relative flex items-center gap-4 px-5 py-4 text-left transition-colors md:px-6 md:py-5",
                        isActive ? clsx(activeBg, "text-white") : "bg-white text-[#525252] hover:bg-[#f4f4f4]"
                      )}
                    >
                      <span
                        className={clsx(
                          "flex h-10 w-10 shrink-0 items-center justify-center transition-colors",
                          isActive ? "bg-white/15 text-white" : "bg-[#f4f4f4] text-[#525252] group-hover:bg-white group-hover:text-arclogi-primary"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="flex flex-col">
                        <span className={clsx("font-sans text-base font-semibold leading-tight md:text-lg", isActive ? "text-white" : "text-[#161616]")}>
                          {title}
                        </span>
                        <span className={clsx("mt-0.5 text-xs", isActive ? "text-white/70" : "text-[#8d8d8d]")}>
                          {sub}
                        </span>
                      </span>
                      {/* active accent edge */}
                      <span className={clsx("absolute inset-x-0 bottom-0 h-0.5 transition-colors", isActive ? "bg-white/40" : "bg-transparent")} />
                    </button>
                  );
                })}
              </div>

              {/* ─── Title + description ─── */}
              <div className="mt-6">
                <h1 className="font-sans text-4xl font-semibold text-[#000000] md:text-5xl">
                  {activeTab === 'asr' ? 'Speech to text' : 'Text to speech'}
                </h1>
                <p className="carbon-body mt-3 max-w-xl">
                  {activeTab === 'asr'
                    ? 'Upload or record Nepali audio for accurate transcription from our neural engine.'
                    : 'Convert Nepali text into natural, human-like speech using our neural TTS engine.'}
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* ─── Operational limits band ─── */}
          <ScrollReveal delay={0.1}>
            <div className="mb-4 flex flex-wrap gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
              {(activeTab === 'asr' ? [
                ['WAV · MP3 · FLAC', 'Accepted formats'],
                [`${asrMaxFileMb} MB`, 'Max file size'],
                [`${Math.round(asrMaxDurationSec / 60)} min`, 'Max duration'],
                ['Async · Celery', 'Processing'],
              ] : [
                ['WAV', 'Output format'],
                [`${ttsMaxChars.toLocaleString()} chars`, 'Max input'],
                [`${ttsMaxWords} words`, 'Word limit'],
                ['Sentence-split', 'Synthesis mode'],
              ]).map(([v, k]) => (
                <div key={k} className="flex-1 min-w-[140px] bg-[#f4f4f4] px-5 py-4">
                  <div className="font-mono text-sm font-semibold text-[#000000]">{v}</div>
                  <div className="carbon-label mt-1">{k}</div>
                </div>
              ))}
            </div>
          </ScrollReveal>

          {/* ─── Full-width workspace ─── */}
          <div className="space-y-3">

          <AnimatePresence mode="wait">
            {activeTab === 'asr' ? (
              settings && settings.asr_enabled === false ? (
                <MaintenanceView key="asr-m" type="ASR" />
              ) : (
                <motion.div key="asr" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>

                  {/* Workspace always auths with the session JWT. API
                      keys live on /tokens and are for the customer's
                      own server-side code — see ApiTokenCard removal
                      note at the top of this file. */}
                  {billing && <CreditBadge billing={billing} service="asr" />}

                  {/* Step 1+2: Upload & Transcribe — side by side */}
                  <div className="carbon-card mb-3 p-5 md:p-6">
                    <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
                      <div>
                        <div className="carbon-label text-arclogi-primary mb-1">Step 1 · Upload &amp; Transcribe</div>
                        <h2 className="font-sans text-xl font-semibold text-[#000000]">Upload audio, read the transcript</h2>
                      </div>
                      <span className="inline-flex items-center gap-2 border border-[#c6c6c6] bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.32px] text-[#0043ce]">
                        <span className="h-1.5 w-1.5 bg-arclogi-primary" />
                        Max {asrMaxFileMb} MB · {Math.round(asrMaxDurationSec / 60)} min
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:items-stretch">
                      {/* Left: Upload + Mic + Preview + Transcribe */}
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          {/* File Upload */}
                          <div className={clsx("relative", isLoading && "opacity-50 pointer-events-none")}>
                            <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" id="audio-upload" disabled={isLoading} />
                            <label htmlFor="audio-upload" className="relative flex flex-col h-32 justify-end border border-dashed border-[#c6c6c6] p-3 cursor-pointer overflow-hidden transition-all hover:bg-[#f4f4f4] hover:border-arclogi-primary group">
                              <div className="bg-[#edf5ff] p-2 inline-block self-start group-hover:bg-arclogi-primary/15 transition-colors mb-auto mt-0">
                                <Upload className="h-4 w-4 text-arclogi-primary" />
                              </div>
                              <h3 className="text-xs font-semibold text-[#161616] line-clamp-1">{file && !isRecording ? file.name : "Choose file"}</h3>
                              <p className="text-[9px] text-[#6f6f6f] mt-0.5">WAV · MP3 · FLAC</p>
                            </label>
                          </div>

                          {/* Microphone */}
                          <button
                            onClick={isRecording ? stopRecording : startRecording}
                            disabled={isLoading}
                            className={clsx(
                              "relative flex flex-col h-32 w-full justify-end items-start text-left border border-dashed p-3 transition-colors overflow-hidden group",
                              isRecording ? "border-[#da1e28] bg-[#fff1f1]" : "border-[#c6c6c6] hover:bg-[#f4f4f4] hover:border-arclogi-primary",
                              isLoading && "opacity-50 pointer-events-none cursor-not-allowed"
                            )}
                          >
                            {isRecording && (
                              <motion.div animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="absolute inset-0 bg-[#da1e28]/10" />
                            )}
                            <div className={clsx(
                              "p-2 inline-block self-start mb-auto transition-colors",
                              isRecording ? "bg-[#da1e28] text-white animate-pulse" : "bg-[#edf5ff] text-arclogi-primary group-hover:bg-arclogi-primary/15"
                            )}>
                              {isRecording ? <Square className="h-4 w-4 fill-current" /> : <AsrIcon className="h-4 w-4" />}
                            </div>
                            <h3 className={clsx("text-xs font-semibold", isRecording ? "text-[#a2191f]" : "text-[#161616]")}>
                              {isRecording ? "Click to stop" : "Record mic"}
                            </h3>
                            <p className="text-[9px] text-[#6f6f6f] mt-0.5">16 kHz · Real-time</p>
                          </button>
                        </div>

                        {/* Audio preview (when file selected) */}
                        {file && !isRecording && (
                          <div className="bg-white border border-[#e0e0e0] p-3">
                            <p className="carbon-label mb-1.5">Preview</p>
                            <audio src={filePreviewUrl ?? undefined} controls className="w-full outline-none h-8" />
                          </div>
                        )}

                        {/* Transcribe button — always rendered to prevent layout shift */}
                        <button
                          type="button"
                          onClick={() => handleTranscribe()}
                          disabled={isLoading || !file || isRecording}
                          className={clsx(
                            "carbon-button w-full justify-center",
                            (!file || isRecording) && "opacity-40 cursor-not-allowed",
                            isLoading && "cursor-wait opacity-70"
                          )}
                        >
                          {isLoading ? (
                            <span className="flex items-center whitespace-nowrap"><Loader2 className="h-4 w-4 animate-spin mr-3" />Processing</span>
                          ) : (
                            <span className="flex items-center whitespace-nowrap"><Play className="h-4 w-4 mr-3 fill-current" />Transcribe audio</span>
                          )}
                        </button>

                        {/* Processing Status */}
                        {isLoading && processingFileName && (
                          <div className="flex items-center gap-3 p-3 bg-[#edf5ff] border border-arclogi-primary/30">
                            <div className="relative flex-shrink-0">
                              <div className="h-2 w-2 bg-arclogi-primary animate-pulse" />
                              <div className="absolute inset-0 h-2 w-2 bg-arclogi-primary animate-ping opacity-30" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="carbon-label text-arclogi-primary">Processing</p>
                              <p className="text-xs font-medium text-[#161616] truncate">{processingFileName}</p>
                            </div>
                            <Loader2 className="h-4 w-4 text-arclogi-primary animate-spin flex-shrink-0" />
                          </div>
                        )}

                        {/* Queue */}
                        {audioQueue.length > 0 && (
                          <div className="space-y-2">
                            <p className="carbon-label px-1">Queue · {audioQueue.length} pending</p>
                            {audioQueue.map((item, idx) => (
                              <div key={item.id} className="flex items-center gap-3 p-3 bg-[#f4f4f4] border border-[#e0e0e0]">
                                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center bg-[#e0e0e0] text-[10px] font-semibold text-[#525252]">
                                  {idx + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-[#525252] truncate">{item.name}</p>
                                  <p className="text-[10px] text-[#6f6f6f]">Waiting in queue</p>
                                </div>
                                <button
                                  onClick={() => setAudioQueue(prev => prev.filter(q => q.id !== item.id))}
                                  className="p-1.5 text-[#8d8d8d] hover:text-[#a2191f] transition-colors flex-shrink-0"
                                  title="Remove from queue"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Error */}
                        {error && (
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-[#fff1f1] border border-[#da1e28] text-[#a2191f] flex items-center font-semibold text-sm">
                            <AlertCircle className="h-4 w-4 mr-2.5 flex-shrink-0" />
                            {error}
                          </motion.div>
                        )}
                      </div>

                      {/* Right: Transcription result panel */}
                      <motion.div layout transition={{ layout: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }} className="carbon-dark-panel p-5 text-white min-h-[128px] flex flex-col">
                        {!result && !isLoading && (
                          <div className="flex-1 flex flex-col items-center justify-center opacity-30 select-none">
                            <WaveIcon className="h-8 w-8 mb-3" />
                            <p className="text-sm font-semibold">Transcription will appear here</p>
                            <p className="text-xs mt-1">Upload or record audio to begin</p>
                          </div>
                        )}

                        {isLoading && (
                          <div className="flex-1 flex flex-col items-center justify-center gap-3">
                            <div className="h-8 w-8 border-2 border-white/20 border-t-arclogi-primary rounded-full animate-spin" />
                            <p className="text-sm font-semibold">Transcribing audio</p>
                            <p className="text-xs text-white/50">Neural engine processing</p>
                          </div>
                        )}

                        {result && !isLoading && (
                          <div className="flex flex-col h-full">
                            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6f6f6f]">Transcription Ready</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold text-white/50 tabular-nums">{result.latency_ms > 0 ? `${(result.latency_ms / 1000).toFixed(2)} s` : ''}</span>
                                <button
                                  onClick={copyToClipboard}
                                  className="inline-flex items-center gap-1.5 border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                                >
                                  {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                  <span>{isCopied ? "Copied" : "Copy"}</span>
                                </button>
                              </div>
                            </div>

                            <div className="flex-1 overflow-auto mb-4">
                              <p className="text-xl font-medium text-white leading-relaxed">{result.transcription}</p>
                            </div>

                            {result.confidence && (
                              <div className="flex items-center space-x-3">
                                <span className="text-[10px] font-semibold text-[#6f6f6f] uppercase tracking-widest flex-shrink-0">Confidence</span>
                                <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${result.confidence * 100}%` }} className="h-full bg-arclogi-primary rounded-full" />
                                </div>
                                <span className="text-xs font-semibold text-arclogi-primary flex-shrink-0">{(result.confidence * 100).toFixed(1)}%</span>
                              </div>
                            )}
                          </div>
                        )}
                      </motion.div>
                    </div>
                  </div>

                  {/* NST-114: Recent ASR transcripts — matches profile Neural archive */}
                  {history.filter(h => h.service === 'asr').length > 0 && (
                    <div className="carbon-card p-5 md:p-6">
                      <div className="mb-5 flex items-start justify-between gap-4 flex-wrap">
                        <div>
                          <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                            <AsrIcon className="h-3 w-3" /> Neural archive
                          </div>
                          <h2 className="font-sans text-lg font-semibold text-[#000000]">Recent transcriptions</h2>
                          <p className="carbon-body text-xs mt-1">Auto-saved ASR outputs from this account. Click to reload.</p>
                        </div>
                        <span className="inline-flex items-center border border-[#c6c6c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#525252]">
                          {history.filter(h => h.service === 'asr').length} records
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0] max-h-[420px] overflow-y-auto">
                        {history.filter(h => h.service === 'asr').map((item) => (
                          <button
                            key={item.id}
                            onClick={() => setResult({ transcription: item.content, latency_ms: 0 })}
                            className="bg-white p-4 text-left transition-colors hover:bg-[#f4f4f4]"
                          >
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <span className="carbon-label text-arclogi-primary inline-flex items-center gap-1.5">
                                <span className="flex h-5 w-5 items-center justify-center bg-[#edf5ff]"><AsrIcon className="h-2.5 w-2.5" /></span>
                                ASR · Output
                              </span>
                              <span className="font-mono text-[10px] text-[#8d8d8d] tabular-nums">{relativeTime(item.timestamp)}</span>
                            </div>
                            <p className="text-sm leading-relaxed text-[#161616] line-clamp-3">{item.content}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )
            ) : (
              settings && settings.tts_enabled === false ? (
                <MaintenanceView key="tts-m" type="TTS" />
              ) : (
                <motion.div key="tts" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>

                  {billing && <CreditBadge billing={billing} service="tts" />}

                  {/* Engine selector — Nepali VITS vs VoxCPM2 multilingual + cloning */}
                  <div className="carbon-card mb-3 px-5 py-4 md:px-6">
                    <div className="carbon-label text-arclogi-primary mb-2">Step 1 · Engine</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                      {[
                        { id: 'vits' as const, name: 'Nepali Voices', sub: 'arclogi-vits-v1 · 4 studio voices', tag: 'Native Nepali' },
                        { id: 'voxcpm' as const, name: 'Multilingual & Cloning', sub: 'VoxCPM2 · 30 languages · clone any voice', tag: 'New' },
                      ].map((e) => {
                        const on = ttsEngine === e.id;
                        return (
                          <button
                            key={e.id}
                            onClick={() => { setTtsEngine(e.id); setResult(null); setError(null); }}
                            className={clsx(
                              "text-left p-4 transition-colors",
                              on ? "bg-[#161616] text-white" : "bg-white text-[#161616] hover:bg-[#f4f4f4]"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-sans text-base font-semibold">{e.name}</span>
                              <span className={clsx(
                                "px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.32px] border",
                                on ? "border-arclogi-primary/40 bg-arclogi-primary/20 text-arclogi-primary" : "border-[#c6c6c6] bg-[#f4f4f4] text-[#525252]"
                              )}>{e.tag}</span>
                            </div>
                            <div className={clsx("mt-1 text-xs", on ? "text-white/60" : "text-[#525252]")}>{e.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                    {ttsEngine === 'voxcpm' && voxStatus && !voxStatus.ready && (
                      <div className="mt-3 flex items-center gap-2 border border-[#f1c21b] bg-[#fcf4d6] px-3 py-2 text-xs font-semibold text-[#684e1a]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {voxStatus.error
                          ? `Multilingual engine offline — ${voxStatus.error}`
                          : 'Multilingual engine is warming up (loading the 2B model). Nepali voices remain available.'}
                      </div>
                    )}
                    {ttsEngine === 'voxcpm' && voxStatus?.ready && (
                      <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-[#0e6027]">
                        <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                        VoxCPM2 ready{voxStatus.device ? ` · ${voxStatus.device}` : ''}
                      </div>
                    )}
                  </div>

                  {/* Step 2 (VITS): Voice Selection */}
                  {ttsEngine === 'vits' && (
                  <div className="carbon-card mb-3 px-5 py-4 md:px-6">
                    <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                      <div>
                        <div className="carbon-label text-arclogi-primary mb-0.5">Step 2 · Voice</div>
                        <h2 className="font-sans text-base font-semibold text-[#000000]">Select voice profile</h2>
                      </div>
                      <span className="carbon-tag">Premium neural</span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0]">
                      {TTS_VOICES.map((v) => (
                        <VoiceCard
                          key={v.id}
                          id={v.id}
                          name={`${v.name} · ${v.native}`}
                          subtitle={v.subtitle}
                          badge={v.badge}
                          modelInfo={v.modelInfo}
                          selected={selectedVoice === v.id}
                          onClick={() => setSelectedVoice(v.id)}
                        />
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Step 2 (VoxCPM): Mode + cloning / design controls */}
                  {ttsEngine === 'voxcpm' && (
                  <div className="carbon-card mb-3 px-5 py-4 md:px-6">
                    <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                      <div>
                        <div className="carbon-label text-arclogi-primary mb-0.5">Step 2 · Mode</div>
                        <h2 className="font-sans text-base font-semibold text-[#000000]">Choose what to generate</h2>
                      </div>
                      <span className="carbon-tag">VoxCPM2 · 30 languages</span>
                    </div>

                    {/* Mode tabs */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#e0e0e0] border border-[#e0e0e0] mb-4">
                      {[
                        { id: 'standard' as const, name: 'Standard', sub: 'Plain multilingual speech' },
                        { id: 'design' as const, name: 'Voice Design', sub: 'Describe a voice in words' },
                        { id: 'clone' as const, name: 'Voice Clone', sub: 'Clone from a sample' },
                        { id: 'ultimate' as const, name: 'Ultimate Clone', sub: 'Max fidelity + transcript' },
                      ].map((m) => {
                        const on = voxMode === m.id;
                        return (
                          <button
                            key={m.id}
                            onClick={() => setVoxMode(m.id)}
                            className={clsx("text-left p-3 transition-colors", on ? "bg-arclogi-primary text-white" : "bg-white text-[#161616] hover:bg-[#f4f4f4]")}
                          >
                            <div className="text-sm font-semibold">{m.name}</div>
                            <div className={clsx("mt-0.5 text-[11px]", on ? "text-white/70" : "text-[#525252]")}>{m.sub}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Language hint */}
                    <div className="flex items-center gap-3 mb-4 flex-wrap">
                      <span className="carbon-label text-[#525252]">Language</span>
                      <select
                        value={voxLanguage}
                        onChange={(e) => setVoxLanguage(e.target.value)}
                        className="border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] focus:border-arclogi-primary focus:outline-none"
                      >
                        {(voxLanguages.length ? voxLanguages : ['English', 'Mandarin Chinese', 'Spanish', 'French', 'German', 'Hindi', 'Japanese', 'Korean', 'Arabic', 'Russian']).map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                      <span className="text-[11px] text-[#8d8d8d]">Auto-detected from your text — this is just a hint.</span>
                    </div>

                    {/* Voice design input */}
                    {voxMode === 'design' && (
                      <div className="mb-3">
                        <label className="carbon-label text-[#525252] mb-1 block">Describe the voice<ReqTag /></label>
                        <input
                          value={voxDesign}
                          onChange={(e) => setVoxDesign(e.target.value)}
                          placeholder="A young woman, gentle and warm, speaking calmly"
                          className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#a8a8a8] focus:border-arclogi-primary focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-[#8d8d8d]">
                          Describes the voice's character — it is <strong>not spoken</strong>. Only the script below is voiced.
                        </p>
                        {voxStatus?.ready && !voxIs2B && (
                          <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#684e1a] bg-[#fcf4d6] border border-[#f1c21b] px-2 py-1">
                            <AlertCircle className="h-3 w-3 flex-shrink-0" />
                            Voice design needs the VoxCPM2 model. On this test model the description is ignored (not spoken).
                          </p>
                        )}
                      </div>
                    )}

                    {/* Reference audio for cloning */}
                    {(voxMode === 'clone' || voxMode === 'ultimate') && (
                      <div className="mb-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <div>
                          <label className="carbon-label text-[#525252] mb-1 block">Reference audio (voice to clone)<ReqTag /></label>
                          <div className="flex items-stretch gap-2">
                            <label className={clsx(
                              "flex flex-1 min-w-0 cursor-pointer items-center gap-2 border border-dashed px-3 py-3 text-sm",
                              voxRecording ? "border-[#c6c6c6] bg-[#f4f4f4] text-[#a8a8a8] pointer-events-none" : "border-[#c6c6c6] bg-[#f4f4f4] text-[#525252] hover:border-arclogi-primary"
                            )}>
                              <Upload className="h-4 w-4 flex-shrink-0 text-arclogi-primary" />
                              <span className="truncate">{voxRefName || 'Upload a clip (3–10 s)'}</span>
                              <input
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                disabled={voxRecording}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) loadVoxReference(f); }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={voxRecording ? stopVoxRecording : startVoxRecording}
                              className={clsx(
                                "flex flex-shrink-0 items-center gap-2 border px-3 py-3 text-sm font-semibold transition-colors",
                                voxRecording
                                  ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]"
                                  : "border-[#c6c6c6] bg-white text-[#161616] hover:border-arclogi-primary hover:text-arclogi-primary"
                              )}
                              title={voxRecording ? 'Stop recording' : 'Record reference from mic'}
                            >
                              {voxRecording
                                ? <><Square className="h-4 w-4 fill-current animate-pulse" /> Stop</>
                                : <><AsrIcon className="h-4 w-4" /> Record</>}
                            </button>
                          </div>
                          {voxRefName && !voxRecording && (
                            <button
                              type="button"
                              onClick={() => { setVoxRefB64(null); setVoxRefName(null); }}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#a2191f] hover:underline"
                            >
                              <X className="h-3 w-3" /> Clear reference ({voxRefName})
                            </button>
                          )}
                          {voxRecording && (
                            <p className="mt-1 text-[11px] font-semibold text-[#a2191f]">● Recording — speak now, then press Stop.</p>
                          )}
                        </div>
                        {voxMode === 'clone' && (
                          <div>
                            <label className="carbon-label text-[#525252] mb-1 block">Style<OptTag /></label>
                            <input
                              value={voxStyle}
                              onChange={(e) => setVoxStyle(e.target.value)}
                              placeholder="slightly faster, cheerful tone"
                              className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#a8a8a8] focus:border-arclogi-primary focus:outline-none"
                            />
                            <p className="mt-1 text-[11px] text-[#8d8d8d]">Steers delivery — <strong>not spoken</strong>.{voxStatus?.ready && !voxIs2B ? ' Ignored on this test model (VoxCPM2 only).' : ''}</p>
                          </div>
                        )}
                        {voxMode === 'ultimate' && (
                          <div>
                            <label className="carbon-label text-[#525252] mb-1 block">Reference transcript (what the clip says)<ReqTag /></label>
                            <input
                              value={voxRefText}
                              onChange={(e) => setVoxRefText(e.target.value)}
                              placeholder="Exact words spoken in the reference clip"
                              className="w-full border border-[#c6c6c6] bg-white px-3 py-2 text-sm text-[#161616] placeholder:text-[#a8a8a8] focus:border-arclogi-primary focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Advanced controls */}
                    <button
                      onClick={() => setVoxAdvanced(v => !v)}
                      className="text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252] hover:text-arclogi-primary"
                    >
                      {voxAdvanced ? '− Hide' : '+ Show'} advanced controls
                    </button>
                    {voxAdvanced && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <div className="flex justify-between text-xs text-[#525252] mb-1"><span>Expressiveness (cfg)</span><span className="tabular-nums font-semibold">{voxCfg.toFixed(1)}</span></div>
                          <input type="range" min={1} max={4} step={0.1} value={voxCfg} onChange={(e) => setVoxCfg(parseFloat(e.target.value))} className="w-full accent-arclogi-primary" />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs text-[#525252] mb-1"><span>Quality (diffusion steps)</span><span className="tabular-nums font-semibold">{voxSteps}</span></div>
                          <input type="range" min={4} max={30} step={1} value={voxSteps} onChange={(e) => setVoxSteps(parseInt(e.target.value))} className="w-full accent-arclogi-primary" />
                        </div>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Step 2+3: Script & Audio — side by side */}
                  <div className="carbon-card mb-3 p-5 md:p-6">
                    <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
                      <div>
                        <div className="carbon-label text-arclogi-primary mb-1">Step 3 · Script &amp; Audio</div>
                        <div className="flex items-center gap-3 flex-wrap">
                          <h2 className="font-sans text-xl font-semibold text-[#000000]">{ttsEngine === 'voxcpm' ? 'Enter text in any language' : 'Enter text, then listen'}</h2>
                          <span className="inline-flex items-center gap-1.5 border border-[#c6c6c6] bg-[#f4f4f4] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.32px]">
                            <TtsIcon className="h-3 w-3 text-arclogi-primary" />
                            <span className="text-[#161616]">{ttsDisplayName}</span>
                            <span className="text-[#c6c6c6]">·</span>
                            <span className="text-[#525252]">{ttsDisplaySub}</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold uppercase tracking-[0.32px]">
                        <button
                          type="button"
                          onClick={() => {
                            if (ttsEngine === 'voxcpm') {
                              setTtsText(pickVoxSample(voxLanguage, ttsText));
                            } else {
                              const others = ttsSamples.filter(s => s !== ttsText);
                              setTtsText(others[Math.floor(Math.random() * others.length)]);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 border border-[#c6c6c6] bg-white px-3 py-1.5 text-[#525252] transition-colors hover:border-arclogi-primary hover:text-arclogi-primary"
                        >
                          <Shuffle className="h-3 w-3" />
                          Sample
                        </button>
                        <span className="inline-flex items-center gap-2 border border-[#c6c6c6] bg-white px-3 py-1.5 text-[#0043ce]">
                          <span className="h-1.5 w-1.5 bg-arclogi-primary" />
                          Max chars · {ttsMaxChars}
                        </span>
                        <span className="inline-flex items-center gap-2 border border-[#c6c6c6] bg-white px-3 py-1.5 text-[#0043ce]">
                          <span className="h-1.5 w-1.5 bg-arclogi-primary" />
                          Max words · {ttsMaxWords}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">

                      {/* Left: Script input */}
                      <div className="flex flex-col gap-3">

                        <textarea
                          value={ttsText}
                          onChange={e => setTtsText(e.target.value)}
                          placeholder={ttsEngine === 'voxcpm' ? 'Type or paste text in any of the 30 supported languages…' : 'नेपाली पाठ टाइप गर्नुस् वा टाँस्नुस्…'}
                          className={clsx(
                            "w-full min-h-[224px] resize-none border bg-white px-4 py-3 text-base font-normal text-[#161616] placeholder:text-[#a8a8a8] focus:outline-none",
                            ttsOverLimit ? "border-[#da1e28]" : "border-[#c6c6c6] focus:border-arclogi-primary"
                          )}
                          style={{ lineHeight: '1.5' }}
                        />

                        <div className="flex items-end justify-between gap-4 flex-wrap">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-sm font-medium tabular-nums">
                              <span className={clsx(
                                "inline-flex items-center gap-2 border px-3 py-1.5",
                                ttsText.length > ttsMaxChars
                                  ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]"
                                  : "border-[#e0e0e0] bg-white text-[#525252]"
                              )}>
                                <span className="carbon-label">Chars</span>
                                <span className="font-semibold">{ttsText.length} / {ttsMaxChars}</span>
                              </span>
                              <span className={clsx(
                                "inline-flex items-center gap-2 border px-3 py-1.5",
                                ttsWordCount > ttsMaxWords
                                  ? "border-[#da1e28] bg-[#fff1f1] text-[#a2191f]"
                                  : "border-[#e0e0e0] bg-white text-[#525252]"
                              )}>
                                <span className="carbon-label">Words</span>
                                <span className="font-semibold">{ttsWordCount} / {ttsMaxWords}</span>
                              </span>
                            </div>
                            {ttsOverLimit && (
                              <p className="text-xs font-semibold text-[#a2191f] flex items-center gap-2">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Over the synthesis limit. Trim the text before submitting.
                              </p>
                            )}
                          </div>
                          <MagneticButton
                            onClick={handleSynthesize}
                            disabled={!ttsText || isLoading || ttsOverLimit}
                            className={clsx(
                              "carbon-button min-w-44 justify-center",
                              (!ttsText || isLoading || ttsOverLimit) && "cursor-not-allowed opacity-60"
                            )}
                          >
                            {isLoading ? (
                              <span className="flex items-center whitespace-nowrap"><Loader2 className="h-4 w-4 animate-spin mr-2" />Synthesizing</span>
                            ) : (
                              <span className="flex items-center whitespace-nowrap"><WaveIcon className="h-4 w-4 mr-2" />Convert to speech<ArrowRight className="h-4 w-4 ml-2" /></span>
                            )}
                          </MagneticButton>
                        </div>
                      </div>

                      {/* Right: Audio output */}
                      <div className="flex flex-col">
                        <div className="carbon-dark-panel p-5 text-white flex flex-col flex-1 min-h-[224px]">
                          {result && result.audioBlob ? (
                            <>
                              {/* Voice identity strip */}
                              <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/10">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-arclogi-primary/20 border border-arclogi-primary/30">
                                    <TtsIcon className="h-4 w-4 text-arclogi-primary" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm font-semibold text-white">{ttsDisplayName}</span>
                                      <span className="text-white/30">·</span>
                                      <span className="text-sm text-white/60">{ttsDisplaySub}</span>
                                    </div>
                                    <span className="mt-0.5 inline-flex items-center px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.32px] bg-arclogi-primary/20 text-arclogi-primary border border-arclogi-primary/30">
                                      {ttsDisplayBadge}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6f6f6f]">Ready</span>
                                </div>
                              </div>

                              {/* Waveform */}
                              <div className="h-16 mb-3 flex items-center justify-between px-1 gap-[2px] bg-white/5 border border-white/5 overflow-hidden">
                                {frequencyBars.map((height, i) => (
                                  <motion.div
                                    key={i}
                                    className="flex-1 bg-arclogi-primary rounded-full"
                                    animate={{
                                      height: `${Math.min(100, Math.max(8, height))}%`,
                                      opacity: 0.3 + (height / 100) * 0.7
                                    }}
                                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                                    style={{
                                      originY: 0.5,
                                      boxShadow: height > 35 ? `0 0 20px rgba(8, 145, 178, ${height / 250})` : 'none'
                                    }}
                                  />
                                ))}
                              </div>

                              {/* Controls */}
                              <div className="flex items-center gap-3 mt-auto">
                                <button onClick={togglePlayPause} className="p-3 bg-white text-[#161616] rounded-full hover:scale-110 active:scale-95 transition-all shadow-xl flex-shrink-0">
                                  {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
                                </button>
                                <div className="flex-grow space-y-1.5 min-w-0">
                                  <div className="flex justify-between text-[11px] font-semibold text-[#6f6f6f] tabular-nums">
                                    <span className={isPlaying ? "text-arclogi-primary" : ""}>{formatTime(currentTime)}</span>
                                    <span>{formatTime(duration)}</span>
                                  </div>
                                  <input type="range" min="0" max={duration || 0} step="0.01" value={currentTime} onChange={handleSeek}
                                    className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-arclogi-primary"
                                  />
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  {result.latency_ms > 0 && <span className="hidden sm:block text-[10px] font-semibold tabular-nums text-[#6f6f6f] border border-white/10 px-2 py-1">{(result.latency_ms / 1000).toFixed(2)} s</span>}
                                  <button
                                    onClick={downloadAudio}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-white/5 border border-white/10 text-white hover:bg-white/20 transition-all"
                                    title={`Download gunj_tts_${ttsFileLabel}.wav`}
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-[0.32px]">
                                      {ttsFileLabel}.wav
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </>
                          ) : isLoading ? (
                            <div className="flex flex-col items-center justify-center flex-1 gap-4">
                              <div className="h-10 w-10 rounded-full border-2 border-arclogi-primary/20 border-t-arclogi-primary animate-spin" />
                              <div className="text-center">
                                <p className="text-sm font-semibold text-white">Synthesizing audio</p>
                                <p className="text-[10px] text-[#6f6f6f] uppercase tracking-widest mt-1">Neural engine processing</p>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center flex-1 gap-4">
                              <div className="flex items-end gap-[3px] h-10 opacity-20">
                                {Array.from({ length: 20 }, (_, i) => (
                                  <div
                                    key={i}
                                    className="w-1.5 bg-arclogi-primary rounded-full"
                                    style={{ height: `${Math.max(15, Math.abs(Math.sin(i * 0.6)) * 100)}%` }}
                                  />
                                ))}
                              </div>
                              <div className="text-center">
                                <p className="text-sm font-semibold text-[#6f6f6f]">Audio will appear here</p>
                                <p className="text-[10px] text-[#393939] uppercase tracking-widest mt-1">Enter text and synthesize</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Error display */}
                  {error && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 bg-[#fff1f1] border border-[#da1e28] text-[#a2191f] flex items-center font-semibold text-sm mt-3 mb-3">
                      <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  {/* NST-114: Recent TTS history — matches profile Neural archive */}
                  {history.filter(h => h.service === 'tts').length > 0 && (
                    <div className="carbon-card mt-3 p-5 md:p-6">
                      <div className="mb-5 flex items-start justify-between gap-4 flex-wrap">
                        <div>
                          <div className="carbon-label text-arclogi-primary mb-1 inline-flex items-center gap-2">
                            <TtsIcon className="h-3 w-3" /> Neural archive
                          </div>
                          <h2 className="font-sans text-lg font-semibold text-[#000000]">Recent synthesis</h2>
                          <p className="carbon-body text-xs mt-1">Auto-saved TTS inputs from this account. Click to reload.</p>
                        </div>
                        <span className="inline-flex items-center border border-[#c6c6c6] bg-white px-3 py-1.5 text-xs font-semibold text-[#525252]">
                          {history.filter(h => h.service === 'tts').length} records
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#e0e0e0] border border-[#e0e0e0] max-h-[420px] overflow-y-auto">
                        {history.filter(h => h.service === 'tts').map((item) => (
                          <button
                            key={item.id}
                            onClick={() => setTtsText(item.content)}
                            className="bg-white p-4 text-left transition-colors hover:bg-[#f4f4f4]"
                          >
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <span className="carbon-label text-[#161616] inline-flex items-center gap-1.5">
                                <span className="flex h-5 w-5 items-center justify-center bg-[#161616] text-white"><TtsIcon className="h-2.5 w-2.5" /></span>
                                TTS · Input
                              </span>
                              <span className="font-mono text-[10px] text-[#8d8d8d] tabular-nums">{relativeTime(item.timestamp)}</span>
                            </div>
                            <p className="text-sm leading-relaxed text-[#161616] line-clamp-3">{item.content}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                </motion.div>
              )
            )}
          </AnimatePresence>
          </div> {/* /workspace */}

          {/* ─── Engine specs panel ─── */}
          <ScrollReveal delay={0.3}>
            <div className="mt-12 border border-[#e0e0e0]">
              <div className={clsx(
                "flex items-center justify-between gap-4 px-5 py-4 border-b border-[#e0e0e0]",
                activeTab === 'asr' ? "bg-arclogi-primary" : "bg-[#161616]"
              )}>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center bg-white/15">
                    {activeTab === 'asr'
                      ? <AsrIcon className="h-4 w-4 text-white" />
                      : <TtsIcon className="h-4 w-4 text-white" />
                    }
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.32px] text-white/50 mb-0.5">
                      {activeTab === 'asr' ? 'ASR · Speech recognition engine' : 'TTS · Speech synthesis engine'}
                    </div>
                    <div className="font-mono text-sm font-semibold text-white">
                      {activeTab === 'asr' ? 'Wav2Vec2 · MMS-300M · v1.4.0' : (ttsEngine === 'voxcpm' ? 'VoxCPM2 · multilingual + cloning' : 'VITS · arclogi-vits-v1')}
                    </div>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/40 animate-pulse" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.32px] text-white/50">
                    {activeTab === 'asr' ? 'Nepali ASR' : (ttsEngine === 'voxcpm' ? '30 languages' : 'Nepali TTS')}
                  </span>
                </div>
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-[#e0e0e0]"
                >
                  {(activeTab === 'asr' ? [
                    { value: '300M', label: 'Parameters', sub: 'Wav2Vec2 MMS' },
                    { value: '9.01%', label: 'WER (test)', sub: 'Word error rate' },
                    { value: '2.35%', label: 'CER (test)', sub: 'Char error rate' },
                    { value: 'CTC + KenLM', label: 'Decoder', sub: '4-gram unpruned' },
                    { value: '16 kHz', label: 'Input rate', sub: 'Sample rate' },
                    { value: 'Real-time', label: 'Latency', sub: 'Low latency' },
                  ] : ttsEngine === 'voxcpm' ? [
                    { value: '2B', label: 'Parameters', sub: 'Diffusion-AR' },
                    { value: '48 kHz', label: 'Output rate', sub: 'Studio quality' },
                    { value: '30 langs', label: 'Languages', sub: 'Auto-detected' },
                    { value: 'Cloning', label: 'Voice', sub: 'Clone + design' },
                    { value: 'Tokenizer-free', label: 'Architecture', sub: 'VoxCPM2' },
                    { value: 'Sidecar', label: 'Inference', sub: 'Isolated engine' },
                  ] : [
                    { value: '86M', label: 'Parameters', sub: 'VITS architecture' },
                    { value: '22.05 kHz', label: 'Output rate', sub: 'Sample rate' },
                    { value: '4 voices', label: 'Speakers', sub: 'Sita · Gita · Bibek · Prakash' },
                    { value: 'VITS', label: 'Architecture', sub: 'Multi-speaker' },
                    { value: 'Per-sentence', label: 'Synthesis', sub: 'Natural prosody' },
                    { value: 'CPU', label: 'Inference', sub: '2 workers' },
                  ]).map(({ value, label, sub }) => (
                    <div key={label} className="bg-white px-5 py-4">
                      <div className={clsx(
                        "font-mono font-semibold leading-none",
                        value.length > 6 ? "text-sm" : "text-lg",
                        activeTab === 'asr' ? "text-arclogi-primary" : "text-[#161616]"
                      )}>{value}</div>
                      <div className="carbon-label mt-1.5">{label}</div>
                      <div className="mt-0.5 text-[10px] text-[#525252] truncate">{sub}</div>
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </PageTransition>
  );
};

export default Dashboard;
