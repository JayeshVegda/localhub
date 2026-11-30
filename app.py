import os
import glob
import socket
import subprocess
import shutil
import json
import time
import asyncio
import contextlib
import threading
import sqlite3
import urllib.request
import urllib.error
from pathlib import Path
from typing import Dict, Any, List, Optional
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI, HTTPException, Request, Query, Body
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
SERVICES_CONFIG_PATH = BASE_DIR / "services.json"
STATIC_DIR = BASE_DIR / "static"
BACKUPS_DIR = Path("/home/arch/project/backups")
USER_SYSTEMD_DIR = Path("/home/arch/.config/systemd/user")

SYSTEMD_PROPERTIES = "Id,ActiveState,SubState,MainPID,MemoryCurrent,ActiveEnterTimestampMonotonic,NRestarts,UnitFileState,FragmentPath,WorkingDirectory"

app = FastAPI(title="LocalHub Workstation Control Panel", version="3.0.0")

# --- Local-only protection -------------------------------------------------
_ALLOWED_HOSTS = {"127.0.0.1", "localhost", "[::1]", "100.66.74.78", "arch"}

def _host_header_is_local(host_header: str) -> bool:
    host = host_header.strip().lower()
    if host.startswith("["):
        host = host.split("]")[0] + "]"
    elif ":" in host:
        maybe_port = host.rsplit(":", 1)[-1]
        if maybe_port.isdigit():
            host = host.rsplit(":", 1)[0]
    return host in _ALLOWED_HOSTS or host.endswith(".ts.net") or host.startswith("100.")

@app.middleware("http")
async def reject_non_local_hosts(request: Request, call_next):
    host = request.headers.get("host", "")
    if not _host_header_is_local(host):
        return JSONResponse(status_code=403, content={"detail": "LocalHub is local-only"})
    return await call_next(request)

# --- Service registry -------------------------------------------------------
_services_cache: List[Dict[str, Any]] = []
_config_mtime: float = 0.0
_config_lock = threading.Lock()

def load_services() -> List[Dict[str, Any]]:
    global _services_cache, _config_mtime
    try:
        mtime = SERVICES_CONFIG_PATH.stat().st_mtime
    except OSError:
        return _services_cache
    with _config_lock:
        if mtime != _config_mtime:
            try:
                with open(SERVICES_CONFIG_PATH, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, list) and data:
                    _services_cache = data
                    _config_mtime = mtime
            except (OSError, json.JSONDecodeError):
                pass
    return _services_cache

def find_service(service_id: str) -> Optional[Dict[str, Any]]:
    return next((s for s in load_services() if s["id"] == service_id), None)

def get_port_conflicts(services: List[Dict[str, Any]]) -> Dict[int, List[str]]:
    """Map port -> list of service IDs that use this port."""
    port_map: Dict[int, List[str]] = {}
    for s in services:
        p = s.get("port")
        if p and isinstance(p, int):
            port_map.setdefault(p, []).append(s["id"])
    return {port: ids for port, ids in port_map.items() if len(ids) > 1}

# --- Systemd helpers --------------------------------------------------------

def _parse_show_blocks(output: str) -> Dict[str, Dict[str, str]]:
    units: Dict[str, Dict[str, str]] = {}
    current: Dict[str, str] = {}
    for line in output.splitlines():
        if not line.strip():
            if current.get("Id"):
                units[current["Id"]] = current
            current = {}
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            current[k.strip()] = v.strip()
    if current.get("Id"):
        units[current["Id"]] = current
    return units

