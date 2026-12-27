import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

const STYLE_CONFIG = {
  papercut: {
    label: 'Paper Cutout',
    bg: 'linear-gradient(175deg, #2b1d16 0%, #4e3325 55%, #231611 100%)',
    cardBg: 'rgba(255, 248, 238, 0.96)',
    border: '#ea580c',
    accent: '#ea580c',
    accent2: '#f59e0b',
    text: '#1c1917',
    subtext: '#57534e',
    headingColor: '#fff7ed',
    paperShadow: '0 24px 50px rgba(0,0,0,0.55)',
  },
  bhakti: {
    label: 'Bhakti Temple',
    bg: 'linear-gradient(175deg, #260d03 0%, #5c2006 52%, #1d0902 100%)',
    cardBg: 'rgba(38, 15, 5, 0.86)',
    border: 'rgba(251, 191, 36, 0.65)',
    accent: '#f59e0b',
    accent2: '#fde047',
    text: '#fffbeb',
    subtext: '#fde68a',
    headingColor: '#fef08a',
    paperShadow: '0 24px 55px rgba(0,0,0,0.65)',
  },
  horror: {
    label: 'Midnight Horror',
    bg: 'linear-gradient(180deg, #050507 0%, #1b060b 55%, #040406 100%)',
    cardBg: 'rgba(15, 5, 9, 0.9)',
    border: 'rgba(225, 29, 72, 0.62)',
    accent: '#e11d48',
    accent2: '#fb7185',
    text: '#fff1f2',
    subtext: '#fda4af',
    headingColor: '#ffe4e6',
    paperShadow: '0 28px 65px rgba(0,0,0,0.85)',
  },
  anime: {
    label: 'Anime Action',
    bg: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 50%, #311042 100%)',
    cardBg: 'rgba(15, 23, 42, 0.92)',
    border: '#38bdf8',
    accent: '#0ea5e9',
    accent2: '#f43f5e',
    text: '#ffffff',
    subtext: '#bae6fd',
    headingColor: '#ffffff',
    paperShadow: '10px 10px 0px #f43f5e',
  },
  kurzgesagt: {
    label: 'Vector Infographic',
    bg: 'linear-gradient(170deg, #0b1026 0%, #162252 55%, #091330 100%)',
    cardBg: 'rgba(17, 29, 74, 0.9)',
    border: 'rgba(56, 189, 248, 0.55)',
    accent: '#06b6d4',
    accent2: '#fb923c',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    headingColor: '#f8fafc',
    paperShadow: '0 22px 48px rgba(0,0,0,0.5)',
  },
  whiteboard: {
    label: 'Whiteboard Doodle',
    bg: 'linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%)',
    cardBg: '#ffffff',
    border: '#1e293b',
    accent: '#2563eb',
    accent2: '#f59e0b',
    text: '#0f172a',
    subtext: '#475569',
    headingColor: '#0f172a',
    paperShadow: '8px 8px 0px #0f172a',
  },
  kinetic: {
    label: 'Kinetic Typography',
    bg: 'linear-gradient(160deg, #09090b 0%, #18181b 60%, #09090b 100%)',
    cardBg: 'rgba(24, 24, 27, 0.92)',
    border: 'rgba(163, 230, 53, 0.55)',
    accent: '#84cc16',
    accent2: '#22d3ee',
    text: '#fafafa',
    subtext: '#a1a1aa',
    headingColor: '#ecfccb',
    paperShadow: '0 24px 55px rgba(0,0,0,0.7)',
  },
  retro: {
    label: 'Retro Synthwave',
    bg: 'linear-gradient(180deg, #0c0424 0%, #2a0a4a 52%, #090318 100%)',
    cardBg: 'rgba(16, 7, 38, 0.88)',
    border: '#ec4899',
    accent: '#ec4899',
    accent2: '#22d3ee',
    text: '#fdf4ff',
    subtext: '#f5d0fe',
    headingColor: '#f0abfc',
    paperShadow: '0 0 36px rgba(236, 72, 153, 0.45)',
  },
  chalkboard: {
    label: 'Chalkboard Explainer',
    bg: 'linear-gradient(180deg, #132a1e 0%, #1b3a2b 55%, #0f2218 100%)',
    cardBg: 'rgba(15, 34, 24, 0.88)',
    border: 'rgba(255, 255, 255, 0.45)',
    accent: '#fbbf24',
    accent2: '#86efac',
    text: '#f8fafc',
    subtext: '#d1fae5',
    headingColor: '#fef9c3',
    paperShadow: '0 18px 40px rgba(0,0,0,0.5)',
  },
  obsidian: {
    label: 'Obsidian Neon',
    bg: 'linear-gradient(165deg, #07090f 0%, #13192c 100%)',
    cardBg: 'rgba(17, 24, 39, 0.82)',
    border: 'rgba(99, 102, 241, 0.48)',
    accent: '#6366f1',
    accent2: '#22d3ee',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    headingColor: '#ffffff',
    paperShadow: '0 24px 60px rgba(0,0,0,0.55)',
  },
};

