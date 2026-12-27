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

const THEMES = {
  obsidian: {
    bgTop: '#07090f',
    bgBottom: '#13192c',
    cardBg: 'rgba(17, 24, 39, 0.78)',
    border: 'rgba(99, 102, 241, 0.42)',
    accent: '#6366f1',
    accent2: '#22d3ee',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    paperShadow: '0 24px 60px rgba(0,0,0,0.55)',
  },
  papercut: {
    bgTop: '#241914',
    bgBottom: '#3e2a20',
    cardBg: 'rgba(255, 247, 237, 0.94)',
    border: 'rgba(234, 88, 12, 0.45)',
    accent: '#ea580c',
    accent2: '#f59e0b',
    text: '#1c1917',
    subtext: '#44403c',
    paperShadow: '0 22px 45px rgba(0,0,0,0.45)',
  },
  horror: {
    bgTop: '#050507',
    bgBottom: '#1f090d',
    cardBg: 'rgba(18, 8, 12, 0.86)',
    border: 'rgba(225, 29, 72, 0.5)',
    accent: '#e11d48',
    accent2: '#fb7185',
    text: '#fff1f2',
    subtext: '#fda4af',
    paperShadow: '0 28px 65px rgba(0,0,0,0.75)',
  },
  bhakti: {
    bgTop: '#2c1204',
    bgBottom: '#572207',
    cardBg: 'rgba(41, 18, 6, 0.82)',
    border: 'rgba(251, 191, 36, 0.55)',
    accent: '#f59e0b',
    accent2: '#fde047',
    text: '#fffbeb',
    subtext: '#fde68a',
    paperShadow: '0 24px 55px rgba(0,0,0,0.55)',
  },
  minimal: {
    bgTop: '#0f172a',
    bgBottom: '#1e293b',
    cardBg: 'rgba(30, 41, 59, 0.85)',
    border: 'rgba(148, 163, 184, 0.35)',
    accent: '#38bdf8',
    accent2: '#818cf8',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    paperShadow: '0 20px 50px rgba(0,0,0,0.45)',
  },
};

const AnimatedCharacter = ({ frame, fps, palette, mood }) => {
  const bob = Math.sin(frame / 10) * 10;
  const mouthOpen = Math.abs(Math.sin(frame / 4)) * 18 + 4;
  const blink = frame % 95 > 90 ? 2 : 14;
  const armWave = Math.sin(frame / 8) * 14;
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

  return (
    <svg
      width="340"
      height="340"
      viewBox="0 0 340 340"
      style={{
        transform: `translateY(${bob}px) scale(${interpolate(enter, [0, 1], [0.82, 1])})`,
        filter: 'drop-shadow(0 18px 24px rgba(0,0,0,0.4))',
      }}
    >
      {/* Layered 2D Cutout Halo */}
      <circle cx="170" cy="170" r="142" fill={palette.accent} opacity="0.16" />
      <circle cx="170" cy="170" r="118" fill={palette.accent2} opacity="0.14" />

      {/* Torso */}
      <path
        d="M95 295 C95 230, 245 230, 245 295 Z"
        fill={palette.accent}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="4"
      />

      {/* Animated Waving Arm */}
      <g transform={`rotate(${armWave} 235 255)`}>
        <rect x="225" y="195" width="26" height="72" rx="13" fill={palette.accent2} />
        <circle cx="238" cy="192" r="15" fill="#fde68a" />
      </g>

      {/* Head */}
      <circle cx="170" cy="148" r="76" fill="#fef3c7" stroke={palette.accent} strokeWidth="6" />

      {/* Hair Cap */}
      <path
        d="M96 136 C100 72, 240 72, 244 136 C215 108, 125 108, 96 136 Z"
        fill="#1e1b4b"
      />

      {/* Eyes */}
      <ellipse cx="142" cy="146" rx="10" ry={blink} fill="#0f172a" />
      <ellipse cx="198" cy="146" rx="10" ry={blink} fill="#0f172a" />
      <circle cx="145" cy="142" r="3" fill="#ffffff" />
      <circle cx="201" cy="142" r="3" fill="#ffffff" />

      {/* Hinged-Jaw Speaking Mouth */}
      <rect
        x="150"
        y="174"
        width="40"
        height={mouthOpen}
        rx="10"
        fill={mood === 'intense' ? '#be123c' : '#9f1239'}
      />
      <rect x="157" y="174" width="26" height="5" rx="2" fill="#ffffff" />
    </svg>
  );
};

