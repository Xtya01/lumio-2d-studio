require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { v4: uuidv4 } = require('uuid');
const { bundle } = require('@remotion/bundler');
const { renderMedia, renderStill, selectComposition } = require('@remotion/renderer');

const execFileAsync = promisify(execFile);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = Number(process.env.PORT || 7890);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.join(__dirname, 'data');
const RENDERS_DIR = path.join(DATA_DIR, 'renders');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const MUSIC_DIR = path.join(DATA_DIR, 'music');
const CUSTOM_BUILDS_DIR = path.join(DATA_DIR, 'custom_builds');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');

for (const dir of [DATA_DIR, RENDERS_DIR, AUDIO_DIR, MUSIC_DIR, CUSTOM_BUILDS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function loadSettings() {
  const defaults = {
    aiProvider: process.env.AI_PROVIDER || 'gemini',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    groqApiKey: process.env.GROQ_API_KEY || '',
    defaultVoice: 'hi-IN-MadhurNeural',
    defaultTheme: 'auto',
    renderConcurrency: Number(process.env.RENDER_CONCURRENCY || 2),
    studioPin: process.env.STUDIO_PIN || '',
  };
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const saved = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
      return { ...defaults, ...saved };
    }
  } catch (err) {
    console.error('[settings] load error:', err.message);
  }
  return defaults;
}

function saveSettings(next) {
  const merged = { ...loadSettings(), ...next };
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

let jobs = [];
try {
  if (fs.existsSync(JOBS_FILE)) {
    jobs = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8'));
  }
} catch {
  jobs = [];
}

function persistJobs() {
  try {
    fs.writeFileSync(JOBS_FILE, JSON.stringify(jobs.slice(0, 60), null, 2), 'utf8');
  } catch (err) {
    console.error('[jobs] save error:', err.message);
  }
}

for (const j of jobs) {
  if (!['done', 'error'].includes(j.status)) {
    j.status = 'error';
    j.error = 'Server restart se render ruk gaya, dobara chalao';
  }
}
persistJobs();

app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  const settings = loadSettings();
  if (!settings.studioPin) return next();
  const pin = req.headers['x-studio-pin'] || req.query.pin || '';
  if (pin !== settings.studioPin) {
    return res.status(401).json({ error: 'Invalid Studio PIN' });
  }
  return next();
});

app.use(express.static(path.join(__dirname, 'public')));
app.use('/media/audio', express.static(AUDIO_DIR));
app.use('/media/renders', express.static(RENDERS_DIR));
app.use('/media/music', express.static(MUSIC_DIR));

const listMusic = () => fs.readdirSync(MUSIC_DIR).filter((f) => f.endsWith('.mp3'));

app.get('/api/music', (_req, res) => res.json({ files: listMusic() }));
app.post('/api/music', express.raw({ type: 'audio/*', limit: '15mb' }), (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'MP3 file bhejo' });
  const base = String(req.query.name || 'music').replace(/\.mp3$/i, '').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40);
  const name = `${base || 'music'}.mp3`;
  fs.writeFileSync(path.join(MUSIC_DIR, name), req.body);
  res.json({ name });
});

async function checkBin(cmd, args = ['--version']) {
  try {
    const { stdout } = await execFileAsync(cmd, args, { timeout: 5000 });
    return { ok: true, info: (stdout || '').split('\n')[0].trim() };
  } catch {
    return { ok: false, info: 'not found' };
  }
}

function getEdgeTtsBin() {
  const configured = process.env.EDGE_TTS_BIN;
  if (configured && fs.existsSync(configured)) return configured;
  const venvBin = path.join(__dirname, '.venv', 'bin', 'edge-tts');
  if (fs.existsSync(venvBin)) return venvBin;
  return 'edge-tts';
}