/* ---------- STYLE-SPECIFIC ANIMATED BACKGROUNDS ---------- */
const StyleBackdrop = ({ theme, frame, palette }) => {
  const driftX = Math.sin(frame / 42) * 36;
  const driftY = Math.cos(frame / 50) * 28;

  if (theme === 'papercut') {
    const hillShift = Math.sin(frame / 35) * 24;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Layered Craft Paper Sun & Clouds */}
          <circle cx={840 + driftX * 0.4} cy={270 + driftY * 0.3} r="130" fill="#fb923c" opacity="0.88" />
          <g transform={`translate(${hillShift} 0)`}>
            <ellipse cx="240" cy="310" rx="140" ry="52" fill="#fff7ed" opacity="0.22" />
            <ellipse cx="780" cy="460" rx="160" ry="54" fill="#fff7ed" opacity="0.16" />
          </g>
          {/* 3 Layered Paper Cutout Hills */}
          <path d={`M-80 1560 Q 280 ${1360 + hillShift * 0.4} 580 1510 T 1160 1480 L 1160 1920 L -80 1920 Z`} fill="#7c2d12" />
          <path d={`M-80 1660 Q 340 ${1500 - hillShift * 0.5} 680 1640 T 1160 1610 L 1160 1920 L -80 1920 Z`} fill="#9a3412" />
          <path d="M-80 1760 Q 420 1650 820 1770 T 1160 1740 L 1160 1920 L -80 1920 Z" fill="#431407" />
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'bhakti') {
    const rot = (frame * 0.6) % 360;
    const flameScale = 0.92 + Math.sin(frame / 3.5) * 0.14;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Rotating Sacred Mandala Halo */}
          <g transform={`translate(540 690) rotate(${rot})`} opacity="0.22">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-260"
                rx="46"
                ry="120"
                fill="#fbbf24"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="210" fill="none" stroke="#fde047" strokeWidth="8" strokeDasharray="18 14" />
          </g>
          {/* Floating Golden Diya Sparks */}
          {[140, 310, 520, 740, 910].map((x, idx) => {
            const y = 1850 - ((frame * (2.2 + idx * 0.4) + idx * 290) % 1600);
            return <circle key={idx} cx={x + Math.sin(frame / 18 + idx) * 28} cy={y} r={6 + (idx % 3) * 3} fill="#fde047" opacity="0.65" />;
          })}
          {/* Temple Silhouette Bottom */}
          <path d="M0 1920 L0 1680 L140 1680 L210 1500 L280 1680 L800 1680 L870 1500 L940 1680 L1080 1680 L1080 1920 Z" fill="#1c0802" opacity="0.85" />
          {/* Two Flickering Oil Diyas */}
          {[210, 870].map((dx, i) => (
            <g key={i} transform={`translate(${dx} 1480)`}>
              <ellipse cx="0" cy="-34" rx={14 * flameScale} ry={34 * flameScale} fill="#fde047" />
              <ellipse cx="0" cy="-26" rx={7 * flameScale} ry={18 * flameScale} fill="#ffffff" />
              <path d="M-38 0 Q 0 34 38 0 Z" fill="#d97706" />
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'horror') {
    const lightning = frame % 115 === 0 || frame % 115 === 2 ? 0.38 : 0;
    const fogX = (frame * 1.4) % 400;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Blood Moon */}
          <circle cx="790" cy="330" r="145" fill="#9f1239" opacity="0.52" />
          <circle cx="790" cy="330" r="115" fill="#e11d48" opacity="0.45" />
          {/* Drifting Fog */}
          <ellipse cx={250 + fogX * 0.6} cy="1560" rx="520" ry="110" fill="#fda4af" opacity="0.08" />
          <ellipse cx={820 - fogX * 0.5} cy="1710" rx="560" ry="130" fill="#e11d48" opacity="0.1" />
          {/* Dark Dead Trees */}
          <path d="M0 1920 L0 1580 L60 1440 L90 1580 L160 1390 L210 1600 L1080 1640 L1080 1920 Z" fill="#030305" />
        </svg>
        {lightning > 0 ? (
          <AbsoluteFill style={{ background: `rgba(255, 228, 230, ${lightning})` }} />
        ) : null}
      </AbsoluteFill>
    );
  }

  if (theme === 'anime') {
    const rot = (frame * 2.4) % 360;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Dynamic Manga Speedlines */}
          <g transform={`translate(540 760) rotate(${rot})`} opacity="0.22">
            {Array.from({ length: 24 }).map((_, i) => (
              <polygon
                key={i}
                points="0,-240 -14,-1100 14,-1100"
                fill={i % 2 === 0 ? '#38bdf8' : '#f43f5e'}
                transform={`rotate(${i * 15})`}
              />
            ))}
          </g>
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'kurzgesagt') {
    const orbit = (frame * 1.1) % 360;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Flat Vector Starfield & Orbiting Planets */}
          {[
            [140, 260], [890, 220], [950, 640], [120, 820], [880, 1180], [180, 1340],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={5 + (i % 3) * 2} fill="#e0f2fe" opacity={0.45 + Math.sin(frame / 10 + i) * 0.35} />
          ))}
          <g transform="translate(540 700)">
            <circle cx="0" cy="0" r="320" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="12 16" opacity="0.35" />
            <g transform={`rotate(${orbit})`}>
              <circle cx="320" cy="0" r="32" fill="#fb923c" />
              <circle cx="-320" cy="0" r="22" fill="#22d3ee" />
            </g>
          </g>
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'whiteboard') {
    return (
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.22) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
    );
  }

  if (theme === 'retro') {
    const gridOffset = (frame * 5) % 80;
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          {/* Synthwave Striped Sun */}
          <defs>
            <linearGradient id="retroSun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <circle cx="540" cy="680" r="250" fill="url(#retroSun)" opacity="0.48" />
          {[590, 640, 690, 740, 790, 840].map((y, idx) => (
            <rect key={idx} x="260" y={y} width="560" height={8 + idx * 3} fill="#180633" opacity="0.85" />
          ))}
          {/* Scrolling Perspective Floor */}
          {Array.from({ length: 10 }).map((_, i) => {
            const y = 1320 + ((i * 75 + gridOffset) % 620);
            return <line key={i} x1="0" y1={y} x2="1080" y2={y} stroke="#22d3ee" strokeWidth="3" opacity="0.38" />;
          })}
          {[-420, -240, -90, 90, 240, 420].map((dx, i) => (
            <line key={i} x1={540 + dx * 0.3} y1="1320" x2={540 + dx * 2.2} y2="1920" stroke="#ec4899" strokeWidth="3" opacity="0.32" />
          ))}
        </svg>
      </AbsoluteFill>
    );
  }

  if (theme === 'chalkboard') {
    return (
      <AbsoluteFill>
        <svg width="1080" height="1920" viewBox="0 0 1080 1920">
          <rect x="34" y="34" width="1012" height="1852" rx="30" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="6" strokeDasharray="24 14" />
          <circle cx={190 + driftX * 0.4} cy={320} r="44" fill="none" stroke="#fef08a" strokeWidth="4" opacity="0.3" />
          <polygon points="880,260 930,350 830,350" fill="none" stroke="#86efac" strokeWidth="4" opacity="0.3" />
        </svg>
      </AbsoluteFill>
    );
  }

  // Default / Obsidian / Kinetic glowing ambient orbs
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: palette.accent,
          opacity: 0.16,
          top: -160 + driftY,
          left: -180 + driftX,
          filter: 'blur(65px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 660,
          height: 660,
          borderRadius: '50%',
          background: palette.accent2,
          opacity: 0.13,
          bottom: -140 - driftY,
          right: -180 - driftX,
          filter: 'blur(70px)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------- STYLE-ADAPTIVE 2D ANIMATED CHARACTER / MOTION STAGE ---------- */