const SceneSlide = ({ scene, index, total, palette, videoTitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const slideUp = spring({ frame, fps, config: { damping: 16, stiffness: 110 } });
  const yOffset = interpolate(slideUp, [0, 1], [65, 0]);

  const words = (scene.caption || '').split(/\s+/).filter(Boolean);
  const dur = Math.max(60, Number(scene.durationInFrames) || 120);
  const activeWordIndex = Math.min(
    words.length - 1,
    Math.floor((frame / Math.max(1, dur - 12)) * words.length)
  );

  return (
    <AbsoluteFill
      style={{
        opacity: fadeIn,
        padding: '90px 64px 120px 64px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: '"Noto Sans", "Inter", system-ui, sans-serif',
      }}
    >
      {/* Top Pill Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div
          style={{
            padding: '12px 26px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.1)',
            border: `2px solid ${palette.border}`,
            color: '#ffffff',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 1,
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
            fontSize: 26,
            fontWeight: 800,
          }}
        >
          {index + 1} / {total}
        </div>
      </div>

      {/* Center 2D Animated Stage */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 36,
          transform: `translateY(${yOffset}px)`,
        }}
      >
        <AnimatedCharacter frame={frame} fps={fps} palette={palette} mood={scene.mood} />

        {/* Scene Heading */}
        <div
          style={{
            textAlign: 'center',
            fontSize: 58,
            lineHeight: 1.18,
            fontWeight: 900,
            color: '#ffffff',
            textShadow: '0 8px 28px rgba(0,0,0,0.55)',
            maxWidth: 920,
          }}
        >
          {scene.heading}
        </div>
      </div>

      {/* Kinetic Caption Card */}
      <div
        style={{
          background: palette.cardBg,
          border: `3px solid ${palette.border}`,
          borderRadius: 36,
          padding: '40px 44px',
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
                  transition: 'all 0.1s ease',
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

export const ShortsVideo = ({ title, theme = 'obsidian', scenes = [], audioUrl = null }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const palette = THEMES[theme] || THEMES.obsidian;

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);
  const driftX = Math.sin(frame / 45) * 40;
  const driftY = Math.cos(frame / 55) * 35;

  let cursor = 0;
  const sequenced = scenes.map((scene) => {
    const dur = Math.max(60, Number(scene.durationInFrames) || 120);
    const start = cursor;
    cursor += dur;
    return { ...scene, start, dur };
  });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(165deg, ${palette.bgTop} 0%, ${palette.bgBottom} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Animated Layered Paper / Ambient Circles */}
      <div
        style={{
          position: 'absolute',
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: palette.accent,
          opacity: 0.15,
          top: -160 + driftY,
          left: -180 + driftX,
          filter: 'blur(60px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 680,
          height: 680,
          borderRadius: '50%',
          background: palette.accent2,
          opacity: 0.12,
          bottom: -140 - driftY,
          right: -180 - driftX,
          filter: 'blur(70px)',
        }}
      />

      {audioUrl ? <Audio src={audioUrl} /> : null}

      {sequenced.map((scene, idx) => (
        <Sequence key={idx} from={scene.start} durationInFrames={scene.dur}>
          <SceneSlide
            scene={scene}
            index={idx}
            total={sequenced.length}
            palette={palette}
            videoTitle={title}
          />
        </Sequence>
      ))}

      {/* Bottom Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 36,
          left: 64,
          right: 64,
          height: 12,
          borderRadius: 999,
          background: 'rgba(255,255,255,0.16)',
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
