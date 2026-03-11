
import { motion, useMotionValue, useSpring } from 'framer-motion';
import React, { useRef } from 'react';

// Optimized Noise for Light Theme - very subtle grain
export const NoiseTexture = () => (
  <div className="fixed inset-0 z-[100] pointer-events-none opacity-[0.01] mix-blend-multiply select-none pointer-events-none" 
       style={{ backgroundImage: `url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAABlBMVEUAAAD///+l2Z/dAAAAAXRSTlMAQObYZgAAADRJREFUeNo1y8ENADAIAzHu/f+ZRyS6fBAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnAnP3wBC8S336YAAAAASUVORK5CYII=")` }}>
  </div>
);

// Soft Neural Grid for Light Theme
export const NeuralGrid = ({ isProcessing = false }: { isProcessing?: boolean }) => {
  return (
    <div className="fixed inset-0 -z-20 overflow-hidden pointer-events-none transform-gpu">
      <div 
        className={`absolute inset-0 transition-opacity duration-1000 ${isProcessing ? 'opacity-[0.6]' : 'opacity-[0.4]'}`}
        style={{ 
            backgroundImage: `radial-gradient(circle at 2px 2px, rgba(0, 229, 255, 0.1) 1.5px, transparent 0)`,
            backgroundSize: '48px 48px'
         }} 
      />
    </div>
  );
};

// Gentle light-themed Orbs
export const FloatingOrbs = () => (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden transform-gpu">
        <motion.div 
            animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
            className="absolute top-[5%] left-[5%] w-[600px] h-[600px] bg-arclogi-primary/[0.03] rounded-full blur-[120px] transform-gpu"
        />
        <motion.div 
            animate={{ x: [0, -20, 0], y: [0, 30, 0], scale: [1, 1.15, 1] }}
            transition={{ duration: 35, repeat: Infinity, ease: "linear", delay: 2 }}
            className="absolute bottom-[5%] right-[5%] w-[700px] h-[700px] bg-arclogi-secondary/[0.03] rounded-full blur-[140px] transform-gpu"
        />
    </div>
);

// Faint Neural Node Field: Small glowing dots with thin connecting lines
export const NeuralNodeField = () => {
  const [nodes] = React.useState(() => Array.from({ length: 15 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 2 + 1,
    duration: 3 + Math.random() * 2
  })));

  return (
    <div className="fixed inset-0 -z-15 pointer-events-none opacity-[0.15]">
      <svg className="w-full h-full text-arclogi-primary/20">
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
              className="text-arclogi-secondary"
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
  const [particles] = React.useState(() => Array.from({ length: 20 }, (_, i) => ({ 
    id: i,
    initialX: Math.random() * 100,
    durationY: 15 + Math.random() * 10,
    speakX1: Math.random() * 100,
    speakX2: Math.random() * 100 + (Math.random() - 0.5) * 5
  })));

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute w-1.5 h-1.5 bg-arclogi-primary/10 rounded-full blur-[1px]"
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
  <div className="fixed inset-0 -z-20 flex items-center justify-center pointer-events-none opacity-[0.03]">
    {[...Array(3)].map((_, i) => (
      <motion.div
        key={i}
        className="absolute rounded-full border border-arclogi-primary"
        initial={{ width: 0, height: 0, opacity: 0.5 }}
        animate={{ width: "100vmax", height: "100vmax", opacity: 0 }}
        transition={{ duration: 8, repeat: Infinity, delay: i * 2.5, ease: "easeOut" }}
      />
    ))}
  </div>
);

// Nepali Identity Background: Subtle mountain silhouette
export const NepaliIdentity = () => (
  <div className="fixed bottom-0 left-0 w-full -z-25 pointer-events-none opacity-[0.02] select-none translate-y-4">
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
export const ScrollReveal = ({ children, delay = 0, x = 0, y = 20 }: { children: React.ReactNode, delay?: number, x?: number, y?: number }) => (
  <motion.div
    initial={{ opacity: 0, x, y }}
    whileInView={{ opacity: 1, x: 0, y: 0 }}
    viewport={{ once: true, margin: "-50px" }}
    transition={{ 
      duration: 0.6, 
      delay, 
      ease: [0.21, 0.47, 0.32, 0.98]
    }}
    className="will-change-transform"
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
      {...(as === "button" ? { disabled } : {})} // ✅ only pass disabled for button
      className={`relative group cursor-pointer transform-gpu ${className}`}
    >
      <div className="relative z-10">{children}</div>
      <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-full pointer-events-none" />
    </Component>
  );
};

export const PageTransition = ({ children }: { children: React.ReactNode }) => (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {children}
    </motion.div>
);
