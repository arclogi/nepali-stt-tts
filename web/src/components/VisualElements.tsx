
import { motion, useMotionValue, useSpring } from 'framer-motion';
import React, { useRef } from 'react';
import clsx from 'clsx';

const seededUnit = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

const NODE_FIELD_POINTS = Array.from({ length: 15 }, (_, i) => ({
  id: i,
  x: seededUnit(i + 1) * 100,
  y: seededUnit(i + 21) * 100,
  size: seededUnit(i + 41) * 2 + 1,
  duration: 3 + seededUnit(i + 61) * 2,
}));

const AUDIO_PARTICLES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  initialX: seededUnit(i + 101) * 100,
  durationY: 15 + seededUnit(i + 121) * 10,
  speakX1: seededUnit(i + 141) * 100,
  speakX2: seededUnit(i + 161) * 100 + (seededUnit(i + 181) - 0.5) * 5,
}));

// Very subtle Carbon-friendly texture. It keeps the UI from feeling sterile
// without turning the product into a decorative sci-fi surface.
export const NoiseTexture = () => (
  <div className="fixed inset-0 z-[100] pointer-events-none opacity-[0.015] mix-blend-multiply select-none"
       style={{
         backgroundImage: 'repeating-linear-gradient(0deg, rgba(22, 22, 22, 0.45) 0 1px, transparent 1px 2px)',
       }}>
  </div>
);

// Flat technical grid for the IBM Carbon-inspired theme.
export const NeuralGrid = ({ isProcessing = false }: { isProcessing?: boolean }) => {
  return (
    <div className="fixed inset-0 -z-20 overflow-hidden pointer-events-none">
      <div
        className={`absolute inset-0 carbon-grid-bg transition-opacity duration-500 ${isProcessing ? 'opacity-100' : 'opacity-60'}`}
        style={{
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), transparent 70%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), transparent 70%)'
         }}
      />
    </div>
  );
};

// Kept for compatibility with existing pages. Carbon avoids decorative glow orbs.
export const FloatingOrbs = () => null;

// Faint Neural Node Field: Small glowing dots with thin connecting lines
export const NeuralNodeField = () => {
  const nodes = NODE_FIELD_POINTS;

  return (
    <div className="fixed inset-0 -z-15 pointer-events-none opacity-[0.08]">
      <svg className="w-full h-full text-[#161616]">
        {nodes.map((node, i) => (
          <React.Fragment key={node.id}>
            {nodes.slice(i + 1, i + 4).map((target, j) => (
              <motion.line
                key={`${i}-${j}`}
                x1={`${node.x}%`}
                y1={`${node.y}%`}
                x2={`${target.x}%`}
                y2={`${target.y}%`}
                stroke="currentColor"
                strokeWidth="0.5"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.1, 0.3, 0.1] }}
                transition={{ duration: 4, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
            <motion.circle
              cx={`${node.x}%`}
              cy={`${node.y}%`}
              r={node.size}
              fill="currentColor"
              animate={{ opacity: [0.2, 0.6, 0.2], scale: [1, 1.2, 1] }}
              transition={{ duration: node.duration, repeat: Infinity, delay: i * 0.1 }}
            />
          </React.Fragment>
        ))}
      </svg>
    </div>
  );
};

// Ambient Audio Particle Drift: Floating particles that react to audio activity
export const AudioParticles = ({ isUserSpeaking = false, isSystemSpeaking = false }: { isUserSpeaking?: boolean, isSystemSpeaking?: boolean }) => {
  const particles = AUDIO_PARTICLES;

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute w-1 h-1 bg-arclogi-primary/20"
          initial={{ x: `${p.initialX}%`, y: "110%" }}
          animate={{
            y: "-10%",
            x: isUserSpeaking ? [`${p.speakX1}%`, `${p.speakX2}%`] : undefined,
            scale: isSystemSpeaking ? [1, 1.5, 1] : 1
          }}
          transition={{
            y: { duration: p.durationY, repeat: Infinity, ease: "linear" },
            x: { duration: 0.2, repeat: isUserSpeaking ? Infinity : 0 },
            scale: { duration: 0.5, repeat: isSystemSpeaking ? Infinity : 0 }
          }}
        />
      ))}
    </div>
  );
};

// Neural Breathing Ripples: Faint expanding circles from center
export const BreathingRipples = () => (
  <div className="fixed inset-0 -z-20 flex items-center justify-center pointer-events-none opacity-[0.02]">
    {[...Array(3)].map((_, i) => (
      <motion.div
        key={i}
        className="absolute border border-arclogi-primary"
        initial={{ width: 0, height: 0, opacity: 0.5 }}
        animate={{ width: "100vmax", height: "100vmax", opacity: 0 }}
        transition={{ duration: 8, repeat: Infinity, delay: i * 2.5, ease: "easeOut" }}
      />
    ))}
  </div>
);

