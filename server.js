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
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');

for (const dir of [DATA_DIR, RENDERS_DIR, AUDIO_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function loadSettings() {
  const defaults = {
    aiProvider: process.env.AI_PROVIDER || 'gemini',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    groqApiKey: process.env.GROQ_API_KEY || '',
    defaultVoice: 'hi-IN-MadhurNeural',
    defaultTheme: 'papercut',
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

const MUSIC_DIR = path.join(DATA_DIR, 'music');
fs.mkdirSync(MUSIC_DIR, { recursive: true });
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
    version: '5.1.0',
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
  if (['ollama', 'gemini', 'groq'].includes(body.aiProvider)) {
    updates.aiProvider = body.aiProvider;
  }
  if (typeof body.geminiModel === 'string' && body.geminiModel.trim()) {
    updates.geminiModel = body.geminiModel.trim();
  }
  if (typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()) {
    updates.geminiApiKey = body.geminiApiKey.trim();
  }
  if (typeof body.groqApiKey === 'string' && body.groqApiKey.trim()) {
    updates.groqApiKey = body.groqApiKey.trim();
  }
  if (typeof body.defaultVoice === 'string' && body.defaultVoice.trim()) {
    updates.defaultVoice = body.defaultVoice.trim();
  }
  if (typeof body.defaultTheme === 'string' && body.defaultTheme.trim()) {
    updates.defaultTheme = body.defaultTheme.trim();
  }
  if (body.renderConcurrency) {
    updates.renderConcurrency = Math.max(1, Math.min(4, Number(body.renderConcurrency) || 2));
  }
  if (typeof body.studioPin === 'string') {
    updates.studioPin = body.studioPin.trim();
  }
  saveSettings(updates);
  res.json({ ok: true });
});

function extractJsonObject(text) {
  const cleaned = String(text || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('LLM did not return JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function buildOfflineFallbackScript(prompt, sceneCount) {
  const cleanPrompt = String(prompt || 'My 2D Short').trim();
  const count = Math.max(3, Math.min(6, Number(sceneCount) || 4));
  const templates = [
    {
      heading: 'Aaj Ka Sawal',
      caption: `${cleanPrompt} — kya aapne kabhi iske peeche ka asli sach socha hai?`,
      mood: 'curious',
    },
    {
      heading: 'Asli Kahani',
      caption: 'Shuruat mein sab kuch aam lagta hai, par har chhoti detail ek bada raaz chhupati hai.',
      mood: 'energetic',
    },
    {
      heading: 'Twist Point',
      caption: 'Jab log dhyan se dekhte hain, tab samajh aata hai ki game bilkul alag tha.',
      mood: 'intense',
    },
    {
      heading: 'Aakhiri Seekh',
      caption: 'Aise hi aur shorts ke liye abhi subscribe karein aur comment mein apni rai batayein.',
      mood: 'energetic',
    },
  ];
  return {
    title: cleanPrompt.slice(0, 36),
    scenes: templates.slice(0, count),
    source: 'offline-template',
  };
}

app.post('/api/generate-script', async (req, res) => {
  const { prompt, language = 'Hinglish', sceneCount = 4 } = req.body || {};
  if (!prompt || !String(prompt).trim()) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const settings = loadSettings();
  const count = Math.max(3, Math.min(8, Number(sceneCount) || 4));
  const systemInstruction = `You are a viral YouTube Shorts 2D animation scriptwriter.
Write a crisp ${count}-scene 9:16 video script in ${language} about the user's topic.
Return STRICT JSON ONLY with this exact schema:
{
  "title": "Short catchy title (max 32 chars)",
  "description": "2 line YouTube description",
  "hashtags": ["#shorts"],
  "scenes": [
    {
      "heading": "2 to 5 word punchy title",
      "caption": "On-screen narration line (10 to 20 words) in ${language}",
      "voiceText": "Same line for the voiceover. If ${language} is Hinglish or Hindi write it in Devanagari script, else copy caption",
      "mood": "energetic or curious or intense"
    }
  ]
}`;

  try {
    if (settings.aiProvider === 'ollama') {
      const model = process.env.OLLAMA_MODEL || 'qwen3:4b';
      const r = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: `Topic: ${prompt}` },
          ],
        }),
      });
      if (!r.ok) throw new Error(`Ollama ${r.status}: ${(await r.text()).slice(0, 220)}`);
      const data = await r.json();
      const parsed = extractJsonObject(data?.message?.content);
      if (!Array.isArray(parsed.scenes) || !parsed.scenes.length) throw new Error('Model ne scenes nahi diye, dobara try karo');
      return res.json({ ...parsed, source: model });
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
          contents: [{ parts: [{ text: `${systemInstruction}\n\nTopic: ${prompt}` }] }],
          generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
        }),
      });
      if (!r.ok) {
        const errText = await r.text();
        throw new Error(`Gemini API ${r.status}: ${errText.slice(0, 220)}`);
      }
      const data = await r.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = extractJsonObject(raw);
      return res.json({ ...parsed, source: model });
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
          temperature: 0.7,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: `Topic: ${prompt}` },
          ],
        }),
      });
      if (!r.ok) {
        const errText = await r.text();
        throw new Error(`Groq API ${r.status}: ${errText.slice(0, 220)}`);
      }
      const data = await r.json();
      const raw = data?.choices?.[0]?.message?.content || '';
      const parsed = extractJsonObject(raw);
      return res.json({ ...parsed, source: 'groq-llama-3.3-70b' });
    }

    return res.json(buildOfflineFallbackScript(prompt, count));
  } catch (err) {
    console.error('[generate-script] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

async function synthesizeAudio(text, voice, outPath, rate = '+0%') {
  const bin = getEdgeTtsBin();
  const venvPy = path.join(__dirname, '.venv', 'bin', 'python');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let ok = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (attempt > 1) await sleep(attempt * 1500);
      await execFileAsync(bin, ['--voice', voice, `--rate=${rate}`, '--text', text, '--write-media', outPath], {
        timeout: 45000,
      });
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 500) {
        ok = true;
        break;
      }
    } catch (err) {
      console.warn(`[edge-tts] attempt ${attempt} failed: ${err.message}`);
    }
  }

  if (!ok) {
    console.warn('[tts] edge-tts rate-limited, falling back to gTTS...');
    const lang = String(voice || '').startsWith('en-') ? 'en' : 'hi';
    await execFileAsync(
      fs.existsSync(venvPy) ? venvPy : 'python3',
      ['-c', 'import sys; from gtts import gTTS; gTTS(text=sys.argv[1], lang=sys.argv[2], tld="co.in").save(sys.argv[3])', text, lang, outPath],
      { timeout: 30000 }
    );
  }

  await sleep(600);
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', outPath],
    { timeout: 10000 }
  );
  const seconds = parseFloat(String(stdout).trim());
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 4;
}