app.get('/api/health', async (_req, res) => {
  const [ffmpeg, edgeTts] = await Promise.all([
    checkBin('ffmpeg', ['-version']),
    checkBin(getEdgeTtsBin(), ['--version']),
  ]);
  const totalMemMB = Math.round(os.totalmem() / 1024 / 1024);
  const freeMemMB = Math.round(os.freemem() / 1024 / 1024);
  const settings = loadSettings();
  res.json({
    status: 'ok',
    version: '7.0.0',
    arch: os.arch(),
    cpus: os.cpus().length,
    loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
    memory: { totalMB: totalMemMB, freeMB: freeMemMB },
    tools: {
      node: process.version,
      ffmpeg: ffmpeg.ok,
      edgeTts: edgeTts.ok,
      chromium: process.env.CHROMIUM_EXECUTABLE_PATH || 'remotion-managed',
    },
    aiConfigured: settings.aiProvider === 'ollama' || Boolean(settings.geminiApiKey || settings.groqApiKey),
    geminiModel: settings.aiProvider === 'ollama' ? process.env.OLLAMA_MODEL || 'qwen3:4b' : settings.geminiModel,
    activeRender: Boolean(activeRenderJobId),
  });
});

app.get('/api/settings', (_req, res) => {
  const s = loadSettings();
  res.json({
    aiProvider: s.aiProvider,
    geminiModel: s.geminiModel || 'gemini-3.5-flash-lite',
    hasGeminiKey: Boolean(s.geminiApiKey),
    hasGroqKey: Boolean(s.groqApiKey),
    defaultVoice: s.defaultVoice,
    defaultTheme: s.defaultTheme,
    renderConcurrency: s.renderConcurrency,
    hasPin: Boolean(s.studioPin),
  });
});

app.post('/api/settings', (req, res) => {
  const body = req.body || {};
  const updates = {};
  if (['gemini', 'groq', 'ollama'].includes(body.aiProvider)) updates.aiProvider = body.aiProvider;
  if (typeof body.geminiModel === 'string' && body.geminiModel.trim()) updates.geminiModel = body.geminiModel.trim();
  if (typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()) updates.geminiApiKey = body.geminiApiKey.trim();
  if (typeof body.groqApiKey === 'string' && body.groqApiKey.trim()) updates.groqApiKey = body.groqApiKey.trim();
  if (typeof body.defaultVoice === 'string' && body.defaultVoice.trim()) updates.defaultVoice = body.defaultVoice.trim();
  if (typeof body.defaultTheme === 'string' && body.defaultTheme.trim()) updates.defaultTheme = body.defaultTheme.trim();
  if (body.renderConcurrency) updates.renderConcurrency = Math.max(1, Math.min(4, Number(body.renderConcurrency) || 2));
  if (typeof body.studioPin === 'string') updates.studioPin = body.studioPin.trim();
  saveSettings(updates);
  res.json({ ok: true });
});