const MotionHero = ({ theme, frame, fps, palette, mood }) => {
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const scaleIn = interpolate(enter, [0, 1], [0.8, 1]);
  const bob = Math.sin(frame / 9) * 11;
  const mouthOpen = Math.abs(Math.sin(frame / 4)) * 18 + 4;
  const blink = frame % 90 > 85 ? 2 : 13;
  const armWave = Math.sin(frame / 7) * 16;

  // Kinetic Typography mode: animated audio waveform & geometric energy core
  if (theme === 'kinetic') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 220, transform: `scale(${scaleIn})` }}>
        {Array.from({ length: 13 }).map((_, i) => {
          const h = 44 + Math.abs(Math.sin(frame / 4.5 + i * 0.7)) * 160;
          return (
            <div
              key={i}
              style={{
                width: 24,
                height: h,
                borderRadius: 14,
                background: i % 2 === 0 ? palette.accent : palette.accent2,
                boxShadow: `0 0 24px ${palette.accent}55`,
              }}
            />
          );
        })}
      </div>
    );
  }

  // Whiteboard Doodle mode: hand-drawn SVG sketch character with stroke animation
  if (theme === 'whiteboard') {
    const drawPct = interpolate(frame, [0, 22], [320, 0], { extrapolateRight: 'clamp' });
    return (
      <svg width="340" height="340" viewBox="0 0 340 340" style={{ transform: `translateY(${bob * 0.6}px) scale(${scaleIn})` }}>
        <circle cx="170" cy="145" r="72" fill="#ffffff" stroke="#0f172a" strokeWidth="7" strokeDasharray="460" strokeDashoffset={drawPct} />
        <path d="M98 295 C102 228, 238 228, 242 295" fill="none" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
        <circle cx="145" cy="140" r="8" fill="#0f172a" />
        <circle cx="195" cy="140" r="8" fill="#0f172a" />
        <path d={`M145 174 Q 170 ${174 + mouthOpen * 1.4} 195 174`} fill="none" stroke="#2563eb" strokeWidth="7" strokeLinecap="round" />
        <g transform={`rotate(${armWave} 240 245)`}>
          <line x1="230" y1="255" x2="275" y2="195" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
          <circle cx="278" cy="190" r="12" fill="#f59e0b" stroke="#0f172a" strokeWidth="5" />
        </g>
      </svg>
    );
  }

  // Horror mode: eerie glowing silhouette with tremor
  const shakeX = theme === 'horror' ? Math.sin(frame * 1.9) * 4 : 0;
  const isHorror = theme === 'horror';
  const isBhakti = theme === 'bhakti';
  const skinColor = isHorror ? '#18181b' : '#fef3c7';
  const eyeColor = isHorror ? '#fb7185' : '#0f172a';

  return (
    <svg
      width="350"
      height="350"
      viewBox="0 0 350 350"
      style={{
        transform: `translate(${shakeX}px, ${bob}px) scale(${scaleIn})`,
        filter: 'drop-shadow(0 20px 26px rgba(0,0,0,0.48))',
      }}
    >
      <circle cx="175" cy="175" r="148" fill={palette.accent} opacity="0.18" />
      <circle cx="175" cy="175" r="122" fill={palette.accent2} opacity="0.14" />

      {/* Torso */}
      <path
        d="M95 304 C95 234, 255 234, 255 304 Z"
        fill={isHorror ? '#09090b' : palette.accent}
        stroke={palette.border}
        strokeWidth="5"
      />

      {/* Waving Arm */}
      <g transform={`rotate(${armWave} 245 260)`}>
        <rect x="234" y="198" width="28" height="74" rx="14" fill={isHorror ? '#27272a' : palette.accent2} />
        <circle cx="248" cy="194" r="15" fill={skinColor} />
      </g>

      {/* Head */}
      <circle cx="175" cy="150" r="78" fill={skinColor} stroke={palette.accent} strokeWidth="6" />

      {/* Tilak for Bhakti style */}
      {isBhakti ? (
        <path d="M175 104 L182 126 L175 132 L168 126 Z" fill="#dc2626" />
      ) : null}

      {/* Hair / Hood */}
      <path
        d="M99 138 C104 70, 246 70, 251 138 C220 110, 130 110, 99 138 Z"
        fill={isHorror ? '#09090b' : '#1e1b4b'}
      />

      {/* Eyes */}
      <ellipse cx="146" cy="148" rx="11" ry={blink} fill={eyeColor} />
      <ellipse cx="204" cy="148" rx="11" ry={blink} fill={eyeColor} />
      {!isHorror ? (
        <>
          <circle cx="150" cy="144" r="3.5" fill="#ffffff" />
          <circle cx="208" cy="144" r="3.5" fill="#ffffff" />
        </>
      ) : null}

      {/* Hinged-Jaw Speaking Mouth */}
      <rect
        x="154"
        y="176"
        width="42"
        height={mouthOpen}
        rx="10"
        fill={mood === 'intense' || isHorror ? '#be123c' : '#9f1239'}
      />
      <rect x="161" y="176" width="28" height="5" rx="2" fill="#ffffff" />
    </svg>
  );
};

