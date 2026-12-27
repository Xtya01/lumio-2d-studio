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
const { renderMedia, selectComposition } = require('@remotion/renderer');

const execFileAsync = promisify(execFile);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = Number(process.env.PORT || 7890);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.join(__dirname, 'data');
const RENDERS_DIR = path.join(DATA_DIR, 'renders');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');

for (const dir of [DATA_DIR, RENDERS_DIR, AUDIO_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Persistent Settings (Web UI overrides .env cleanly)
function loadSettings() {
  const defaults = {
    aiProvider: process.env.AI_PROVIDER || 'gemini',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    groqApiKey: process.env.GROQ_API_KEY || '',
    defaultVoice: 'hi-IN-MadhurNeural',
    defaultTheme: 'obsidian',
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

// Persistent Jobs list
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

// Optional PIN middleware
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

// Serve static Web UI & generated audio/renders
app.use(express.static(path.join(__dirname, 'public')));
app.use('/media/audio', express.static(AUDIO_DIR));
app.use('/media/renders', express.static(RENDERS_DIR));

// Helper: detect executable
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

// GET /api/health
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
    aiConfigured: Boolean(settings.geminiApiKey || settings.groqApiKey),
    activeRender: Boolean(activeRenderJobId),
  });
});

// GET & POST /api/settings
app.get('/api/settings', (_req, res) => {
  const s = loadSettings();
  res.json({
    aiProvider: s.aiProvider,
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
  if (body.aiProvider === 'gemini' || body.aiProvider === 'groq') {
    updates.aiProvider = body.aiProvider;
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

// Helper: Clean JSON extraction from LLM response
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

// Fallback script when no API key is configured yet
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

// POST /api/generate-script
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
  "scenes": [
    {
      "heading": "2 to 5 word punchy title",
      "caption": "Spoken narration line for this scene (10 to 20 words, natural for TTS)",
      "mood": "energetic or curious or intense"
    }
  ]
}`;

  try {
    if (settings.aiProvider === 'gemini' && settings.geminiApiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        settings.geminiApiKey
      )}`;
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
        throw new Error(`Gemini API ${r.status}: ${errText.slice(0, 180)}`);
      }
      const data = await r.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = extractJsonObject(raw);
      return res.json({ ...parsed, source: 'gemini-2.5-flash' });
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
        throw new Error(`Groq API ${r.status}: ${errText.slice(0, 180)}`);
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

// Helper: Generate TTS audio with edge-tts + measure duration with ffprobe
async function synthesizeAudio(text, voice, outPath) {
  const bin = getEdgeTtsBin();
  await execFileAsync(bin, ['--voice', voice, '--text', text, '--write-media', outPath], {
    timeout: 45000,
  });
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', outPath],
    { timeout: 10000 }
  );
  const seconds = parseFloat(String(stdout).trim());
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 4;
}

// Helper: Concat scene MP3s into one master voiceover track
async function concatAudioFiles(filePaths, outputMp3) {
  const listPath = outputMp3 + '.txt';
  const lines = filePaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(listPath, lines, 'utf8');
  try {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c:a', 'libmp3lame', '-b:a', '128k', outputMp3],
      { timeout: 45000 }
    );
  } finally {
    if (fs.existsSync(listPath)) fs.unlinkSync(listPath);
  }
}

// Single-job render lock to keep ARM64 RAM safe alongside Lumio Pro
let activeRenderJobId = null;
let cachedBundleLocation = null;

async function getRemotionBundle() {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) {
    return cachedBundleLocation;
  }
  console.log('[remotion] Bundling composition...');
  cachedBundleLocation = await bundle({
    entryPoint: path.join(__dirname, 'remotion', 'index.js'),
    webpackOverride: (config) => config,
  });
  console.log('[remotion] Bundle ready:', cachedBundleLocation);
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
      const text = String(s.caption || s.heading || '').trim();
      let durationSec = 4;

      if (job.voice && job.voice !== 'none' && text) {
        const partMp3 = path.join(AUDIO_DIR, `${job.id}_s${i}.mp3`);
        durationSec = await synthesizeAudio(text, job.voice, partMp3);
        sceneAudioFiles.push(partMp3);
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

    let audioUrl = null;
    if (sceneAudioFiles.length > 0) {
      const masterMp3Name = `${job.id}_master.mp3`;
      const masterMp3Path = path.join(AUDIO_DIR, masterMp3Name);
      await concatAudioFiles(sceneAudioFiles, masterMp3Path);
      audioUrl = `http://127.0.0.1:${PORT}/media/audio/${masterMp3Name}`;
    }

    job.status = 'bundling';
    job.progress = 30;
    persistJobs();

    const serveUrl = await getRemotionBundle();
    const inputProps = {
      title: job.title,
      theme: job.theme,
      scenes: preparedScenes,
      audioUrl,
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
        gl: 'angle',
      },
      onProgress: ({ progress }) => {
        job.progress = 35 + Math.round(progress * 64);
      },
    });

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

// POST /api/render
app.post('/api/render', (req, res) => {
  if (activeRenderJobId) {
    return res.status(409).json({ error: 'Another render is already in progress. Wait for it to finish.' });
  }
  const { title, theme = 'obsidian', voice = 'hi-IN-MadhurNeural', scenes } = req.body || {};
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: 'At least one scene is required' });
  }

  const job = {
    id: `short_${Date.now()}_${uuidv4().slice(0, 6)}`,
    title: String(title || 'Untitled Short').trim().slice(0, 50),
    theme,
    voice,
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

  // Run asynchronously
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
  for (const p of [mp4, mp3]) {
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {}
    }
  }
  res.json({ ok: true });
});

app.listen(PORT, HOST, () => {
  console.log(`Lumio 2D Studio listening on http://${HOST}:${PORT}`);
});