/* ---------- UNIFIED LLM CALLER (Gemini / Groq / Ollama) ---------- */
async function callLLM({ systemInstruction, userPrompt, jsonMode = false, temperature = 0.65 }) {
  const settings = loadSettings();

  if (settings.aiProvider === 'ollama') {
    const model = process.env.OLLAMA_MODEL || 'qwen3:4b';
    const r = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        ...(jsonMode ? { format: 'json' } : {}),
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!r.ok) throw new Error(`Ollama ${r.status}: ${(await r.text()).slice(0, 220)}`);
    const data = await r.json();
    return { text: data?.message?.content || '', source: model };
  }

  if (settings.aiProvider === 'gemini' && settings.geminiApiKey) {
    const model = settings.geminiModel || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemInstruction}\n\n${userPrompt}` }] }],
        generationConfig: {
          temperature,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    if (!r.ok) throw new Error(`Gemini API ${r.status}: ${(await r.text()).slice(0, 240)}`);
    const data = await r.json();
    return { text: data?.candidates?.[0]?.content?.parts?.[0]?.text || '', source: model };
  }

  if (settings.groqApiKey) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.groqApiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!r.ok) throw new Error(`Groq API ${r.status}: ${(await r.text()).slice(0, 240)}`);
    const data = await r.json();
    return { text: data?.choices?.[0]?.message?.content || '', source: 'groq-llama-3.3-70b' };
  }

  throw new Error('No AI API key configured. Open Settings tab and save your free Gemini or Groq API key.');
}

function extractJsonObject(text) {
  const cleaned = String(text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('LLM did not return JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function extractCodeBlock(raw) {
  let code = String(raw || '').trim();
  const fenced = code.match(/```(?:jsx|tsx|javascript|js)?\s*([\s\S]*?)```/i);
  if (fenced) code = fenced[1].trim();
  return code;
}

function validateGeneratedJsx(code) {
  if (!code || code.length < 120) throw new Error('Generated JSX code is empty or too short');
  if (!/export\s+(const|function)\s+CustomScene\b/.test(code)) {
    throw new Error('Generated code must export CustomScene');
  }
  const forbidden = [/\brequire\s*\(/, /\bprocess\./, /\bchild_process\b/, /\bfs\./, /\beval\s*\(/, /\bnew\s+Function\b/];
  for (const rx of forbidden) {
    if (rx.test(code)) throw new Error(`Disallowed token in generated JSX: ${rx}`);
  }
}

/* ---------- MODE 1: CUSTOM AI MOTION (Prompt -> Custom Remotion JSX -> 1080p MP4) ---------- */
function buildCustomMotionSystemPrompt(width, height, durationSec) {
  const fps = 30;
  const totalFrames = durationSec * fps;
  return `You are an elite 2D Flat Vector Motion Graphics Engineer specializing in Remotion 4.0 + inline SVG animation (Kurzgesagt / Apple / Stripe corporate explainer quality).

Write ONE complete, self-contained React JSX file that implements the user's exact visual animation prompt frame-by-frame.

STRICT TECHNICAL RULES (MUST FOLLOW 100%):
1. Canvas: ${width}x${height}, ${fps} fps, total ${totalFrames} frames (${durationSec} seconds).
2. Allowed imports ONLY:
   import React from 'react';
   import { AbsoluteFill, Audio, interpolate, spring, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
   NEVER import any other library, icon pack, CSS file, or external URL/image.
3. Export EXACTLY:
   export const CustomScene = ({ musicUrl }) => { ... };
   Inside the root <AbsoluteFill>, include: {musicUrl ? <Audio src={musicUrl} volume={0.18} loop /> : null}
4. Render rich, layered, high-craft flat vector SVG artwork inside <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">.
5. Animate EVERY element smoothly using useCurrentFrame(), spring({ frame: Math.max(0, frame - startFrame), fps, config: { damping: 14, stiffness: 120 } }), and interpolate(frame, [a, b], [v1, v2], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }).
6. CRITICAL interpolate() safety:
   - Every inputRange [a, b] MUST have strictly increasing numbers (a < b).
   - ALWAYS include { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }.
   - Never use NaN, undefined variables, or unclosed JSX tags.