/* ---------- SCENE SLIDE ---------- */
const SceneSlide = ({ scene, index, total, palette, videoTitle, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  const slideUp = spring({ frame, fps, config: { damping: 15, stiffness: 115 } });
  const yOffset = interpolate(slideUp, [0, 1], [62, 0]);

  const words = (scene.caption || '').split(/\s+/).filter(Boolean);
  const dur = Math.max(60, Number(scene.durationInFrames) || 120);
  const activeWordIndex = Math.min(
    words.length - 1,
    Math.floor((frame / Math.max(1, dur - 10)) * words.length)
  );

  const isLight = theme === 'whiteboard';

  return (
    <AbsoluteFill
      style={{
        opacity: fadeIn,
        padding: '88px 62px 118px 62px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: '"Noto Sans", "Inter", system-ui, sans-serif',
      }}
    >
      {/* Top Pill Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div
          style={{
            padding: '12px 26px',
            borderRadius: 999,
            background: isLight ? '#0f172a' : 'rgba(255,255,255,0.12)',
            border: `2px solid ${palette.border}`,
            color: '#ffffff',
            fontSize: 27,
            fontWeight: 800,
            letterSpacing: 0.6,
          }}
        >
          {videoTitle || 'LUMIO 2D'}
        </div>
        <div
          style={{
            padding: '10px 22px',
            borderRadius: 999,
            background: palette.accent,
            color: '#ffffff',
            fontSize: 25,
            fontWeight: 800,
          }}
        >
          {index + 1} / {total}
        </div>
      </div>

      {/* Center Animated Stage */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 34,
          transform: `translateY(${yOffset}px)`,
        }}
      >
        <MotionHero theme={theme} frame={frame} fps={fps} palette={palette} mood={scene.mood} />

        <div
          style={{
            textAlign: 'center',
            fontSize: theme === 'kinetic' ? 72 : 58,
            lineHeight: 1.16,
            fontWeight: 900,
            color: palette.headingColor,
            textShadow: isLight ? 'none' : '0 8px 26px rgba(0,0,0,0.6)',
            maxWidth: 940,
          }}
        >
          {scene.heading}
        </div>
      </div>

      {/* Word-Highlighted Kinetic Caption Box */}
      <div
        style={{
          background: palette.cardBg,
          border: `3px solid ${palette.border}`,
          borderRadius: 34,
          padding: '38px 42px',
          boxShadow: palette.paperShadow,
        }}
      >
        <div
          style={{
            fontSize: 44,
            lineHeight: 1.38,
            fontWeight: 800,
            textAlign: 'center',
            color: palette.text,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '10px 14px',
          }}
        >
          {words.map((word, wIdx) => {
            const isActive = wIdx === activeWordIndex;
            const isPast = wIdx < activeWordIndex;
            return (
              <span
                key={wIdx}
                style={{
                  padding: '4px 12px',
                  borderRadius: 14,
                  background: isActive ? palette.accent : 'transparent',
                  color: isActive ? '#ffffff' : isPast ? palette.text : palette.subtext,
                  transform: isActive ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ShortsVideo = ({ title, theme = 'papercut', scenes = [], musicUrl = null }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const palette = STYLE_CONFIG[theme] || STYLE_CONFIG.obsidian;
  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  let cursor = 0;
  const sequenced = scenes.map((scene) => {
    const dur = Math.max(60, Number(scene.durationInFrames) || 120);
    const start = cursor;
    cursor += dur;
    return { ...scene, start, dur };
  });

  return (
    <AbsoluteFill style={{ background: palette.bg, overflow: 'hidden' }}>
      <StyleBackdrop theme={theme} frame={frame} palette={palette} />

      {musicUrl ? <Audio src={musicUrl} volume={0.12} loop /> : null}

      {sequenced.map((scene, idx) => (
        <Sequence key={idx} from={scene.start} durationInFrames={scene.dur}>
          {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
          <SceneSlide
            scene={scene}
            index={idx}
            total={sequenced.length}
            palette={palette}
            videoTitle={title}
            theme={theme}
          />
        </Sequence>
      ))}

      {/* Bottom Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 34,
          left: 62,
          right: 62,
          height: 12,
          borderRadius: 999,
          background: theme === 'whiteboard' ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.18)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