def get_all_systemd_info() -> Dict[str, Dict[str, Any]]:
    services = load_services()
    result: Dict[str, Dict[str, Any]] = {}
    for scope in ("user", "system"):
        units = [s["unit"] for s in services if s["scope"] == scope]
        if not units:
            continue
        cmd = ["systemctl"]
        if scope == "user":
            cmd.append("--user")
        try:
            res = subprocess.run(
                cmd + ["show", *units, f"--property={SYSTEMD_PROPERTIES}"],
                capture_output=True, text=True, timeout=4
            )
            blocks = _parse_show_blocks(res.stdout)
        except Exception:
            blocks = {}

        for s in services:
            if s["scope"] != scope:
                continue
            props = blocks.get(s["unit"], {})
            active = props.get("ActiveState", "unknown")
            raw_mem = props.get("MemoryCurrent", "")
            memory_mb = None
            if raw_mem.isdigit() and 0 < int(raw_mem) < 18446744073709551615:
                memory_mb = round(int(raw_mem) / (1024 * 1024), 1)
            pid_raw = props.get("MainPID", "0")
            pid = int(pid_raw) if pid_raw.isdigit() and int(pid_raw) > 0 else None
            
            uptime_s = None
            mono_raw = props.get("ActiveEnterTimestampMonotonic", "0")
            if active == "active" and mono_raw.isdigit() and int(mono_raw) > 0:
                uptime_s = max(0, time.monotonic() - int(mono_raw) / 1e6)
            
            unit_file_state = props.get("UnitFileState", "unknown")
            fragment_path = props.get("FragmentPath", "")
            working_dir = props.get("WorkingDirectory", "")

            result[s["unit"]] = {
                "is_active": active == "active",
                "status_str": active,
                "sub_state": props.get("SubState", ""),
                "pid": pid,
                "memory_mb": memory_mb,
                "uptime_s": round(uptime_s) if uptime_s is not None else None,
                "restarts": int(props["NRestarts"]) if props.get("NRestarts", "").isdigit() else 0,
                "unit_file_state": unit_file_state,
                "fragment_path": fragment_path,
                "working_dir": working_dir
            }
    return result

def is_socket_open(port: int, host: str = "127.0.0.1", timeout: float = 0.25) -> bool:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(timeout)
            return s.connect_ex((host, port)) == 0
    except Exception:
        return False

def probe_sockets(services: List[Dict[str, Any]]) -> Dict[int, bool]:
    ports = [s["port"] for s in services if s.get("port")]
    with ThreadPoolExecutor(max_workers=min(len(ports) or 1, 16)) as pool:
        results = list(pool.map(is_socket_open, ports))
    return dict(zip(ports, results))

# --- Hardware stats ----------------------------------------------------------

# Non-blocking CPU calculation via /proc/stat
_last_cpu_time = 0.0
_last_cpu_idle = 0.0
_last_cpu_total = 0.0
_last_cpu_usage = 0.0

def get_cpu_stats() -> Dict[str, Any]:
    global _last_cpu_time, _last_cpu_idle, _last_cpu_total, _last_cpu_usage
    cores = os.cpu_count() or 16
    load_avg = [0.0, 0.0, 0.0]
    try:
        with open("/proc/loadavg", "r") as f:
            parts = f.readline().split()
            load_avg = [round(float(x), 2) for x in parts[:3]]
    except Exception:
        pass

    now = time.monotonic()
    try:
        with open("/proc/stat", "r") as f:
            fields = [float(x) for x in f.readline().split()[1:8]]
        idle = fields[3] + fields[4]
        total = sum(fields)

        if _last_cpu_total > 0 and (now - _last_cpu_time) >= 0.4:
            idle_delta = idle - _last_cpu_idle
            total_delta = total - _last_cpu_total
            if total_delta > 0:
                _last_cpu_usage = round(100.0 * (1.0 - idle_delta / total_delta), 1)
                _last_cpu_idle = idle
                _last_cpu_total = total
                _last_cpu_time = now
        elif _last_cpu_total == 0:
            _last_cpu_idle = idle
            _last_cpu_total = total
            _last_cpu_time = now
    except Exception:
        pass

    return {
        "pct": max(0.0, min(100.0, _last_cpu_usage)),
        "load": load_avg,
        "cores": cores
    }

def get_disk_stats() -> Dict[str, Any]:
    try:
        st = os.statvfs("/")
        total_b = st.f_blocks * st.f_frsize
        free_b = st.f_bavail * st.f_frsize
        used_b = total_b - free_b
        total_gb = round(total_b / (1024 ** 3), 1)
        used_gb = round(used_b / (1024 ** 3), 1)
        free_gb = round(free_b / (1024 ** 3), 1)
        pct = round((used_b / total_b) * 100, 1) if total_b > 0 else 0
        return {
            "total_gb": total_gb,
            "used_gb": used_gb,
            "free_gb": free_gb,
            "pct": pct
        }
    except Exception:
        return {"total_gb": 0, "used_gb": 0, "free_gb": 0, "pct": 0}