7. Respect the user's exact timeline beats (convert seconds to frames by multiplying by ${fps}), exact color palette, exact character/objects, and honor constraints like "no random text" or "no camera shake".
8. Output ONLY the raw JSX code (no explanation prose before or after).`;
}

let activeRenderJobId = null;

async function runCustomMotionJob(job) {
  activeRenderJobId = job.id;
  const settings = loadSettings();
  const fps = 30;
  const width = job.aspect === '9:16' ? 1080 : 1920;
  const height = job.aspect === '9:16' ? 1920 : 1080;
  const durationFrames = Math.max(90, Math.min(900, Number(job.durationSec || 10) * fps));
  const buildDir = path.join(CUSTOM_BUILDS_DIR, job.id);

  try {
    fs.mkdirSync(buildDir, { recursive: true });
    const sysPrompt = buildCustomMotionSystemPrompt(width, height, Math.round(durationFrames / fps));

    let jsxCode = job.customCode ? String(job.customCode).trim() : '';
    let lastError = null;
    let serveUrl = null;
    let composition = null;

    const browserExecutable =
      process.env.CHROMIUM_EXECUTABLE_PATH && fs.existsSync(process.env.CHROMIUM_EXECUTABLE_PATH)
        ? process.env.CHROMIUM_EXECUTABLE_PATH
        : undefined;

    const inputProps = {
      musicUrl: listMusic().includes(job.music)
        ? `http://127.0.0.1:${PORT}/media/music/${encodeURIComponent(job.music)}`
        : null,
    };

    // Up to 2 attempts (Attempt 1: fresh code; Attempt 2: auto-heal with exact compiler/runtime error)
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        if (!jsxCode || attempt > 1) {
          job.status = attempt === 1 ? 'coding' : 'auto-fixing';
          job.progress = attempt === 1 ? 10 : 20;
          persistJobs();

          const promptText =
            attempt === 1
              ? `Create this exact 2D vector animation:\n\n${job.prompt}`
              : `Your previous Remotion JSX failed with this error:\n${lastError}\n\nFix the bug and return the complete corrected JSX file ONLY.\n\nPrevious code:\n${jsxCode}`;

          const aiRes = await callLLM({
            systemInstruction: sysPrompt,
            userPrompt: promptText,
            jsonMode: false,
            temperature: attempt === 1 ? 0.55 : 0.25,
          });
          jsxCode = extractCodeBlock(aiRes.text);
          job.aiSource = aiRes.source;
        }

        validateGeneratedJsx(jsxCode);
        job.generatedCode = jsxCode;

        fs.writeFileSync(path.join(buildDir, 'CustomScene.jsx'), jsxCode, 'utf8');
        fs.writeFileSync(
          path.join(buildDir, 'Root.jsx'),
          `import React from 'react';
import { Composition } from 'remotion';
import { CustomScene } from './CustomScene';

export const RemotionRoot = () => (
  <Composition
    id="CustomMotion"
    component={CustomScene}
    durationInFrames={${durationFrames}}
    fps={${fps}}
    width={${width}}
    height={${height}}
    defaultProps={{ musicUrl: null }}
  />
);
`,
          'utf8'
        );
        fs.writeFileSync(
          path.join(buildDir, 'index.js'),
          `import { registerRoot } from 'remotion';\nimport { RemotionRoot } from './Root';\nregisterRoot(RemotionRoot);\n`,
          'utf8'
        );

        job.status = 'bundling';
        job.progress = 28;
        persistJobs();

        serveUrl = await bundle({
          entryPoint: path.join(buildDir, 'index.js'),
          webpackOverride: (config) => config,
        });

        composition = await selectComposition({
          serveUrl,
          id: 'CustomMotion',
          inputProps,
          browserExecutable,
        });

        lastError = null;
        break;
      } catch (err) {
        lastError = err.message || String(err);
        console.warn(`[custom:${job.id}] attempt ${attempt} failed:`, lastError);
        if (attempt === 2) throw err;
      }
    }

    job.status = 'rendering';
    job.progress = 36;
    persistJobs();

    const outFilename = `${job.id}.mp4`;
    const outPath = path.join(RENDERS_DIR, outFilename);

    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation: outPath,
      inputProps,
      concurrency: Math.max(1, Math.min(4, Number(settings.renderConcurrency) || 2)),
      browserExecutable,
      chromiumOptions: { disableWebSecurity: true },
      onProgress: ({ progress }) => {
        job.progress = 36 + Math.round(progress * 62);
      },
    });

    try {
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        browserExecutable,
        frame: Math.min(Math.floor(durationFrames * 0.65), durationFrames - 1),
        output: path.join(RENDERS_DIR, `${job.id}.png`),
      });
      job.thumbUrl = `/media/renders/${job.id}.png`;
    } catch (e) {
      console.error('[thumbnail]', e.message);
    }

    const stat = fs.statSync(outPath);
    job.status = 'done';
    job.progress = 100;
    job.videoUrl = `/media/renders/${outFilename}`;
    job.sizeMB = Number((stat.size / (1024 * 1024)).toFixed(2));
    job.finishedAt = new Date().toISOString();
    persistJobs();
  } catch (err) {
    console.error(`[custom:${job.id}] failed:`, err);
    job.status = 'error';
    job.error = err.message || 'Custom animation render failed';
    persistJobs();
  } finally {
    try {
      fs.rmSync(buildDir, { recursive: true, force: true });
    } catch {}
    activeRenderJobId = null;
  }
}