for (const j of jobs) {
  if (!['done', 'error'].includes(j.status)) {
    j.status = 'error';
    j.error = 'Server restart se render ruk gaya, dobara chalao';
  }
}
persistJobs();

let activeRenderJobId = null;
let cachedBundleLocation = null;

async function getRemotionBundle() {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) {
    return cachedBundleLocation;
  }
  console.log('[remotion] Bundling 10-style composition...');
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
  const sceneAudioFiles = [];

  try {
    job.status = 'tts';
    job.progress = 8;
    persistJobs();

    const preparedScenes = [];
    for (let i = 0; i < job.scenes.length; i++) {
      const s = job.scenes[i];
      const text = String(s.voiceText || s.caption || s.heading || '').trim();
      let durationSec = 4;

      if (job.voice && job.voice !== 'none' && text) {
        const partMp3 = path.join(AUDIO_DIR, `${job.id}_s${i}.mp3`);
        durationSec = await synthesizeAudio(text, job.voice, partMp3, job.rate);
        sceneAudioFiles.push(partMp3);
        s.audioUrl = `http://127.0.0.1:${PORT}/media/audio/${job.id}_s${i}.mp3`;
      } else {
        durationSec = Math.max(3, Math.ceil(text.split(/\s+/).length / 2.5));
      }

      preparedScenes.push({
        ...s,
        durationInFrames: Math.max(75, Math.ceil((durationSec + 0.25) * fps)),
      });

      job.progress = 8 + Math.round(((i + 1) / job.scenes.length) * 18);
      persistJobs();
    }

    job.status = 'bundling';
    job.progress = 30;
    persistJobs();

    const serveUrl = await getRemotionBundle();
    const inputProps = {
      title: job.title,
      theme: job.theme,
      scenes: preparedScenes,
      musicUrl: listMusic().includes(job.music)
        ? `http://127.0.0.1:${PORT}/media/music/${encodeURIComponent(job.music)}`
        : null,
    };

    const browserExecutable =
      process.env.CHROMIUM_EXECUTABLE_PATH && fs.existsSync(process.env.CHROMIUM_EXECUTABLE_PATH)
        ? process.env.CHROMIUM_EXECUTABLE_PATH
        : undefined;

    const composition = await selectComposition({
      serveUrl,
      id: 'ShortsVideo',
      inputProps,
      browserExecutable,
    });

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
      chromiumOptions: {
        disableWebSecurity: true,
      },
      onProgress: ({ progress }) => {
        job.progress = 35 + Math.round(progress * 64);
      },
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
    console.error(`[render:${job.id}] failed:`, err);
    job.status = 'error';
    job.error = err.message || 'Render failed';
    persistJobs();
  } finally {
    for (const f of sceneAudioFiles) {
      if (fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch {}
      }
    }
    activeRenderJobId = null;
  }
}

app.post('/api/render', (req, res) => {
  if (activeRenderJobId) {
    return res.status(409).json({ error: 'Another render is already in progress. Wait for it to finish.' });
  }
  const { title, theme = 'papercut', voice = 'hi-IN-MadhurNeural', scenes, music = '', rate = '+0%' } = req.body || {};
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: 'At least one scene is required' });
  }

  const job = {
    id: `short_${Date.now()}_${uuidv4().slice(0, 6)}`,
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

app.get('/api/jobs', (_req, res) => {
  res.json({ jobs, activeRenderJobId });
});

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

  const mp4 = path.join(RENDERS_DIR, `${removed.id}.mp4`);
  const mp3 = path.join(AUDIO_DIR, `${removed.id}_master.mp3`);
  const extras = ['srt', 'png'].map((x) => path.join(RENDERS_DIR, `${removed.id}.${x}`));
  for (const p of [mp4, mp3, ...extras]) {
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {}
    }
  }
  res.json({ ok: true });
});

app.listen(PORT, HOST, () => {
  console.log(`Lumio 2D Studio v5.1 listening on http://${HOST}:${PORT}`);
});
