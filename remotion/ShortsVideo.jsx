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

const THEME_PALETTES = {
  papercut: {
    skyTop: '#fde68a',
    skyMid: '#fed7aa',
    skyBot: '#f59e0b',
    paperCard: '#fffdf7',
    cardBorder: '#d97706',
    accent: '#ea580c',
    accent2: '#f59e0b',
    text: '#1c1917',
    subtext: '#57534e',
    headingBg: 'rgba(28, 25, 23, 0.86)',
    headingColor: '#fffbeb',
    isPaper: true,
  },
  bhakti: {
    skyTop: '#431407',
    skyMid: '#9a3412',
    skyBot: '#ea580c',
    paperCard: 'rgba(38, 14, 4, 0.92)',
    cardBorder: '#fbbf24',
    accent: '#f59e0b',
    accent2: '#fde047',
    text: '#fffbeb',
    subtext: '#fde68a',
    headingBg: 'rgba(67, 20, 7, 0.84)',
    headingColor: '#fef08a',
    isPaper: true,
  },
  horror: {
    skyTop: '#050508',
    skyMid: '#1f0710',
    skyBot: '#3b0a18',
    paperCard: 'rgba(14, 5, 9, 0.94)',
    cardBorder: '#e11d48',
    accent: '#e11d48',
    accent2: '#fb7185',
    text: '#fff1f2',
    subtext: '#fda4af',
    headingBg: 'rgba(14, 5, 9, 0.88)',
    headingColor: '#ffe4e6',
    isPaper: false,
  },
  anime: {
    skyTop: '#0f172a',
    skyMid: '#1e1b4b',
    skyBot: '#4c1d95',
    paperCard: 'rgba(15, 23, 42, 0.94)',
    cardBorder: '#38bdf8',
    accent: '#0ea5e9',
    accent2: '#f43f5e',
    text: '#ffffff',
    subtext: '#bae6fd',
    headingBg: 'rgba(15, 23, 42, 0.88)',
    headingColor: '#ffffff',
    isPaper: false,
  },
  kurzgesagt: {
    skyTop: '#0b1026',
    skyMid: '#172554',
    skyBot: '#1d4ed8',
    paperCard: 'rgba(15, 23, 62, 0.92)',
    cardBorder: '#38bdf8',
    accent: '#06b6d4',
    accent2: '#fb923c',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    headingBg: 'rgba(11, 16, 38, 0.86)',
    headingColor: '#f8fafc',
    isPaper: false,
  },
  whiteboard: {
    skyTop: '#f8fafc',
    skyMid: '#f1f5f9',
    skyBot: '#e2e8f0',
    paperCard: '#ffffff',
    cardBorder: '#0f172a',
    accent: '#2563eb',
    accent2: '#f59e0b',
    text: '#0f172a',
    subtext: '#475569',
    headingBg: '#0f172a',
    headingColor: '#ffffff',
    isPaper: false,
  },
  kinetic: {
    skyTop: '#09090b',
    skyMid: '#18181b',
    skyBot: '#27272a',
    paperCard: 'rgba(24, 24, 27, 0.94)',
    cardBorder: '#84cc16',
    accent: '#84cc16',
    accent2: '#22d3ee',
    text: '#fafafa',
    subtext: '#a1a1aa',
    headingBg: 'rgba(9, 9, 11, 0.9)',
    headingColor: '#ecfccb',
    isPaper: false,
  },
  retro: {
    skyTop: '#0c0424',
    skyMid: '#3b0764',
    skyBot: '#831843',
    paperCard: 'rgba(16, 7, 38, 0.92)',
    cardBorder: '#ec4899',
    accent: '#ec4899',
    accent2: '#22d3ee',
    text: '#fdf4ff',
    subtext: '#f5d0fe',
    headingBg: 'rgba(12, 4, 36, 0.88)',
    headingColor: '#f0abfc',
    isPaper: false,
  },
  chalkboard: {
    skyTop: '#132a1e',
    skyMid: '#1b3a2b',
    skyBot: '#11261c',
    paperCard: 'rgba(15, 34, 24, 0.92)',
    cardBorder: '#fde68a',
    accent: '#f59e0b',
    accent2: '#86efac',
    text: '#f8fafc',
    subtext: '#d1fae5',
    headingBg: 'rgba(15, 34, 24, 0.88)',
    headingColor: '#fef9c3',
    isPaper: false,
  },
  obsidian: {
    skyTop: '#07090f',
    skyMid: '#111827',
    skyBot: '#1e1b4b',
    paperCard: 'rgba(17, 24, 39, 0.92)',
    cardBorder: '#6366f1',
    accent: '#6366f1',
    accent2: '#22d3ee',
    text: '#f8fafc',
    subtext: '#cbd5e1',
    headingBg: 'rgba(7, 9, 15, 0.85)',
    headingColor: '#ffffff',
    isPaper: false,
  },
};