app.post('/api/render-custom', (req, res) => {
  if (activeRenderJobId) {
    return res.status(409).json({ error: 'Another render is already in progress. Wait for it to finish.' });
  }
  const { prompt, aspect = '16:9', durationSec = 10, music = '', customCode = '' } = req.body || {};
  if (!prompt || !String(prompt).trim()) {
    return res.status(400).json({ error: 'Animation prompt is required' });
  }

  const job = {
    id: `motion_${Date.now()}_${uuidv4().slice(0, 6)}`,
    mode: 'custom',
    title: String(prompt).trim().split('\n')[0].slice(0, 48),
    theme: `AI Motion (${aspect === '9:16' ? '9:16' : '16:9'} · ${Number(durationSec) || 10}s)`,
    prompt: String(prompt).trim(),
    aspect: aspect === '9:16' ? '9:16' : '16:9',
    durationSec: Math.max(3, Math.min(30, Number(durationSec) || 10)),
    music,
    customCode,
    status: 'queued',
    progress: 2,
    createdAt: new Date().toISOString(),
    videoUrl: null,
    sizeMB: null,
    error: null,
  };

  jobs.unshift(job);
  persistJobs();
  runCustomMotionJob(job);
  return res.json({ job });
});

/* ---------- MODE 2: AUTO-SCENE 9:16 SHORTS + UNIFORM HINDI TTS ---------- */
function buildOfflineFallbackScript(prompt, sceneCount) {
  const cleanPrompt = String(prompt || 'My 2D Short').trim();
  const count = Math.max(3, Math.min(6, Number(sceneCount) || 4));
  const templates = [
    {
      heading: 'Aaj Ka Sawal',
      caption: `${cleanPrompt} — kya aapne kabhi iske peeche ka asli sach socha hai?`,
      voiceText: `${cleanPrompt} — क्या आपने कभी इसके पीछे का असली सच सोचा है?`,
      setting: 'village', character: 'boy', expression: 'thinking', prop: 'star', camera: 'zoom_in',
    },
    {
      heading: 'Asli Kahani',
      caption: 'Shuruat mein sab kuch aam lagta hai, par har chhoti detail ek bada raaz chhupati hai.',
      voiceText: 'शुरुआत में सब कुछ आम लगता है, पर हर छोटी बात एक बड़ा राज़ छुपाती है।',
      setting: 'city', character: 'narrator', expression: 'happy', prop: 'books', camera: 'pan_right',
    },
    {
      heading: 'Twist Point',
      caption: 'Jab log dhyan se dekhte hain, tab samajh aata hai ki kahani bilkul alag thi.',
      voiceText: 'जब लोग ध्यान से देखते हैं, तब समझ आता है कि कहानी बिल्कुल अलग थी।',
      setting: 'night_station', character: 'boy', expression: 'scared', prop: 'lightning', camera: 'dramatic_shake',
    },
    {
      heading: 'Aakhiri Seekh',
      caption: 'Aise hi aur 2D shorts ke liye subscribe karein aur comment mein apni rai batayein.',
      voiceText: 'ऐसे ही और शॉर्ट्स के लिए सब्सक्राइब करें और कमेंट में अपनी राय बताएं।',
      setting: 'sky', character: 'hero', expression: 'happy', prop: 'heart', camera: 'zoom_out',
    },
  ];
  return { title: cleanPrompt.slice(0, 32), recommendedTheme: 'papercut', scenes: templates.slice(0, count), source: 'offline-template' };
}