def get_nvidia_smi_cmd() -> Optional[str]:
    for path in ["/usr/bin/nvidia-smi", "/opt/cuda/bin/nvidia-smi"]:
        if os.path.exists(path) and os.access(path, os.X_OK):
            return path
    return shutil.which("nvidia-smi")

def get_gpu_stats() -> Optional[Dict[str, Any]]:
    smi = get_nvidia_smi_cmd()
    if not smi:
        return None
    try:
        res = subprocess.run(
            [smi, "--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu",
             "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=2.5
        )
        if res.returncode == 0 and res.stdout.strip():
            parts = [p.strip() for p in res.stdout.strip().splitlines()[0].split(",")]
            if len(parts) >= 5:
                used, total = float(parts[1]), float(parts[2])
                pct = round((used / total) * 100, 1) if total > 0 else 0
                return {
                    "name": parts[0],
                    "memory_used_mb": int(used),
                    "memory_total_mb": int(total),
                    "memory_pct": pct,
                    "utilization_pct": int(parts[3]),
                    "temp_c": int(parts[4])
                }
    except Exception:
        pass
    return None

def get_gpu_process_vram() -> Dict[int, int]:
    smi = get_nvidia_smi_cmd()
    if not smi:
        return {}
    try:
        res = subprocess.run(
            [smi, "--query-compute-apps=pid,used_memory", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=2.5
        )
        if res.returncode != 0:
            return {}
        out: Dict[int, int] = {}
        for line in res.stdout.strip().splitlines():
            parts = [p.strip() for p in line.split(",")]
            if len(parts) == 2 and parts[0].isdigit():
                vram = parts[1].rstrip(" MiB").strip()
                if vram.isdigit():
                    out[int(parts[0])] = int(vram)
        return out
    except Exception:
        return {}

def get_ram_stats() -> Dict[str, Any]:
    ram = {"used_gb": 0, "total_gb": 0, "pct": 0}
    try:
        mem: Dict[str, int] = {}
        with open("/proc/meminfo", "r") as f:
            for line in f:
                parts = line.split(":", 1)
                if len(parts) == 2:
                    mem[parts[0].strip()] = int(parts[1].split()[0])
        total_kb = mem.get("MemTotal", 0)
        used_kb = total_kb - mem.get("MemAvailable", 0)
        if total_kb > 0:
            ram = {
                "used_gb": round(used_kb / (1024 * 1024), 1),
                "total_gb": round(total_kb / (1024 * 1024), 1),
                "pct": round((used_kb / total_kb) * 100, 1)
            }
    except Exception:
        pass
    return ram

def get_tailscale_stats() -> Dict[str, Any]:
    try:
        res = subprocess.run(
            ["tailscale", "status", "--json"],
            capture_output=True, text=True, timeout=2.0
        )
        if res.returncode == 0 and res.stdout.strip():
            data = json.loads(res.stdout)
            self_node = data.get("Self", {})
            ips = self_node.get("TailscaleIPs", [])
            ipv4 = next((ip for ip in ips if "." in ip), None)
            peers = []
            for p in data.get("Peer", {}).values():
                p_ips = p.get("TailscaleIPs", [])
                p_ipv4 = next((ip for ip in p_ips if "." in ip), "")
                peers.append({
                    "name": p.get("HostName", ""),
                    "ip": p_ipv4,
                    "os": p.get("OS", ""),
                    "online": bool(p.get("Online", False))
                })
            return {
                "active": bool(self_node.get("Online", False) and ipv4),
                "ip": ipv4,
                "hostname": self_node.get("HostName", "arch"),
                "peers": peers
            }
    except Exception:
        pass
    return {"active": False, "ip": None, "hostname": None, "peers": []}

def get_thermal_stats() -> Dict[str, Any]:
    cpu_temp = None
    cpu_fan = None
    gpu_fan = None
    try:
        for path in glob.glob("/sys/class/hwmon/hwmon*"):
            name_file = os.path.join(path, "name")
            if not os.path.exists(name_file):
                continue
            with open(name_file) as f:
                name = f.read().strip()
            if "k10temp" in name and cpu_temp is None:
                tpath = os.path.join(path, "temp1_input")
                if os.path.exists(tpath):
                    with open(tpath) as f:
                        cpu_temp = round(int(f.read().strip()) / 1000.0, 1)
            elif "acpitz" in name and cpu_temp is None:
                tpath = os.path.join(path, "temp1_input")
                if os.path.exists(tpath):
                    with open(tpath) as f:
                        cpu_temp = round(int(f.read().strip()) / 1000.0, 1)
            if "asus" in name:
                f1 = os.path.join(path, "fan1_input")
                f2 = os.path.join(path, "fan2_input")
                if os.path.exists(f1):
                    with open(f1) as f:
                        cpu_fan = int(f.read().strip())
                if os.path.exists(f2):
                    with open(f2) as f:
                        gpu_fan = int(f.read().strip())
    except Exception:
        pass
    return {
        "cpu_temp_c": cpu_temp,
        "cpu_fan_rpm": cpu_fan,
        "gpu_fan_rpm": gpu_fan
    }

# --- Database & Backup Helpers ----------------------------------------------

def discover_service_databases(working_dir_str: str) -> List[Dict[str, Any]]:
    """Scan working directory for SQLite databases and PocketBase directories."""
    if not working_dir_str:
        return []
    workdir = Path(working_dir_str)
    if not workdir.exists() or not workdir.is_dir():
        return []
    
    databases: List[Dict[str, Any]] = []
    try:
        for p in workdir.rglob("*.db"):
            s_path = str(p)
            if "node_modules" in s_path or ".git" in s_path or ".venv" in s_path or "cache" in s_path:
                continue
            try:
                st = p.stat()
                databases.append({
                    "path": s_path,
                    "name": p.name,
                    "size_mb": round(st.st_size / (1024 * 1024), 2),
                    "mtime": st.st_mtime
                })
            except OSError:
                pass
    except Exception:
        pass
    return databases

def execute_safe_sqlite_backup(source_db_path: str, backup_dest_path: Path) -> Dict[str, Any]:
    """Perform safe WAL-checkpointed SQLite backup into target path."""
    backup_dest_path.parent.mkdir(parents=True, exist_ok=True)
    src_path = Path(source_db_path)
    if not src_path.exists():
        raise FileNotFoundError(f"Database not found: {source_db_path}")

    # Connect read-only URI to not lock active transactions
    src_conn = sqlite3.connect(f"file:{src_path}?mode=ro", uri=True)
    dst_conn = sqlite3.connect(str(backup_dest_path))
    try:
        with dst_conn:
            src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    st = backup_dest_path.stat()
    return {
        "filename": backup_dest_path.name,
        "path": str(backup_dest_path),
        "size_mb": round(st.st_size / (1024 * 1024), 2),
        "created_at": time.time()
    }

# --- API routes -------------------------------------------------------------

@app.get("/api/status")
def api_status():
    services = load_services()
    if not services:
        return {
            "system": {
                "cpu": get_cpu_stats(),
                "ram": get_ram_stats(),
                "gpu": get_gpu_stats(),
                "disk": get_disk_stats(),
                "tailscale": get_tailscale_stats(),
                "thermals": get_thermal_stats()
            },
            "services": [],
            "categories": []
        }

    conflicts = get_port_conflicts(services)

    with ThreadPoolExecutor(max_workers=6) as pool:
        systemd_future = pool.submit(get_all_systemd_info)
        sockets_future = pool.submit(probe_sockets, services)
        gpu_future = pool.submit(get_gpu_stats)
        gpu_proc_future = pool.submit(get_gpu_process_vram)
        ts_future = pool.submit(get_tailscale_stats)
        thermal_future = pool.submit(get_thermal_stats)

        systemd_info = systemd_future.result()
        sockets = sockets_future.result()
        gpu = gpu_future.result()
        gpu_procs = gpu_proc_future.result()
        tailscale = ts_future.result()
        thermals = thermal_future.result()

    categories = sorted(list({s["category"] for s in services if s.get("category")}))

    services_status = []
    for cfg in services:
        unit_name = cfg["unit"]
        info = systemd_info.get(unit_name, {
            "is_active": False, "status_str": "unknown", "sub_state": "",
            "pid": None, "memory_mb": None, "uptime_s": None, "restarts": 0,
            "unit_file_state": "unknown", "fragment_path": "", "working_dir": ""
        })
        port = cfg.get("port")
        socket_open = sockets.get(port, False) if port else False
        vram_mb = gpu_procs.get(info["pid"]) if info["pid"] else None

        port_conflict = port in conflicts
        conflicting_ids = conflicts.get(port, []) if port_conflict else []

        services_status.append({
            **cfg,
            "is_running": info["is_active"] or socket_open,
            "socket_open": socket_open,
            "systemd_active": info["is_active"],
            "status_str": info["status_str"],
            "sub_state": info["sub_state"],
            "pid": info["pid"],
            "memory_mb": info["memory_mb"],
            "uptime_s": info["uptime_s"],
            "restarts": info["restarts"],
            "vram_mb": vram_mb,
            "unit_file_state": info["unit_file_state"],
            "fragment_path": info["fragment_path"],
            "working_dir": info["working_dir"],
            "port_conflict": port_conflict,
            "conflicting_ids": conflicting_ids
        })

    return {
        "system": {
            "cpu": get_cpu_stats(),
            "ram": get_ram_stats(),
            "gpu": gpu,
            "disk": get_disk_stats(),
            "tailscale": tailscale,
            "thermals": thermals
        },
        "services": services_status,
        "categories": categories
    }

@app.post("/api/service/{service_id}/autostart")
def toggle_autostart(service_id: str, enabled: bool = Query(...)):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    subcmd = "enable" if enabled else "disable"
    cmd = ["systemctl"]
    if service["scope"] == "user":
        cmd.append("--user")
    cmd.extend([subcmd, service["unit"]])

    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
        if res.returncode != 0:
            return JSONResponse(status_code=500, content={"success": False, "error": res.stderr.strip()})
        return {
            "success": True,
            "enabled": enabled,
            "message": f"{service['name']} autostart {'enabled' if enabled else 'disabled'}"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/service/{service_id}/backup")
def create_service_backup(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    data = get_service_data(service_id)
    databases = data.get("databases", [])
    if not databases:
        return JSONResponse(status_code=400, content={"success": False, "error": "No database files discovered for this service."})

    timestamp = time.strftime("%Y%m%d_%H%M%S")
    created_backups = []

    for db in databases:
        src = db["path"]
        orig_name = Path(src).stem
        dest = BACKUPS_DIR / service_id / f"{orig_name}_{timestamp}.bak"
        try:
            info = execute_safe_sqlite_backup(src, dest)
            created_backups.append(info)
        except Exception as e:
            return JSONResponse(status_code=500, content={"success": False, "error": f"Backup failed for {src}: {e}"})

    return {
        "success": True,
        "message": f"Successfully backed up {len(created_backups)} database(s)",
        "backups": created_backups
    }

@app.post("/api/service/{service_id}/{action}")
def service_action(service_id: str, action: str):
    if action not in ("start", "stop", "restart"):
        raise HTTPException(status_code=404, detail="Unknown action")
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    cmd = ["systemctl"]
    if service["scope"] == "user":
        cmd.append("--user")
    cmd.extend([action, service["unit"]])

    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if res.returncode != 0:
            return JSONResponse(status_code=500, content={"success": False, "error": res.stderr.strip()})
        past = {"start": "started", "stop": "stopped", "restart": "restarted"}[action]
        return {"success": True, "message": f"{service['name']} {past}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/service/{service_id}/config")
def get_service_config(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    unit_name = service["unit"]
    cmd = ["systemctl"]
    if service["scope"] == "user":
        cmd.append("--user")
    cmd.extend(["cat", unit_name])

    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        content = res.stdout if res.returncode == 0 else ""
        
        # Determine actual file path
        path_hint = USER_SYSTEMD_DIR / unit_name if service["scope"] == "user" else Path(f"/etc/systemd/system/{unit_name}")
        if content.startswith("#"):
            first_line = content.splitlines()[0]
            if first_line.startswith("# ") and "/" in first_line:
                path_hint = Path(first_line.split("# ", 1)[1].strip())

        return {
            "service_id": service_id,
            "name": service["name"],
            "unit": unit_name,
            "scope": service["scope"],
            "path": str(path_hint),
            "content": content
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/service/{service_id}/config")
def save_service_config(service_id: str, payload: Dict[str, str] = Body(...)):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    new_content = payload.get("content", "").strip()
    if not new_content:
        raise HTTPException(status_code=400, detail="Configuration content cannot be empty")

    unit_name = service["unit"]
    target_path = USER_SYSTEMD_DIR / unit_name
    if service["scope"] != "user":
        raise HTTPException(status_code=400, detail="Only user-scoped units can be directly modified via LocalHub")

    try:
        # Create backup copy first
        if target_path.exists():
            bak_path = target_path.with_suffix(f".service.bak.{int(time.time())}")
            shutil.copy2(target_path, bak_path)

        with open(target_path, "w", encoding="utf-8") as f:
            f.write(new_content + "\n")

        # Reload systemd
        subprocess.run(["systemctl", "--user", "daemon-reload"], capture_output=True, text=True, timeout=5)

        return {
            "success": True,
            "message": f"Unit {unit_name} saved and systemd daemon reloaded successfully"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/service/{service_id}/data")
def get_service_data(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    unit_name = service["unit"]
    cmd = ["systemctl"]
    if service["scope"] == "user":
        cmd.append("--user")
    cmd.extend(["show", unit_name, "--property=WorkingDirectory,ExecStart"])

    working_dir = ""
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=3)
        for line in res.stdout.splitlines():
            if line.startswith("WorkingDirectory="):
                working_dir = line.split("=", 1)[1].strip()
    except Exception:
        pass

    databases = discover_service_databases(working_dir)

    # Find existing backups for this service
    service_backup_dir = BACKUPS_DIR / service_id
    backups: List[Dict[str, Any]] = []
    if service_backup_dir.exists():
        for p in service_backup_dir.glob("*.bak"):
            try:
                st = p.stat()
                backups.append({
                    "filename": p.name,
                    "path": str(p),
                    "size_mb": round(st.st_size / (1024 * 1024), 2),
                    "timestamp": st.st_mtime
                })
            except OSError:
                pass
    backups.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "service_id": service_id,
        "working_dir": working_dir,
        "databases": databases,
        "backups": backups
    }

@app.post("/api/service/{service_id}/backup")
def create_service_backup(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    data = get_service_data(service_id)
    databases = data.get("databases", [])
    if not databases:
        return JSONResponse(status_code=400, content={"success": False, "error": "No database files discovered for this service."})

    timestamp = time.strftime("%Y%m%d_%H%M%S")
    created_backups = []

    for db in databases:
        src = db["path"]
        orig_name = Path(src).stem
        dest = BACKUPS_DIR / service_id / f"{orig_name}_{timestamp}.bak"
        try:
            info = execute_safe_sqlite_backup(src, dest)
            created_backups.append(info)
        except Exception as e:
            return JSONResponse(status_code=500, content={"success": False, "error": f"Backup failed for {src}: {e}"})

    return {
        "success": True,
        "message": f"Successfully backed up {len(created_backups)} database(s)",
        "backups": created_backups
    }

@app.get("/api/backups")
def list_all_backups():
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
    all_backups: List[Dict[str, Any]] = []
    total_size_mb = 0.0

    for p in BACKUPS_DIR.rglob("*.bak"):
        try:
            st = p.stat()
            size = round(st.st_size / (1024 * 1024), 2)
            total_size_mb += size
            service_id = p.parent.name if p.parent != BACKUPS_DIR else "general"
            all_backups.append({
                "service_id": service_id,
                "filename": p.name,
                "path": str(p),
                "size_mb": size,
                "timestamp": st.st_mtime
            })
        except OSError:
            pass

    all_backups.sort(key=lambda x: x["timestamp"], reverse=True)
    return {
        "total_backups": len(all_backups),
        "total_size_mb": round(total_size_mb, 2),
        "backups": all_backups
    }

@app.post("/api/backups/all")
def backup_all_databases():
    services = load_services()
    results = []
    for s in services:
        try:
            data = get_service_data(s["id"])
            if data.get("databases"):
                res = create_service_backup(s["id"])
                results.append({"service_id": s["id"], "name": s["name"], "success": True, "detail": res})
        except Exception as e:
            results.append({"service_id": s["id"], "name": s["name"], "success": False, "error": str(e)})
    return {"success": True, "results": results}

@app.get("/api/service/{service_id}/health")
def check_service_health(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    port = service.get("port")
    if not port:
        return {"online": False, "status_code": None, "latency_ms": None, "error": "No port defined"}

    url = f"http://127.0.0.1:{port}/"
    start = time.monotonic()
    try:
        headers = {"User-Agent": "LocalHub-Health/3.0"}
        if service_id == "codeman":
            import base64
            auth_header = base64.b64encode(b"admin:codeman2026").decode("utf-8")
            headers["Authorization"] = f"Basic {auth_header}"
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=1.5) as resp:
            latency = round((time.monotonic() - start) * 1000, 1)
            return {
                "online": True,
                "status_code": resp.status,
                "latency_ms": latency
            }
    except urllib.error.HTTPError as e:
        latency = round((time.monotonic() - start) * 1000, 1)
        return {
            "online": True,
            "status_code": e.code,
            "latency_ms": latency
        }
    except Exception as e:
        return {
            "online": False,
            "status_code": None,
            "latency_ms": None,
            "error": str(e)
        }

@app.get("/api/service/{service_id}/logs")
def get_service_logs(service_id: str, lines: int = 80):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    lines = max(1, min(lines, 1000))
    cmd = ["journalctl", "--no-pager", f"-n{lines}"]
    if service["scope"] == "user":
        cmd.append("--user")
    cmd.extend(["-u", service["unit"]])

    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        return {
            "service_id": service_id,
            "name": service["name"],
            "logs": res.stdout or res.stderr or "No logs available."
        }
    except Exception as e:
        return {"service_id": service_id, "name": service["name"], "logs": f"Error fetching logs: {e}"}

@app.get("/api/service/{service_id}/logs/stream")
async def stream_service_logs(service_id: str):
    service = find_service(service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    cmd = ["journalctl", "--no-pager", "-n", "200", "-f"]
    if service["scope"] == "user":
        cmd.insert(1, "--user")
    cmd.extend(["-u", service["unit"]])

    async def event_stream():
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
        )
        try:
            while True:
                line = await proc.stdout.readline()
                if not line:
                    break
                text = line.decode("utf-8", "replace").rstrip("\n")
                yield f"data: {json.dumps({'line': text})}\n\n"
        finally:
            with contextlib.suppress(ProcessLookupError):
                proc.kill()

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )

@app.post("/api/action/stop-all-ai")
def stop_all_ai():
    ai_services = [s for s in load_services() if s["category"] == "AI & Vision" and s["scope"] == "user"]
    results = []
    for s in ai_services:
        try:
            res = subprocess.run(
                ["systemctl", "--user", "stop", s["unit"]],
                capture_output=True, text=True, timeout=10
            )
            results.append({"name": s["name"], "success": res.returncode == 0})
        except Exception as e:
            results.append({"name": s["name"], "success": False, "error": str(e)})
    return {"success": True, "results": results}

@app.post("/api/category/{category_name}/{action}")
def batch_category_action(category_name: str, action: str):
    if action not in ("start", "stop", "restart"):
        raise HTTPException(status_code=400, detail="Invalid action")
    services = [s for s in load_services() if s.get("category") == category_name]
    if not services:
        raise HTTPException(status_code=404, detail="Category not found or empty")

    results = []
    for s in services:
        cmd = ["systemctl"]
        if s["scope"] == "user":
            cmd.append("--user")
        cmd.extend([action, s["unit"]])
        try:
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
            results.append({"id": s["id"], "name": s["name"], "success": res.returncode == 0})
        except Exception as e:
            results.append({"id": s["id"], "name": s["name"], "success": False, "error": str(e)})
    return {"success": True, "category": category_name, "action": action, "results": results}

# --- Static frontend --------------------------------------------------------

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

@app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse)
def index_page():
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return index_file.read_text(encoding="utf-8")
    return "<h1>LocalHub starting...</h1>"

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="127.0.0.1", port=9000, reload=False)