// Nepali Identity Background: Subtle mountain silhouette
export const NepaliIdentity = () => (
  <div className="fixed bottom-0 left-0 w-full -z-25 pointer-events-none opacity-[0.018] select-none translate-y-4">
    <svg viewBox="0 0 1440 320" xmlns="http://www.w3.org/2000/svg">
      <path
        fill="currentColor"
        className="text-arclogi-primary"
        d="M0,224L120,192C240,160,480,96,720,112C960,128,1200,224,1320,272L1440,320L1440,320L1320,320C1200,320,960,320,720,320C480,320,240,320,120,320L0,320Z"
      />
      <motion.path
        animate={{ d: [
          "M0,224L120,192C240,160,480,96,720,112C960,128,1200,224,1320,272L1440,320L1440,320L1320,320C1200,320,960,320,720,320C480,320,240,320,120,320L0,320Z",
          "M0,224L120,210C240,190,480,120,720,130C960,140,1200,210,1320,250L1440,320L1440,320L1320,320C1200,320,960,320,720,320C480,320,240,320,120,320L0,320Z",
          "M0,224L120,192C240,160,480,96,720,112C960,128,1200,224,1320,272L1440,320L1440,320L1320,320C1200,320,960,320,720,320C480,320,240,320,120,320L0,320Z"
        ]}}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        className="text-arclogi-primary/10"
      />
    </svg>
  </div>
);

// Scroll Reveal Wrapper for high-performance entrance animations
export const ScrollReveal = ({
  children,
  delay = 0,
  x = 0,
  y = 20,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  x?: number;
  y?: number;
  className?: string;
}) => (
  <motion.div
    initial={{ opacity: 0, x, y }}
    whileInView={{ opacity: 1, x: 0, y: 0 }}
    viewport={{ once: true, margin: "-50px" }}
    transition={{
      duration: 0.6,
      delay,
      ease: [0.21, 0.47, 0.32, 0.98]
    }}
    className={`will-change-transform ${className}`}
  >
    {children}
  </motion.div>
);

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  as?: "button" | "div";
}

export const MagneticButton = ({ children, className, onClick, disabled, as = "button" }: MagneticButtonProps) => {
  const Component = as === "button" ? motion.button : motion.div;
  const ref = useRef<HTMLElement>(null);
  const motionX = useMotionValue(0);
  const motionY = useMotionValue(0);

  const springConfig = { damping: 30, stiffness: 350 };
  const mouseX = useSpring(motionX, springConfig);
  const mouseY = useSpring(motionY, springConfig);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const { clientX, clientY } = e;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    motionX.set((clientX - (left + width / 2)) * 0.2);
    motionY.set((clientY - (top + height / 2)) * 0.2);
  };

  return (
    <Component
      ref={ref as React.RefObject<HTMLButtonElement & HTMLDivElement>}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => { motionX.set(0); motionY.set(0); }}
      style={{ x: mouseX, y: mouseY }}
      onClick={onClick}
      disabled={disabled}
      className={`relative group cursor-pointer transform-gpu ${className}`}
    >
      <div className="relative z-10">{children}</div>
      <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
    </Component>
  );
};

export const PageTransition = ({ children }: { children: React.ReactNode }) => (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {children}
    </motion.div>
);

// Refined on/off switch — a soft pill track with a circular knob, a gentle
// active glow in brand blue, and a spring-driven knob. Replaces the old blocky
// rectangular Carbon toggle. `variant` tunes the OFF-track for dark vs light
// surfaces. Accessible: role=switch + aria-pressed + visible focus ring.
export const ToggleSwitch = ({
  on,
  onClick,
  variant = 'dark',
  showLabel = true,
  label,
}: {
  on: boolean;
  onClick: () => void;
  variant?: 'dark' | 'light';
  showLabel?: boolean;
  label?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    role="switch"
    aria-pressed={on}
    aria-label={label}
    className="group inline-flex items-center gap-2.5 flex-shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-arclogi-primary/50 focus-visible:ring-offset-1"
  >
    {showLabel && (
      <span
        className={clsx(
          'font-mono text-[10px] uppercase tracking-[0.18em] tabular-nums transition-colors',
          on
            ? 'text-arclogi-primary'
            : variant === 'dark'
              ? 'text-[#8d8d8d] group-hover:text-white'
              : 'text-[#8d8d8d] group-hover:text-[#525252]'
        )}
      >
        {on ? 'On' : 'Off'}
      </span>
    )}
    <span
      className={clsx(
        'relative h-6 w-11 rounded-full border transition-all duration-300 ease-out',
        on
          ? 'bg-arclogi-primary border-arclogi-primary shadow-[0_0_10px_rgba(15,98,254,0.45)]'
          : variant === 'dark'
            ? 'bg-[#393939] border-[#525252] group-hover:border-[#8d8d8d]'
            : 'bg-[#c6c6c6] border-[#a8a8a8] group-hover:border-[#525252]'
      )}
    >
      <motion.span
        initial={false}
        animate={{ x: on ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className="absolute left-[2px] top-[2px] h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
      />
    </span>
  </button>
);