/* ---------- DYNAMIC PROMPT-DRIVEN 2D PAPER-CUTOUT ENVIRONMENTS ---------- */
const SceneEnvironment = ({ setting = 'village', theme, frame, palette }) => {
  const drift = Math.sin(frame / 36) * 28;
  const cloudX = (frame * 0.9) % 1280;
  const rot = (frame * 0.8) % 360;
  const flicker = 0.9 + Math.sin(frame / 3.2) * 0.14;
  const lightning = setting === 'night_station' || theme === 'horror' ? (frame % 110 === 0 || frame % 110 === 2 ? 0.35 : 0) : 0;

  return (
    <AbsoluteFill>
      {/* Sky Gradient */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${palette.skyTop} 0%, ${palette.skyMid} 58%, ${palette.skyBot} 100%)`,
        }}
      />

      {/* Whiteboard Grid Overlay */}
      {theme === 'whiteboard' ? (
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(rgba(148,163,184,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.25) 1px, transparent 1px)',
            backgroundSize: '46px 46px',
          }}
        />
      ) : null}

      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter id="paperDrop" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#000000" floodOpacity="0.38" />
          </filter>
          <filter id="stickerCut" x="-15%" y="-15%" width="130%" height="130%">
            <feMorphology in="SourceAlpha" result="DILATED" operator="dilate" radius="10" />
            <feFlood floodColor="#ffffff" floodOpacity="0.96" result="WHITE" />
            <feComposite in="WHITE" in2="DILATED" operator="in" result="OUTLINE" />
            <feDropShadow dx="0" dy="16" stdDeviation="14" floodColor="#000000" floodOpacity="0.42" in="OUTLINE" result="SHADOW" />
            <feMerge>
              <feMergeNode in="SHADOW" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Anime Speedlines */}
        {theme === 'anime' ? (
          <g transform={`translate(540 820) rotate(${(frame * 2.2) % 360})`} opacity="0.2">
            {Array.from({ length: 24 }).map((_, i) => (
              <polygon key={i} points="0,-240 -14,-1150 14,-1150" fill={i % 2 === 0 ? '#38bdf8' : '#f43f5e'} transform={`rotate(${i * 15})`} />
            ))}
          </g>
        ) : null}

        {/* SETTING 1: TEMPLE / BHAKTI */}
        {setting === 'temple' ? (
          <g>
            {/* Rotating Sacred Mandala */}
            <g transform={`translate(540 620) rotate(${rot})`} opacity="0.26">
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                <ellipse key={deg} cx="0" cy="-260" rx="44" ry="125" fill="#fde047" transform={`rotate(${deg})`} />
              ))}
              <circle cx="0" cy="0" r="220" fill="none" stroke="#fef08a" strokeWidth="8" strokeDasharray="18 12" />
            </g>
            {/* Paper Cutout Temple Shikhar */}
            <g filter="url(#paperDrop)">
              <path d="M120 1560 L120 1160 L270 920 L420 1160 L420 1560 Z" fill="#c2410c" stroke="#fff7ed" strokeWidth="8" />
              <path d="M660 1560 L660 1160 L810 920 L960 1160 L960 1560 Z" fill="#c2410c" stroke="#fff7ed" strokeWidth="8" />
              <path d="M310 1600 L310 1080 L540 740 L770 1080 L770 1600 Z" fill="#ea580c" stroke="#fffbeb" strokeWidth="10" />
              <circle cx="540" cy="725" r="22" fill="#fde047" />
              <path d="M445 1600 L445 1320 Q540 1210 635 1320 L635 1600 Z" fill="#431407" />
            </g>
            {/* Flickering Oil Diyas */}
            {[200, 880].map((dx, i) => (
              <g key={i} transform={`translate(${dx} 1450)`} filter="url(#paperDrop)">
                <ellipse cx="0" cy="-42" rx={16 * flicker} ry={40 * flicker} fill="#fde047" />
                <ellipse cx="0" cy="-32" rx={8 * flicker} ry={20 * flicker} fill="#ffffff" />
                <path d="M-46 0 Q 0 42 46 0 Z" fill="#b45309" stroke="#fef3c7" strokeWidth="5" />
              </g>
            ))}
            {/* Rising Golden Sparks */}
            {[150, 340, 540, 740, 930].map((x, idx) => {
              const y = 1750 - ((frame * (2.6 + idx * 0.4) + idx * 280) % 1500);
              return <circle key={idx} cx={x + Math.sin(frame / 16 + idx) * 26} cy={y} r={7 + (idx % 3) * 3} fill="#fde047" opacity="0.72" />;
            })}
          </g>
        ) : null}

        {/* SETTING 2: NIGHT STATION / HORROR */}
        {setting === 'night_station' || setting === 'forest' ? (
          <g>
            <circle cx="820" cy="340" r="130" fill={theme === 'horror' ? '#e11d48' : '#fef08a'} opacity="0.75" filter="url(#paperDrop)" />
            {/* Layered Dark Cutout Trees / Forest */}
            <g filter="url(#paperDrop)">
              <path d="M-40 1580 L80 1160 L190 1580 L280 1220 L390 1580 L1120 1580 L1120 1920 L-40 1920 Z" fill="#0f172a" stroke="#334155" strokeWidth="6" />
              <path d="M720 1580 L850 1120 L990 1580 L1120 1580 L1120 1920 L720 1920 Z" fill="#1e293b" stroke="#475569" strokeWidth="6" />
            </g>
            {/* Glowing Street Lamp & Moving Paper Train for Station */}
            {setting === 'night_station' ? (
              <g>
                <rect x="165" y="1020" width="16" height="520" fill="#334155" />
                <circle cx="173" cy="1020" r="32" fill="#fde047" opacity={0.7 + Math.sin(frame / 4) * 0.25} />
                <g transform={`translate(${((frame * 9) % 1600) - 420} 1410)`} filter="url(#paperDrop)">
                  <rect x="0" y="0" width="380" height="125" rx="22" fill="#475569" stroke="#e2e8f0" strokeWidth="6" />
                  <rect x="35" y="26" width="70" height="44" rx="8" fill="#fef08a" />
                  <rect x="135" y="26" width="70" height="44" rx="8" fill="#fef08a" />
                  <rect x="235" y="26" width="70" height="44" rx="8" fill="#fef08a" />
                </g>
              </g>
            ) : null}
            {/* Drifting Paper Fog */}
            <ellipse cx={260 + drift * 2} cy="1540" rx="520" ry="90" fill="#cbd5e1" opacity="0.14" />
          </g>
        ) : null}

        {/* SETTING 3: CITY / OFFICE */}
        {setting === 'city' || setting === 'office' ? (
          <g filter="url(#paperDrop)">
            {[
              [40, 1080, 180, 560, '#1e3a8a'],
              [210, 960, 210, 680, '#1d4ed8'],
              [410, 1140, 190, 500, '#2563eb'],
              [620, 920, 220, 720, '#1e40af'],
              [840, 1060, 210, 580, '#312e81'],
            ].map(([x, y, w, h, c], idx) => (
              <g key={idx}>
                <rect x={x} y={y} width={w} height={h} rx="14" fill={c} stroke="#e0f2fe" strokeWidth="7" />
                {[0, 1, 2, 3].map((r) => (
                  <rect key={r} x={x + 32} y={y + 42 + r * 72} width={w - 64} height="34" rx="6" fill="#fef08a" opacity={0.55 + ((idx + r) % 2) * 0.35} />
                ))}
              </g>
            ))}
          </g>
        ) : null}

        {/* SETTING 4: SPACE */}
        {setting === 'space' ? (
          <g>
            {[
              [140, 280], [880, 240], [950, 660], [130, 820], [870, 1180], [210, 1320],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={6 + (i % 3) * 3} fill="#ffffff" opacity={0.5 + Math.sin(frame / 9 + i) * 0.4} />
            ))}
            <g transform="translate(540 720)">
              <circle cx="0" cy="0" r="340" fill="none" stroke="#38bdf8" strokeWidth="4" strokeDasharray="14 14" opacity="0.4" />
              <g transform={`rotate(${rot})`}>
                <circle cx="340" cy="0" r="40" fill="#fb923c" stroke="#ffffff" strokeWidth="6" />
                <circle cx="-340" cy="0" r="28" fill="#22d3ee" stroke="#ffffff" strokeWidth="5" />
              </g>
            </g>
          </g>
        ) : null}

        {/* SETTING 5: HOME / ROOM */}
        {setting === 'home' ? (
          <g filter="url(#paperDrop)">
            <rect x="80" y="380" width="320" height="340" rx="20" fill="#bae6fd" stroke="#fffbeb" strokeWidth="12" />
            <line x1="240" y1="380" x2="240" y2="720" stroke="#fffbeb" strokeWidth="10" />
            <line x1="80" y1="550" x2="400" y2="550" stroke="#fffbeb" strokeWidth="10" />
            <rect x="0" y="1480" width="1080" height="440" fill="#78350f" stroke="#fef3c7" strokeWidth="8" />
          </g>
        ) : null}

        {/* SETTING 6: VILLAGE / SKY / STAGE (Default Rich Layered Craft Paper Landscape) */}
        {!['temple', 'night_station', 'forest', 'city', 'office', 'space', 'home'].includes(setting) ? (
          <g>
            {/* Cutout Sun with Paper Rays */}
            <g transform={`translate(${840 + drift * 0.4} ${320 + Math.cos(frame / 40) * 18}) rotate(${rot * 0.5})`} filter="url(#paperDrop)">
              {Array.from({ length: 12 }).map((_, i) => (
                <polygon key={i} points="-14,-132 14,-132 0,-174" fill="#fbbf24" transform={`rotate(${i * 30})`} />
              ))}
              <circle cx="0" cy="0" r="112" fill="#f97316" stroke="#fffbeb" strokeWidth="10" />
            </g>
            {/* Drifting Die-Cut Paper Clouds */}
            <g transform={`translate(${cloudX - 200} 360)`} filter="url(#paperDrop)">
              <path d="M40 80 Q60 20 120 35 Q165 0 215 40 Q270 30 280 80 Z" fill="#ffffff" />
            </g>
            <g transform={`translate(${1100 - cloudX * 0.6} 520)`} filter="url(#paperDrop)">
              <path d="M30 70 Q50 20 105 32 Q145 0 190 36 Q235 28 245 70 Z" fill="#fff7ed" opacity="0.92" />
            </g>
            {/* 3 Layered Torn-Edge Craft Paper Hills */}
            <g filter="url(#paperDrop)">
              <path d={`M-60 1440 Q 260 ${1260 + drift * 0.5} 560 1400 T 1140 1360 L 1140 1920 L -60 1920 Z`} fill="#15803d" stroke="#dcfce7" strokeWidth="8" />
              <path d={`M-60 1560 Q 340 ${1410 - drift * 0.6} 690 1550 T 1140 1510 L 1140 1920 L -60 1920 Z`} fill="#166534" stroke="#bbf7d0" strokeWidth="8" />
              <path d="M-60 1690 Q 420 1580 820 1700 T 1140 1660 L 1140 1920 L -60 1920 Z" fill="#14532d" stroke="#86efac" strokeWidth="8" />
            </g>
          </g>
        ) : null}

        {/* Retro Synthwave Grid Overlay */}
        {theme === 'retro' ? (
          <g opacity="0.4">
            {Array.from({ length: 8 }).map((_, i) => {
              const y = 1360 + ((i * 75 + (frame * 5) % 75) % 580);
              return <line key={i} x1="0" y1={y} x2="1080" y2={y} stroke="#22d3ee" strokeWidth="3" />;
            })}
          </g>
        ) : null}
      </svg>

      {lightning > 0 ? <AbsoluteFill style={{ background: `rgba(255, 228, 230, ${lightning})` }} /> : null}
    </AbsoluteFill>
  );
};

/* ---------- FLOATING DIE-CUT PAPER PROP ---------- */
const SceneProp = ({ prop = 'none', frame }) => {
  if (!prop || prop === 'none') return null;
  const floatY = Math.sin(frame / 10) * 14;
  const tilt = Math.sin(frame / 14) * 8;

  return (
    <div
      style={{
        position: 'absolute',
        right: 68,
        top: 430 + floatY,
        transform: `rotate(${tilt}deg)`,
      }}
    >
      <svg width="175" height="175" viewBox="0 0 180 180">
        <g filter="url(#stickerCut)">
          {prop === 'diya' || prop === 'lantern' ? (
            <>
              <ellipse cx="90" cy="54" rx="20" ry="38" fill="#fde047" />
              <ellipse cx="90" cy="60" rx="10" ry="20" fill="#ffffff" />
              <path d="M36 96 Q90 156 144 96 Z" fill="#d97706" />
            </>
          ) : prop === 'heart' || prop === 'lotus' ? (
            <path d="M90 146 C30 105, 24 52, 60 44 C78 40, 90 58, 90 58 C90 58, 102 40, 120 44 C156 52, 150 105, 90 146 Z" fill="#f43f5e" />
          ) : prop === 'lightning' ? (
            <polygon points="104,22 44,98 86,98 72,158 138,76 96,76" fill="#facc15" />
          ) : prop === 'money' ? (
            <>
              <rect x="26" y="48" width="128" height="84" rx="14" fill="#16a34a" />
              <circle cx="90" cy="90" r="24" fill="#bbf7d0" />
            </>
          ) : prop === 'rocket' ? (
            <>
              <path d="M90 20 C124 55, 126 112, 114 136 L66 136 C54 112, 56 55, 90 20 Z" fill="#e2e8f0" />
              <circle cx="90" cy="78" r="18" fill="#38bdf8" />
              <polygon points="74,136 106,136 90,166" fill="#f97316" />
            </>
          ) : prop === 'books' ? (
            <>
              <rect x="32" y="44" width="116" height="32" rx="8" fill="#2563eb" />
              <rect x="38" y="80" width="108" height="32" rx="8" fill="#ea580c" />
              <rect x="30" y="116" width="120" height="32" rx="8" fill="#16a34a" />
            </>
          ) : (
            <>
              <circle cx="90" cy="90" r="52" fill="#f59e0b" />
              <polygon points="90,48 102,78 134,78 108,96 118,126 90,108 62,126 72,96 46,78 78,78" fill="#fffbeb" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};

/* ---------- FULL-BODY DIE-CUT 2D PAPER CUTOUT CHARACTER ---------- */
const PaperCutoutCharacter = ({ character = 'boy', expression = 'happy', theme, frame, fps, palette }) => {
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 115 } });
  const scaleIn = interpolate(enter, [0, 1], [0.84, 1]);
  const bob = Math.sin(frame / 8) * 10;
  const jawOpen = Math.abs(Math.sin(frame / 3.8)) * 22 + 5;
  const blink = frame % 88 > 83 ? 2 : 14;
  const armWave = Math.sin(frame / 6.5) * 16;

  if (theme === 'kinetic') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 240, transform: `scale(${scaleIn})` }}>
        {Array.from({ length: 13 }).map((_, i) => {
          const h = 48 + Math.abs(Math.sin(frame / 4.2 + i * 0.68)) * 175;
          return (
            <div
              key={i}
              style={{
                width: 24,
                height: h,
                borderRadius: 14,
                background: i % 2 === 0 ? palette.accent : palette.accent2,
              }}
            />
          );
        })}
      </div>
    );
  }

  const outfitMap = {
    devotee: { shirt: '#f97316', trim: '#fde047', hair: '#1c1917', skin: '#fed7aa', tilak: true },
    boy: { shirt: '#2563eb', trim: '#38bdf8', hair: '#1e1b4b', skin: '#fde68a', tilak: false },
    girl: { shirt: '#ec4899', trim: '#fbcfe8', hair: '#1c1917', skin: '#fed7aa', tilak: false },
    elder: { shirt: '#f8fafc', trim: '#d97706', hair: '#cbd5e1', skin: '#fde68a', tilak: true },
    ghost: { shirt: '#1e293b', trim: '#fb7185', hair: '#09090b', skin: '#e2e8f0', tilak: false },
    hero: { shirt: '#dc2626', trim: '#facc15', hair: '#0f172a', skin: '#fed7aa', tilak: false },
    astronaut: { shirt: '#f8fafc', trim: '#0ea5e9', hair: '#334155', skin: '#fde68a', tilak: false },
    narrator: { shirt: '#6366f1', trim: '#22d3ee', hair: '#1e1b4b', skin: '#fed7aa', tilak: false },
  };
  const look = outfitMap[character] || outfitMap.boy;
  const isPraying = expression === 'praying';
  const isScared = expression === 'scared';
  const isSad = expression === 'sad';
  const isAngry = expression === 'angry';
  const browTilt = isAngry ? 16 : isSad || isScared ? -14 : 0;

  return (
    <svg
      width="560"
      height="560"
      viewBox="0 0 560 560"
      style={{
        transform: `translateY(${bob}px) scale(${scaleIn})`,
      }}
    >
      <g filter="url(#stickerCut)">
        {/* Torso / Kurta / Hoodie */}
        <path
          d="M155 510 C155 340, 405 340, 405 510 Z"
          fill={look.shirt}
          stroke="#1c1917"
          strokeWidth="6"
        />
        {/* Scarf / Collar Accent */}
        <path d="M225 362 Q280 412 335 362 L322 396 Q280 436 238 396 Z" fill={look.trim} />

        {/* Left & Right Arms (Expression-Driven Pose) */}
        {isPraying ? (
          <g>
            <path d="M185 430 Q235 390 272 405" fill="none" stroke={look.shirt} strokeWidth="36" strokeLinecap="round" />
            <path d="M375 430 Q325 390 288 405" fill="none" stroke={look.shirt} strokeWidth="36" strokeLinecap="round" />
            <ellipse cx="280" cy="396" rx="22" ry="30" fill={look.skin} stroke="#1c1917" strokeWidth="4" />
          </g>
        ) : (
          <>
            <g transform={`rotate(${isScared ? -38 : -armWave * 0.7} 175 410)`}>
              <rect x="115" y="370" width="44" height="110" rx="22" fill={look.shirt} stroke="#1c1917" strokeWidth="5" />
              <circle cx="137" cy="368" r="22" fill={look.skin} stroke="#1c1917" strokeWidth="4" />
            </g>
            <g transform={`rotate(${isScared ? 38 : armWave} 385 410)`}>
              <rect x="401" y="340" width="44" height="120" rx="22" fill={look.shirt} stroke="#1c1917" strokeWidth="5" />
              <circle cx="423" cy="336" r="22" fill={look.skin} stroke="#1c1917" strokeWidth="4" />
            </g>
          </>
        )}

        {/* Neck */}
        <rect x="252" y="294" width="56" height="58" rx="18" fill={look.skin} />

        {/* Ears */}
        <circle cx="164" cy="216" r="26" fill={look.skin} stroke="#1c1917" strokeWidth="5" />
        <circle cx="396" cy="216" r="26" fill={look.skin} stroke="#1c1917" strokeWidth="5" />

        {/* Head */}
        <circle cx="280" cy="210" r="118" fill={look.skin} stroke="#1c1917" strokeWidth="6" />

        {/* Hair / Turban / Helmet */}
        {character === 'astronaut' ? (
          <circle cx="280" cy="210" r="132" fill="none" stroke="#e2e8f0" strokeWidth="14" />
        ) : (
          <path
            d="M162 195 C166 84, 394 84, 398 195 C354 146, 206 146, 162 195 Z"
            fill={look.hair}
            stroke="#1c1917"
            strokeWidth="5"
          />
        )}

        {/* Tilak for Devotee / Elder */}
        {look.tilak ? (
          <path d="M280 144 L290 176 L280 184 L270 176 Z" fill="#dc2626" />
        ) : null}

        {/* Eyebrows */}
        <line x1="208" y1={174 + browTilt * 0.4} x2="254" y2={174 - browTilt * 0.4} stroke="#1c1917" strokeWidth="9" strokeLinecap="round" />
        <line x1="306" y1={174 - browTilt * 0.4} x2="352" y2={174 + browTilt * 0.4} stroke="#1c1917" strokeWidth="9" strokeLinecap="round" />

        {/* Expressive Eyes */}
        <ellipse cx="232" cy="206" rx="16" ry={isScared ? 20 : blink} fill={character === 'ghost' ? '#fb7185' : '#0f172a'} />
        <ellipse cx="328" cy="206" rx="16" ry={isScared ? 20 : blink} fill={character === 'ghost' ? '#fb7185' : '#0f172a'} />
        <circle cx="238" cy="200" r="5" fill="#ffffff" />
        <circle cx="334" cy="200" r="5" fill="#ffffff" />

        {/* Blush Cheeks */}
        <ellipse cx="196" cy="238" rx="18" ry="10" fill="#fb7185" opacity="0.38" />
        <ellipse cx="364" cy="238" rx="18" ry="10" fill="#fb7185" opacity="0.38" />

        {/* Hinged-Jaw Animated Speaking Mouth */}
        <rect
          x="246"
          y="252"
          width="68"
          height={jawOpen}
          rx="14"
          fill="#9f1239"
          stroke="#1c1917"
          strokeWidth="5"
        />
        <rect x="256" y="254" width="48" height="7" rx="3" fill="#ffffff" />
      </g>
    </svg>
  );
};

/* ---------- SCENE SLIDE WITH DYNAMIC CAMERA MOTION ---------- */
const SceneSlide = ({ scene, index, total, palette, videoTitle, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = Math.max(60, Number(scene.durationInFrames) || 120);

  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  const cam = scene.camera || 'zoom_in';
  const camScale =
    cam === 'zoom_in'
      ? interpolate(frame, [0, dur], [1.0, 1.09], { extrapolateRight: 'clamp' })
      : cam === 'zoom_out'
      ? interpolate(frame, [0, dur], [1.09, 1.0], { extrapolateRight: 'clamp' })
      : 1.04;
  const camX =
    cam === 'pan_left'
      ? interpolate(frame, [0, dur], [24, -24], { extrapolateRight: 'clamp' })
      : cam === 'pan_right'
      ? interpolate(frame, [0, dur], [-24, 24], { extrapolateRight: 'clamp' })
      : cam === 'dramatic_shake'
      ? Math.sin(frame * 2.1) * 7
      : 0;

  const words = (scene.caption || '').split(/\s+/).filter(Boolean);
  const activeWordIndex = Math.min(
    words.length - 1,
    Math.floor((frame / Math.max(1, dur - 8)) * words.length)
  );

  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      {/* Camera-Moved Environment + Character + Prop */}
      <AbsoluteFill style={{ transform: `scale(${camScale}) translateX(${camX}px)` }}>
        <SceneEnvironment setting={scene.setting || 'village'} theme={theme} frame={frame} palette={palette} />
        <SceneProp prop={scene.prop || 'none'} frame={frame} />
      </AbsoluteFill>

      {/* Foreground Stage Overlay */}
      <AbsoluteFill
        style={{
          padding: '84px 56px 110px 56px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: '"Noto Sans", "Inter", system-ui, sans-serif',
        }}
      >
        {/* Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              padding: '12px 26px',
              borderRadius: 999,
              background: palette.headingBg,
              border: `3px solid ${palette.cardBorder}`,
              color: '#ffffff',
              fontSize: 27,
              fontWeight: 800,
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
              boxShadow: '0 8px 18px rgba(0,0,0,0.35)',
            }}
          >
            {index + 1} / {total}
          </div>
        </div>

        {/* Center Character & Punchy Heading */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <PaperCutoutCharacter
            character={scene.character || 'boy'}
            expression={scene.expression || 'happy'}
            theme={theme}
            frame={frame}
            fps={fps}
            palette={palette}
          />
          <div
            style={{
              padding: '16px 34px',
              borderRadius: 24,
              background: palette.headingBg,
              border: `3px solid ${palette.cardBorder}`,
              textAlign: 'center',
              fontSize: theme === 'kinetic' ? 66 : 52,
              lineHeight: 1.15,
              fontWeight: 900,
              color: palette.headingColor,
              boxShadow: '0 14px 32px rgba(0,0,0,0.45)',
              maxWidth: 940,
            }}
          >
            {scene.heading}
          </div>
        </div>

        {/* Word-Highlighted Caption Card */}
        <div
          style={{
            background: palette.paperCard,
            border: `4px solid ${palette.cardBorder}`,
            borderRadius: 34,
            padding: '34px 40px',
            boxShadow: '0 22px 48px rgba(0,0,0,0.48)',
          }}
        >
          <div
            style={{
              fontSize: 43,
              lineHeight: 1.36,
              fontWeight: 800,
              textAlign: 'center',
              color: palette.text,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '9px 13px',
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
    </AbsoluteFill>
  );
};

export const ShortsVideo = ({ title, theme = 'papercut', scenes = [], musicUrl = null }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const palette = THEME_PALETTES[theme] || THEME_PALETTES.papercut;
  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  let cursor = 0;
  const sequenced = scenes.map((scene) => {
    const dur = Math.max(60, Number(scene.durationInFrames) || 120);
    const start = cursor;
    cursor += dur;
    return { ...scene, start, dur };
  });

  return (
    <AbsoluteFill style={{ background: palette.skyTop, overflow: 'hidden' }}>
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
          bottom: 32,
          left: 56,
          right: 56,
          height: 12,
          borderRadius: 999,
          background: 'rgba(0,0,0,0.32)',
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