app.post('/api/generate-script', async (req, res) => {
  const { prompt, language = 'Hinglish', sceneCount = 4 } = req.body || {};
  if (!prompt || !String(prompt).trim()) return res.status(400).json({ error: 'Prompt is required' });

  const count = Math.max(3, Math.min(8, Number(sceneCount) || 4));
  const systemInstruction = `You are a viral 2D Paper Cutout YouTube Shorts Director & Scriptwriter.
Create a ${count}-scene 9:16 storyboard in ${language} tailored strictly to the user's topic.
Return STRICT JSON ONLY:
{
  "title": "Short catchy title (max 32 chars)",
  "recommendedTheme": "one of: papercut, bhakti, horror, anime, kurzgesagt, whiteboard, kinetic, retro, chalkboard, obsidian",
  "scenes": [
    {
      "heading": "2 to 5 word punchy title",
      "caption": "On-screen narration line (10 to 18 words) in ${language}",
      "voiceText": "Same spoken line in Devanagari Hindi if Hinglish/Hindi, else copy caption",
      "setting": "one of: temple, night_station, village, city, forest, home, space, office, sky",
      "character": "one of: devotee, boy, girl, elder, ghost, hero, astronaut, narrator",
      "expression": "one of: happy, sad, scared, angry, praying, thinking",
      "prop": "one of: diya, lantern, heart, lotus, lightning, money, rocket, books, star, none",
      "camera": "one of: zoom_in, zoom_out, pan_left, pan_right, dramatic_shake"
    }
  ]
}`;

  try {
    const settings = loadSettings();
    if (!settings.geminiApiKey && !settings.groqApiKey && settings.aiProvider !== 'ollama') {
      return res.json(buildOfflineFallbackScript(prompt, count));
    }
    const aiRes = await callLLM({ systemInstruction, userPrompt: `Topic: ${prompt}`, jsonMode: true, temperature: 0.75 });
    const parsed = extractJsonObject(aiRes.text);
    return res.json({ ...parsed, source: aiRes.source });
  } catch (err) {
    console.error('[generate-script] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function probeDuration(filePath) {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { timeout: 10000 }
  );
  const seconds = parseFloat(String(stdout).trim());
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 4;
}

async function synthEdgeOnce(text, voice, outPath, rate) {
  const bin = getEdgeTtsBin();
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (attempt > 1) await sleep(attempt * 2000);
      await execFileAsync(bin, ['--voice', voice, `--rate=${rate}`, '--text', text, '--write-media', outPath], { timeout: 45000 });
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 500) return true;
    } catch (err) {
      console.warn(`[edge-tts] attempt ${attempt} failed: ${err.message}`);
    }
  }
  return false;
}

async function synthGtts(text, voice, outPath) {
  const venvPy = path.join(__dirname, '.venv', 'bin', 'python');
  const lang = String(voice || '').startsWith('en-') ? 'en' : 'hi';
  await execFileAsync(
    fs.existsSync(venvPy) ? venvPy : 'python3',
    ['-c', 'import sys; from gtts import gTTS; gTTS(text=sys.argv[1], lang=sys.argv[2], tld="co.in").save(sys.argv[3])', text, lang, outPath],
    { timeout: 30000 }
  );
}

