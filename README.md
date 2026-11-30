# LocalHub — Self-Hosted Systemd Service Command Center

![Python](https://img.shields.io/badge/Python-3.11%2B-blue?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-systemd-FCC624?logo=linux&logoColor=black)
![Local-Only](https://img.shields.io/badge/Security-Localhost%20Only-green)

**LocalHub** is a lightweight, zero-bloat web dashboard and API for managing local `systemd` user & system services, tracking port allocations, and streaming live `journalctl` logs from one place (`http://127.0.0.1:9000`).

Built for Linux developers running local AI stacks (Ollama, ComfyUI), scrapers, databases, and microservices who want one-click **Start / Stop / Restart**, port conflict detection, and real-time log inspection without Docker Desktop or heavy orchestrators.

![LocalHub Dashboard](assets/dashboard.png)

---

## Key Features

- **Unified Systemd Control**: Start, stop, restart, and inspect `systemd` user (`--user`) and system services with live PID, memory usage, uptime, and restart counts.
- **Port Conflict Detection**: Automatically flags duplicate port bindings across your `services.json` registry before they collide.
- **Live Log Streaming**: Inspect `journalctl` output directly in the browser without opening a terminal.
- **Zero-Config Hot Reload**: Edit `services.json` and LocalHub picks up changes immediately via file mtime caching.
- **Local-First Security**: Enforces a strict localhost/Tailscale `Host` header allowlist middleware—never exposed to the public internet by default.

---

## Architecture

```mermaid
flowchart LR
    UI["Web Dashboard (Tailwind + Vanilla JS)"] --> API["FastAPI Server (:9000)"]
    API --> REG["services.json Registry"]
    API --> SYS["systemctl / journalctl"]
    SYS --> SVC["Local Services (Ollama, ComfyUI, APIs...)"]
```

---

## Quick-Start Tutorial

### 1. Clone & Install
```bash
git clone https://github.com/JayeshVegda/localhub.git
cd localhub
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure Your Services
Copy the example registry and add your own `systemd` services:
```bash
cp services.example.json services.json
```

Example entry in `services.json`:
```json
{
  "id": "ollama",
  "name": "Ollama LLM Engine",
  "category": "AI & Vision",
  "unit": "ollama.service",
  "scope": "system",
  "port": 11434,
  "url": "http://127.0.0.1:11434",
  "description": "Local model runner for Llama, Mistral, and Qwen",
  "icon": "terminal"
}
```

### 3. Run LocalHub
```bash
uvicorn app:app --host 127.0.0.1 --port 9000
```
Open **[http://127.0.0.1:9000](http://127.0.0.1:9000)** in your browser.

### 4. (Optional) Run LocalHub as a Systemd User Service
Create `~/.config/systemd/user/localhub.service`:
```ini
[Unit]
Description=LocalHub Workstation Control Panel
After=network.target

[Service]
Type=simple
WorkingDirectory=/path/to/localhub
ExecStart=/path/to/localhub/.venv/bin/uvicorn app:app --host 127.0.0.1 --port 9000
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
```
Enable and start:
```bash
systemctl --user daemon-reload
systemctl --user enable --now localhub.service
```
