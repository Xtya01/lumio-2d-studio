# Lumio 2D Studio (ARM64 Self-Hosted 9:16 Shorts Engine)

A lightweight, isolated 2D animation & YouTube Shorts generator built for Oracle Cloud ARM64 Ubuntu VPS (`4 cores / 23 GB RAM / 0 GPU`), designed to run safely alongside Lumio Pro (`:7860`).

## Architecture
- **Port**: `7890` (`lumio-studio.service`, `Nice=10`, `CPUQuota=300%`, `MemoryMax=8G`)
- **Video Renderer**: Remotion (`1080x1920`, 30fps H.264, `RENDER_CONCURRENCY=2`)
- **Voiceover**: Free Microsoft Neural Voices via `edge-tts` (`hi-IN-MadhurNeural`, `hi-IN-SwaraNeural`, `en-IN-PrabhatNeural`, `en-IN-NeerjaNeural`)
- **Script AI**: Free Google Gemini (`gemini-2.5-flash`) or Groq (`llama-3.3-70b-versatile`) API key configured directly inside the Web UI Settings (plus an offline template fallback).

## 1-Command VPS Install (via GitHub)
1. Upload all files from this folder to a new GitHub repo (e.g. `https://github.com/Xtya01/lumio-2d-studio`).
2. SSH into your Oracle ARM64 VPS and run:
```bash
git clone https://github.com/Xtya01/lumio-2d-studio.git /home/ubuntu/lumio-studio
cd /home/ubuntu/lumio-studio
bash install.sh
```

## Optional: Connect `studio.urp.pp.ua` via Nginx + HTTPS
Create `/etc/nginx/sites-available/lumio-studio`:
```nginx
server {
    listen 80;
    server_name studio.urp.pp.ua;

    client_max_body_size 200M;

    location / {
        proxy_pass http://127.0.0.1:7890;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 600s;
    }
}
```
Enable & secure with SSL:
```bash
sudo ln -sf /etc/nginx/sites-available/lumio-studio /etc/nginx/sites-enabled/lumio-studio
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d studio.urp.pp.ua
```

## Useful Commands
```bash
sudo systemctl status lumio-studio
journalctl -u lumio-studio -f
sudo systemctl restart lumio-studio
```