async function synthesizeAllScenesConsistently(job, fps) {
  const sceneAudioFiles = [];
  const durations = [];
  let edgeFailed = false;

  if (!job.voice || job.voice === 'none') {
    return {
      sceneAudioFiles: [],
      preparedScenes: job.scenes.map((s) => {
        const text = String(s.voiceText || s.caption || s.heading || '').trim();
        const sec = Math.max(3, Math.ceil(text.split(/\s+/).length / 2.5));
        return { ...s, audioUrl: null, durationInFrames: Math.max(75, Math.ceil((sec + 0.25) * fps)) };
      }),
    };
  }

  const forceGtts = job.voice.startsWith('gtts-');
  if (!forceGtts) {
    for (let i = 0; i < job.scenes.length; i++) {
      const s = job.scenes[i];
      const text = String(s.voiceText || s.caption || s.heading || '').trim();
      const partMp3 = path.join(AUDIO_DIR, `${job.id}_s${i}.mp3`);
      if (i > 0) await sleep(1600);
      const ok = text ? await synthEdgeOnce(text, job.voice, partMp3, job.rate) : false;
      if (!ok) { edgeFailed = true; break; }
      sceneAudioFiles.push(partMp3);
      durations.push(await probeDuration(partMp3));
      job.progress = 8 + Math.round(((i + 1) / job.scenes.length) * 18);
      persistJobs();
    }
  }

  if (forceGtts || edgeFailed) {
    sceneAudioFiles.length = 0;
    durations.length = 0;
    const gttsVoice = job.voice === 'gtts-en' ? 'en-IN' : 'hi-IN';
    for (let i = 0; i < job.scenes.length; i++) {
      const s = job.scenes[i];
      const text = String(s.voiceText || s.caption || s.heading || '').trim();
      const partMp3 = path.join(AUDIO_DIR, `${job.id}_s${i}.mp3`);
      await synthGtts(text || ' ', gttsVoice, partMp3);
      sceneAudioFiles.push(partMp3);
      durations.push(await probeDuration(partMp3));
      job.progress = 10 + Math.round(((i + 1) / job.scenes.length) * 18);
      persistJobs();
    }
  }

  const preparedScenes = job.scenes.map((s, i) => ({
    ...s,
    audioUrl: `http://127.0.0.1:${PORT}/media/audio/${job.id}_s${i}.mp3`,
    durationInFrames: Math.max(75, Math.ceil(((durations[i] || 4) + 0.25) * fps)),
  }));
  return { sceneAudioFiles, preparedScenes };
}

let cachedBundleLocation = null;
async function getRemotionBundle() {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) return cachedBundleLocation;
  cachedBundleLocation = await bundle({
    entryPoint: path.join(__dirname, 'remotion', 'index.js'),
    webpackOverride: (config) => config,
  });
  return cachedBundleLocation;
}

async function runRenderJob(job) {
  activeRenderJobId = job.id;
  const settings = loadSettings();
  const fps = 30;
  let sceneAudioFiles = [];

  try {
    job.status = 'tts';
    job.progress = 8;
    persistJobs();

    const ttsOut = await synthesizeAllScenesConsistently(job, fps);
    sceneAudioFiles = ttsOut.sceneAudioFiles;
    const preparedScenes = ttsOut.preparedScenes;

    job.status = 'bundling';
    job.progress = 30;
    persistJobs();

    const serveUrl = await getRemotionBundle();
    const inputProps = {
      title: job.title,
      theme: job.theme === 'auto' ? 'papercut' : job.theme,
      scenes: preparedScenes,
      musicUrl: listMusic().includes(job.music) ? `http://127.0.0.1:${PORT}/media/music/${encodeURIComponent(job.music)}` : null,
    };

    const browserExecutable =
      process.env.CHROMIUM_EXECUTABLE_PATH && fs.existsSync(process.env.CHROMIUM_EXECUTABLE_PATH)
        ? process.env.CHROMIUM_EXECUTABLE_PATH
        : undefined;

    const composition = await selectComposition({ serveUrl, id: 'ShortsVideo', inputProps, browserExecutable });

    job.status = 'rendering';
    job.progress = 35;
    persistJobs();

    const outFilename = `${job.id}.mp4`;
    const outPath = path.join(RENDERS_DIR, outFilename);

    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation: outPath,
      inputProps,
      concurrency: Math.max(1, Math.min(4, Number(settings.renderConcurrency) || 2)),
      browserExecutable,
      chromiumOptions: { disableWebSecurity: true },
      onProgress: ({ progress }) => { job.progress = 35 + Math.round(progress * 64); },
    });

    const stamp = (frames) => new Date((frames / fps) * 1000).toISOString().slice(11, 23).replace('.', ',');
    let at = 0;
    const srt = preparedScenes.map((s, i) => {
      const block = `${i + 1}\n${stamp(at)} --> ${stamp(at + s.durationInFrames)}\n${s.caption || s.heading || ''}\n`;
      at += s.durationInFrames;
      return block;
    }).join('\n');
    fs.writeFileSync(path.join(RENDERS_DIR, `${job.id}.srt`), srt, 'utf8');
    job.srtUrl = `/media/renders/${job.id}.srt`;

    try {
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        browserExecutable,
        frame: Math.min(45, composition.durationInFrames - 1),
        output: path.join(RENDERS_DIR, `${job.id}.png`),
      });
      job.thumbUrl = `/media/renders/${job.id}.png`;
    } catch {}

    const stat = fs.statSync(outPath);
    job.status = 'done';
    job.progress = 100;
    job.videoUrl = `/media/renders/${outFilename}`;
    job.sizeMB = Number((stat.size / (1024 * 1024)).toFixed(2));
    job.finishedAt = new Date().toISOString();
    persistJobs();
  } catch (err) {
    console.error(`[render:${job.id}] failed:`, err);
    job.status = 'error';
    job.error = err.message || 'Render failed';
    persistJobs();
  } finally {
    for (const f of sceneAudioFiles) {
      if (fs.existsSync(f)) { try { fs.unlinkSync(f); } catch {} }
    }
    activeRenderJobId = null;
  }
}

app.post('/api/render', (req, res) => {
  if (activeRenderJobId) return res.status(409).json({ error: 'Another render is already in progress.' });
  const { title, theme = 'papercut', voice = 'hi-IN-MadhurNeural', scenes, music = '', rate = '+0%' } = req.body || {};
  if (!Array.isArray(scenes) || scenes.length === 0) return res.status(400).json({ error: 'At least one scene is required' });

  const job = {
    id: `short_${Date.now()}_${uuidv4().slice(0, 6)}`,
    mode: 'shorts',
    title: String(title || 'Untitled Short').trim().slice(0, 50),
    theme,
    voice,
    music,
    rate: /^[+-]\d{1,2}%$/.test(rate) ? rate : '+0%',
    scenes,
    status: 'queued',
    progress: 2,
    createdAt: new Date().toISOString(),
    videoUrl: null,
    sizeMB: null,
    error: null,
  };
  jobs.unshift(job);
  persistJobs();
  runRenderJob(job);
  return res.json({ job });
});

app.get('/api/jobs', (_req, res) => res.json({ jobs, activeRenderJobId }));
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.find((j) => j.id === req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json({ job });
});

app.delete('/api/jobs/:id', (req, res) => {
  const idx = jobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Job not found' });
  const [removed] = jobs.splice(idx, 1);
  persistJobs();
  for (const ext of ['mp4', 'srt', 'png']) {
    const p = path.join(RENDERS_DIR, `${removed.id}.${ext}`);
    if (fs.existsSync(p)) { try { fs.unlinkSync(p); } catch {} }
  }
  res.json({ ok: true });
});

app.listen(PORT, HOST, () => {
  console.log(`Lumio 2D Studio v7 listening on http://${HOST}:${PORT}`);
});
