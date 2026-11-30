/**
 * LocalHub Workstation Control Panel - Client Application
 * Modular, reactive Single Page Application controller.
 */

/* ─── STATE ─── */
const state = {
  services: [],
  system: null,
  categories: [],
  currentRoute: 'dashboard',
  routeParam: null,
  currentCategory: 'all',
  viewMode: localStorage.getItem('localhub_view') || 'grid',
  searchQuery: '',
  pendingIds: new Set(),
  activeServiceTab: 'overview',
  activeServiceDetail: null,
  logLines: [],
  logFilter: '',
  logSeverity: 'ALL',
  autoScroll: true,
  logSource: null,
  logServiceId: null,
  pollTimer: null,
  POLL_INTERVAL: 2500
};

/* ─── SVG ICONS ─── */
const ICONS = {
  activity:       '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  brain:          '<path d="M9.5 2A2.5 2.5 0 0112 4.5v15a2.5 2.5 0 01-4-2v-1h-1a2 2 0 01-2-2v-1h-1"/><path d="M14.5 2A2.5 2.5 0 0012 4.5v15a2.5 2.5 0 004-2v-1h1a2 2 0 002-2v-1h1"/><path d="M12 12a4 4 0 01-4 4h-1M12 12a4 4 0 004 4h1M12 12V7"/>',
  cookie:         '<path d="M21 12a9 9 0 11-9-9c0 2 2 3 4 3s2 2 2 3c1 1 3 0 3 3z"/><circle cx="8.5" cy="8.5" r="1.5"/><circle cx="11.5" cy="15.5" r="1"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="7.5" cy="13.5" r="1"/>',
  cpu:            '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  database:       '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  'file-text':    '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
  'flask-conical': '<path d="M10 2v7.31L4.15 20.3A1 1 0 005 22h14a1 1 0 00.85-1.7L14 9.31V2"/><path d="M8.5 2h7M7 16h10"/>',
  'message-circle':'<path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/>',
  'refresh-cw':   '<path d="M21 12a9 9 0 01-9 9 9 9 0 01-8-5l-2 1M3 12a9 9 0 019-9 9 9 0 018 5l2-1"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  search:         '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  shield:         '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  sparkles:       '<path d="M12 3l1.9 5.7a2 2 0 001.4 1.4L21 12l-5.7 1.9a2 2 0 00-1.4 1.4L12 21l-1.9-5.7a2 2 0 00-1.4-1.4L3 12l5.7-1.9a2 2 0 001.4-1.4L12 3z"/>',
  terminal:       '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  tv:             '<rect x="2" y="7" width="20" height="15" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>',
  'user-check':   '<path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  users:          '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>',
  wifi:           '<path d="M5 12.55a11 11 0 0114.08 0M1.42 9a16 16 0 0121.16 0M8.53 16.11a6 6 0 016.95 0M12 20h.01"/>',
  harddrive:      '<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/>',
  play:           '<polygon points="5 3 19 12 5 21 5 3"/>',
  square:         '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  external:       '<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  settings:       '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>'
};

function getIcon(name, size = 16) {
  const p = ICONS[name] || ICONS.cpu;
  return `<svg width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">${p}</svg>`;
}

/* ─── UTILITIES ─── */
function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function fmtUptime(s) {
  if (s == null) return '--';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
}

function getServiceUrl(s) {
  if (!s || !s.url) return '#';
  try {
    const parsed = new URL(s.url);
    if (window.location.hostname && window.location.hostname !== '127.0.0.1' && window.location.hostname !== 'localhost') {
      parsed.hostname = window.location.hostname;
    }
    return parsed.toString();
  } catch {
    return s.url;
  }
}

function copyClip(text, message = 'Copied') {
  navigator.clipboard.writeText(text).then(() => showToast(message)).catch(() => {});
}

function showToast(msg, ok = true) {
  const box = document.getElementById('toast-box');
  if (!box) return;
  const pill = document.createElement('div');
  pill.className = 'toast-pill';
  pill.style.borderColor = ok ? 'var(--accent-emerald-border)' : 'var(--accent-rose-border)';
  pill.innerHTML = `
    <span style="color: ${ok ? 'var(--accent-emerald)' : 'var(--accent-rose)'}; font-weight: bold;">${ok ? '✓' : '✕'}</span>
    <span>${esc(msg)}</span>
  `;
  box.appendChild(pill);
  requestAnimationFrame(() => pill.classList.add('show'));
  setTimeout(() => {
    pill.classList.remove('show');
    setTimeout(() => pill.remove(), 250);
  }, 2800);
}

/* ─── ROUTING SYSTEM ─── */
function parseHash() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { route: 'dashboard', param: null };
  const parts = hash.split('/');
  return { route: parts[0] || 'dashboard', param: parts[1] || null };
}

function navigateTo(route, param = null) {
  const newHash = param ? `#/${route}/${param}` : `#/${route}`;
  if (window.location.hash === newHash) {
    handleRouteChange();
  } else {
    window.location.hash = newHash;
  }
}

function handleRouteChange() {
  const { route, param } = parseHash();
  state.currentRoute = route;
  state.routeParam = param;

  // Update sidebar active link
  document.querySelectorAll('.nav-link').forEach(link => {
    const target = link.dataset.route;
    link.classList.toggle('active', target === route);
  });

  // Render current view
  renderView();
}

window.addEventListener('hashchange', handleRouteChange);

/* ─── API ACTIONS ─── */
async function fetchStatus(manual = false) {
  try {
    const res = await fetch('/api/status');
    if (!res.ok) throw new Error('Status API response error');
    const data = await res.json();
    state.system = data.system;
    state.services = data.services || [];
    state.categories = data.categories || [];

    updateVitalsDeck();
    updateSidebarStats();
    renderView();

    if (manual) showToast('Workstation telemetry refreshed');
  } catch (err) {
    console.error('Fetch status error:', err);
  }
}

async function controlService(id, action) {
  state.pendingIds.add(id);
  renderView();
  showToast(`${action.toUpperCase()} ${id}...`);

  try {
    const res = await fetch(`/api/service/${id}/${action}`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message || data.error || `${action} complete`, !!data.success);
    setTimeout(fetchStatus, 500);
    setTimeout(fetchStatus, 1600);
  } catch (err) {
    showToast(`Action failed: ${err.message}`, false);
  } finally {
    state.pendingIds.delete(id);
    renderView();
  }
}

async function toggleAutostart(id, enable) {
  showToast(`${enable ? 'Enabling' : 'Disabling'} autostart for ${id}...`);
  try {
    const res = await fetch(`/api/service/${id}/autostart?enabled=${enable}`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Autostart updated', !!data.success);
    fetchStatus();
  } catch (err) {
    showToast(`Failed to update autostart: ${err.message}`, false);
  }
}

async function stopAllAI() {
  if (!confirm('Unload GPU-heavy AI models (ComfyUI, FaceFusion, FaceSwap) to release 6GB VRAM?')) return;
  try {
    showToast('Stopping GPU AI services...');
    await fetch('/api/action/stop-all-ai', { method: 'POST' });
    showToast('AI models stopped — VRAM freed');
    setTimeout(fetchStatus, 800);
  } catch (err) {
    showToast('Failed to unload AI models', false);
  }
}

async function batchCategoryAction(cat, action) {
  if (!confirm(`${action.toUpperCase()} all services in "${cat}"?`)) return;
  showToast(`${action.toUpperCase()} ${cat}...`);
  try {
    const res = await fetch(`/api/category/${encodeURIComponent(cat)}/${action}`, { method: 'POST' });
    const data = await res.json();
    showToast(`${cat} ${action} complete`, !!data.success);
    setTimeout(fetchStatus, 800);
  } catch (err) {
    showToast(`Batch action failed: ${err.message}`, false);
  }
}

/* ─── HARDWARE VITALS RENDERING ─── */
function updateVitalsDeck() {
  const vitalsEl = document.getElementById('vitals-deck');
  if (!vitalsEl || !state.system) return;

  const { cpu, ram, gpu, disk, thermals, tailscale } = state.system;
  const cpuPct = cpu?.pct || 0;
  const ramPct = ram?.pct || 0;
  const vramPct = gpu?.memory_pct || 0;
  const diskPct = disk?.pct || 0;

  vitalsEl.innerHTML = `
    <!-- CPU -->
    <div class="vital-pill" title="Ryzen 7 6800H (16 Threads)\nLoad 1m: ${cpu?.load?.[0] || '--'} | 5m: ${cpu?.load?.[1] || '--'}">
      <span class="vital-label">CPU</span>
      <span class="vital-val tabular-nums">${cpuPct}%</span>
      <div class="vital-prog-mini"><div class="vital-prog-fill" style="width:${cpuPct}%; background:${cpuPct > 80 ? 'var(--accent-rose)' : 'var(--accent-sky)'};"></div></div>
    </div>

    <!-- RAM -->
    <div class="vital-pill" title="DDR5 16GB Memory\nUsed: ${ram?.used_gb || '--'} / ${ram?.total_gb || '--'} GB">
      <span class="vital-label">RAM</span>
      <span class="vital-val tabular-nums">${ram?.used_gb || '--'}G</span>
      <div class="vital-prog-mini"><div class="vital-prog-fill" style="width:${ramPct}%; background:${ramPct > 85 ? 'var(--accent-rose)' : 'var(--accent-emerald)'};"></div></div>
    </div>

    <!-- VRAM -->
    <div class="vital-pill" title="NVIDIA RTX 3060 Mobile (6GB VRAM)\nTemp: ${gpu?.temp_c || '--'}°C | GPU Util: ${gpu?.utilization_pct || 0}%">
      <span class="vital-label">VRAM</span>
      <span class="vital-val tabular-nums">${gpu ? (gpu.memory_used_mb / 1024).toFixed(1) + 'G' : '--'}</span>
      <div class="vital-prog-mini"><div class="vital-prog-fill" style="width:${vramPct}%; background:${vramPct > 85 ? 'var(--accent-rose)' : vramPct > 60 ? 'var(--accent-amber)' : 'var(--accent-emerald)'};"></div></div>
    </div>

    <!-- DISK -->
    <div class="vital-pill" title="Root Filesystem (/)\nTotal: ${disk?.total_gb || '--'}G | Free: ${disk?.free_gb || '--'}G" style="${diskPct > 85 ? 'border-color:var(--accent-amber-border);' : ''}">
      <span class="vital-label">SSD</span>
      <span class="vital-val tabular-nums" style="${diskPct > 85 ? 'color:var(--accent-amber);' : ''}">${disk?.free_gb || '--'}G free</span>
      <div class="vital-prog-mini"><div class="vital-prog-fill" style="width:${diskPct}%; background:${diskPct > 88 ? 'var(--accent-rose)' : diskPct > 80 ? 'var(--accent-amber)' : 'var(--accent-sky)'};"></div></div>
    </div>

    <!-- THERMALS -->
    <div class="vital-pill" title="Thermals: CPU ${thermals?.cpu_temp_c || '--'}°C, GPU ${gpu?.temp_c || '--'}°C\nFans: CPU ${thermals?.cpu_fan_rpm || 0} RPM, GPU ${thermals?.gpu_fan_rpm || 0} RPM">
      <span class="vital-label">HEAT</span>
      <span class="vital-val tabular-nums" style="color:${(thermals?.cpu_temp_c || 0) > 80 ? 'var(--accent-rose)' : 'var(--text-primary)'};">${thermals?.cpu_temp_c || '--'}°C</span>
    </div>

    <!-- TAILSCALE -->
    <div class="vital-pill" onclick="copyClip('${tailscale?.ip || ''}', 'Copied Tailscale IP')" style="cursor:pointer;" title="Tailscale IP: ${tailscale?.ip || '--'}\nClick to copy IP">
      <span class="vital-label">TS</span>
      <span class="vital-val" style="color:${tailscale?.active ? 'var(--accent-emerald)' : 'var(--text-muted)'};">${tailscale?.active ? '100.66' : 'Off'}</span>
    </div>
  `;
}

function updateSidebarStats() {
  const activeCount = state.services.filter(s => s.is_running && s.status_str !== 'failed').length;
  const totalCount = state.services.length;

  const countPill = document.getElementById('sidebar-services-count');
  if (countPill) countPill.textContent = `${activeCount}/${totalCount}`;

  const fleetStat = document.getElementById('sidebar-fleet-stat');
  if (fleetStat) fleetStat.textContent = `${activeCount} running`;

  const conflictCount = state.services.filter(s => s.port_conflict).length;
  const conflictEl = document.getElementById('sidebar-conflicts-stat');
  if (conflictEl) {
    if (conflictCount > 0) {
      conflictEl.textContent = `${conflictCount / 2} Port Clashes ⚠️`;
      conflictEl.style.color = 'var(--accent-amber)';
    } else {
      conflictEl.textContent = 'All Ports Clean';
      conflictEl.style.color = 'var(--accent-emerald)';
    }
  }
}

/* ─── ROUTE VIEW DISPATCHER ─── */
function renderView() {
  const container = document.getElementById('view-container');
  if (!container) return;

  const titleEl = document.getElementById('topbar-page-title');

  switch (state.currentRoute) {
    case 'dashboard':
      if (titleEl) titleEl.textContent = 'Operational Fleet Dashboard';
      renderDashboard(container);
      break;
    case 'services':
      if (titleEl) titleEl.textContent = 'Services Fleet Directory';
      renderServicesFleet(container);
      break;
    case 'service':
      if (titleEl) titleEl.textContent = 'Service Management Workspace';
      renderDedicatedServiceWorkspace(container, state.routeParam);
      break;
    case 'autostart':
      if (titleEl) titleEl.textContent = 'Boot & Login Autostart Manager';
      renderAutostartManager(container);
      break;
    case 'backups':
      if (titleEl) titleEl.textContent = 'Database & Snapshot Center';
      renderBackupsManager(container);
      break;
    case 'system':
      if (titleEl) titleEl.textContent = 'System & Hardware Telemetry';
      renderSystemTelemetry(container);
      break;
    case 'logs':
      if (titleEl) titleEl.textContent = 'Workstation Journalctl Console';
      renderLogsConsole(container);
      break;
    default:
      navigateTo('dashboard');
  }
}

/* ─── 1. DASHBOARD VIEW ─── */
function renderDashboard(container) {
  const activeList = state.services.filter(s => s.is_running && s.status_str !== 'failed');
  const conflictList = state.services.filter(s => s.port_conflict);

  container.innerHTML = `
    <!-- Port Conflict Alert if present -->
    ${conflictList.length ? `
      <div style="background:var(--accent-amber-subtle); border:1px solid var(--accent-amber-border); border-radius:var(--radius-md); padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="color:var(--accent-amber);">${getIcon('shield', 18)}</span>
          <div>
            <div style="font-weight:600; font-size:12.5px; color:var(--text-primary);">Port Allocation Conflicts Detected</div>
            <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
              ${conflictList.map(s => `<strong>${esc(s.name)}</strong> (:${s.port})`).join(' · ')}
            </div>
          </div>
        </div>
        <button onclick="navigateTo('services')" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:5px 12px; font-size:11px;">Inspect Fleet</button>
      </div>
    ` : ''}

    <!-- Running Fleet Shelf -->
    <section class="active-shelf">
      <div class="shelf-header">
        <div class="shelf-title">
          <span class="status-pip active"></span>
          <span>Running Fleet Active</span>
          <span class="chip active">${activeList.length} Active</span>
        </div>
        <div style="font-size:11px; font-family:var(--font-mono); color:var(--text-muted);">
          Direct Web UI Access &amp; Quick Control
        </div>
      </div>

      <div class="shelf-grid">
        ${activeList.length ? activeList.map(s => {
          const isBusy = state.pendingIds.has(s.id);
          const metrics = [];
          if (s.memory_mb) metrics.push(`${s.memory_mb}MB RAM`);
          if (s.vram_mb) metrics.push(`<span style="color:var(--accent-emerald);">${s.vram_mb}MB GPU</span>`);
          if (s.uptime_s != null) metrics.push(fmtUptime(s.uptime_s));

          return `
            <div class="shelf-tile">
              <div class="shelf-tile-info">
                <div class="shelf-tile-icon">
                  ${getIcon(s.icon, 16)}
                </div>
                <div class="shelf-tile-texts">
                  <div class="shelf-tile-name" onclick="navigateTo('service', '${s.id}')" style="cursor:pointer;" title="Manage ${esc(s.name)}">
                    ${esc(s.name)}
                  </div>
                  <div class="shelf-tile-meta">
                    <span class="port-badge" onclick="copyClip('http://127.0.0.1:${s.port}', 'Copied :${s.port}')">:${s.port}</span>
                    <span>·</span>
                    <span>${metrics.join(' · ') || 'Active'}</span>
                  </div>
                </div>
              </div>

              <div class="shelf-tile-actions">
                <a href="${getServiceUrl(s)}" target="_blank" rel="noopener" class="btn btn-action-primary open" style="padding:4px 8px; font-size:11px;" title="Open Web UI">
                  ↗
                </a>
                <button onclick="controlService('${s.id}', 'restart')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon" style="padding:4px 7px;" title="Restart">
                  ${getIcon('refresh-cw', 12)}
                </button>
                <button onclick="controlService('${s.id}', 'stop')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon stop" style="padding:4px 7px;" title="Stop">
                  ${getIcon('square', 12)}
                </button>
                <button onclick="navigateTo('service', '${s.id}')" class="btn btn-action-icon" style="padding:4px 7px;" title="Open Dedicated Workspace">
                  ${getIcon('settings', 12)}
                </button>
              </div>
            </div>
          `;
        }).join('') : `
          <div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--text-muted); font-size: 12px;">
            All background fleet services are currently idle. Launch services from below or use autostart profiles.
          </div>
        `}
      </div>
    </section>

    <!-- Services Overview Matrix Grouped by Category -->
    <div style="display:flex; flex-direction:column; gap:var(--space-6);">
      ${state.categories.map(cat => {
        const catServices = state.services.filter(s => s.category === cat);
        const activeInCat = catServices.filter(s => s.is_running && s.status_str !== 'failed').length;
        if (!catServices.length) return '';

        return `
          <div class="section-group">
            <div class="section-header-bar">
              <div class="section-heading-text">
                <span>${esc(cat)}</span>
                <span class="chip ${activeInCat ? 'active' : 'stopped'}">${activeInCat}/${catServices.length} Active</span>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                <button onclick="batchCategoryAction('${cat}', 'start')" class="btn" style="background:var(--bg-surface); border:1px solid var(--border); padding:4px 8px; font-size:11px;">Start All</button>
                <button onclick="batchCategoryAction('${cat}', 'stop')" class="btn" style="background:var(--bg-surface); border:1px solid var(--border); padding:4px 8px; font-size:11px;">Stop All</button>
              </div>
            </div>

            <div class="cards-grid">
              ${catServices.map(renderServiceCard).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/* ─── 2. SERVICES FLEET DIRECTORY VIEW ─── */
function renderServicesFleet(container) {
  const q = state.searchQuery.toLowerCase().trim();

  const filtered = state.services.filter(s => {
    const catMatch = state.currentCategory === 'all' || s.category === state.currentCategory;
    const queryMatch = !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      String(s.port).includes(q) ||
      s.unit.toLowerCase().includes(q);
    return catMatch && queryMatch;
  });

  container.innerHTML = `
    <!-- Toolbar -->
    <div class="fleet-toolbar">
      <div class="category-tabs" role="tablist">
        <button onclick="setCategoryFilter('all')" class="btn tab-btn ${state.currentCategory === 'all' ? 'active' : ''}">
          All <span class="tab-count">${state.services.length}</span>
        </button>
        ${state.categories.map(cat => {
          const count = state.services.filter(s => s.category === cat).length;
          return `
            <button onclick="setCategoryFilter('${esc(cat)}')" class="btn tab-btn ${state.currentCategory === cat ? 'active' : ''}">
              ${esc(cat)} <span class="tab-count">${count}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="toolbar-right">
        <div class="search-input-box">
          ${getIcon('search', 14)}
          <input type="text" id="fleet-search-input" value="${esc(state.searchQuery)}" oninput="onSearchInput(this.value)" placeholder="Search name, port, unit..." class="search-input">
          <kbd class="search-kbd">/</kbd>
        </div>

        <div style="display:flex; background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-sm); padding:2px;">
          <button onclick="setViewMode('grid')" class="btn" style="padding:4px 8px; ${state.viewMode === 'grid' ? 'background:var(--bg-card); color:var(--text-primary);' : 'color:var(--text-muted);'}" title="Grid View">
            ${getIcon('activity', 14)}
          </button>
          <button onclick="setViewMode('table')" class="btn" style="padding:4px 8px; ${state.viewMode === 'table' ? 'background:var(--bg-card); color:var(--text-primary);' : 'color:var(--text-muted);'}" title="Dense Table View">
            ${getIcon('database', 14)}
          </button>
        </div>
      </div>
    </div>

    <!-- Fleet Content -->
    ${!filtered.length ? `
      <div style="padding:60px 20px; text-align:center; background:var(--bg-card); border:1px dashed var(--border); border-radius:var(--radius-lg);">
        <div style="color:var(--text-muted); font-size:14px; font-weight:600;">No services match your filter</div>
        <div style="color:var(--text-dim); font-size:12px; margin-top:4px; font-family:var(--font-mono);">Clear search or pick another category</div>
      </div>
    ` : state.viewMode === 'table' ? renderTableView(filtered) : `
      <div class="cards-grid">
        ${filtered.map(renderServiceCard).join('')}
      </div>
    `}
  `;
}

function setCategoryFilter(cat) {
  state.currentCategory = cat;
  renderView();
}

function setViewMode(mode) {
  state.viewMode = mode;
  localStorage.setItem('localhub_view', mode);
  renderView();
}

function onSearchInput(val) {
  state.searchQuery = val;
  renderView();
}

/* Service Card Renderer */
function renderServiceCard(s) {
  const isBusy = state.pendingIds.has(s.id);
  const isFailed = s.status_str === 'failed';
  const isRunning = s.is_running && !isFailed;
  const isBootEnabled = s.unit_file_state === 'enabled';

  const metrics = [];
  if (s.pid) metrics.push(`PID <strong>${s.pid}</strong>`);
  if (s.uptime_s != null && isRunning) metrics.push(`⏱ ${fmtUptime(s.uptime_s)}`);
  if (s.memory_mb && isRunning) metrics.push(`RAM <strong>${s.memory_mb}MB</strong>`);
  if (s.vram_mb && isRunning) metrics.push(`<span style="color:var(--accent-emerald);">GPU <strong>${s.vram_mb}MB</strong></span>`);
  if (s.restarts > 0) metrics.push(`<span style="color:var(--accent-amber);">↻ ${s.restarts}</span>`);

  return `
    <div class="card ${isRunning ? 'is-active' : (isFailed ? 'is-failed' : '')}">
      <div>
        <div class="card-top">
          <div class="card-identity">
            <div class="card-icon-box">
              ${getIcon(s.icon, 18)}
            </div>
            <div class="card-name-row">
              <div class="card-name" onclick="navigateTo('service', '${s.id}')" title="Open ${esc(s.name)} Console">
                ${esc(s.name)}
              </div>
              <div class="card-meta">
                <span class="port-badge" onclick="copyClip('http://127.0.0.1:${s.port}', 'Copied :${s.port}')">:${s.port}</span>
                <span>·</span>
                <span style="cursor:pointer;" onclick="toggleAutostart('${s.id}', ${!isBootEnabled})" title="Toggle boot autostart">
                  Boot: <strong style="color:${isBootEnabled ? 'var(--accent-emerald)' : 'var(--text-muted)'};">${isBootEnabled ? 'ON' : 'OFF'}</strong>
                </span>
                ${s.port_conflict ? `<span class="chip conflict" title="Port :${s.port} shared by multiple services!">⚠️ Clash</span>` : ''}
              </div>
            </div>
          </div>

          <span class="chip ${isRunning ? 'active' : (isFailed ? 'failed' : 'stopped')}">
            <span class="status-pip ${isRunning ? 'active' : (isFailed ? 'failed' : 'stopped')}"></span>
            <span>${isRunning ? 'ACTIVE' : (isFailed ? 'FAILED' : 'STOPPED')}</span>
          </span>
        </div>

        <div class="card-desc" style="margin-top:10px;">${esc(s.description)}</div>

        <div class="card-metrics" style="margin-top:10px;">
          ${metrics.length ? metrics.join(' · ') : 'Service inactive'}
        </div>
      </div>

      <div class="card-actions">
        ${isRunning ? `
          <a href="${getServiceUrl(s)}" target="_blank" rel="noopener" class="btn btn-action-primary open">
            <span>Open UI</span>
            ${getIcon('external', 13)}
          </a>
          <button onclick="controlService('${s.id}', 'restart')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon" title="Restart">
            ${getIcon('refresh-cw', 13)}
          </button>
          <button onclick="controlService('${s.id}', 'stop')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon stop" title="Stop">
            ${getIcon('square', 13)}
          </button>
        ` : `
          <button onclick="controlService('${s.id}', 'start')" ${isBusy ? 'disabled' : ''} class="btn btn-action-primary" style="color:var(--accent-emerald); border-color:var(--accent-emerald-border);">
            ${getIcon('play', 13)}
            <span>Start</span>
          </button>
        `}
        <button onclick="navigateTo('service', '${s.id}')" class="btn btn-action-icon" title="Manage Config & Logs">
          ${getIcon('settings', 13)}
        </button>
      </div>
    </div>
  `;
}

/* Dense Table View */
function renderTableView(services) {
  return `
    <div class="table-panel">
      <div class="table-scroll">
        <table class="dense-table">
          <thead>
            <tr>
              <th style="width:30px;"></th>
              <th>Service Name &amp; Unit</th>
              <th>Port</th>
              <th>Category</th>
              <th>Status</th>
              <th>Boot</th>
              <th>Memory / GPU</th>
              <th>Uptime / PID</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${services.map(s => {
              const isBusy = state.pendingIds.has(s.id);
              const isFailed = s.status_str === 'failed';
              const isRunning = s.is_running && !isFailed;
              const isBootEnabled = s.unit_file_state === 'enabled';

              return `
                <tr>
                  <td>
                    <div style="color:${isRunning ? 'var(--accent-emerald)' : 'var(--text-muted)'};">
                      ${getIcon(s.icon, 16)}
                    </div>
                  </td>
                  <td>
                    <div onclick="navigateTo('service', '${s.id}')" style="font-weight:600; cursor:pointer;" class="card-name">${esc(s.name)}</div>
                    <div style="font-size:10.5px; font-family:var(--font-mono); color:var(--text-muted);">${esc(s.unit)}</div>
                  </td>
                  <td>
                    <span class="port-badge" onclick="copyClip('http://127.0.0.1:${s.port}')">:${s.port}</span>
                    ${s.port_conflict ? `<span class="chip conflict" style="margin-left:4px;">⚠️</span>` : ''}
                  </td>
                  <td style="color:var(--text-secondary);">${esc(s.category)}</td>
                  <td>
                    <span class="chip ${isRunning ? 'active' : (isFailed ? 'failed' : 'stopped')}">
                      <span class="status-pip ${isRunning ? 'active' : (isFailed ? 'failed' : 'stopped')}"></span>
                      <span>${isRunning ? 'ACTIVE' : (isFailed ? 'FAILED' : 'STOPPED')}</span>
                    </span>
                  </td>
                  <td>
                    <button onclick="toggleAutostart('${s.id}', ${!isBootEnabled})" class="chip" style="cursor:pointer; ${isBootEnabled ? 'background:var(--accent-emerald-subtle); color:var(--accent-emerald); border-color:var(--accent-emerald-border);' : 'background:var(--bg-surface); color:var(--text-muted); border-color:var(--border-subtle);'}">
                      ${isBootEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td class="font-mono">
                    ${isRunning ? `
                      <span>${s.memory_mb ? s.memory_mb + 'MB' : '--'}</span>
                      ${s.vram_mb ? `<span style="color:var(--accent-emerald); margin-left:6px;">${s.vram_mb}MB GPU</span>` : ''}
                    ` : '<span style="color:var(--text-dim);">--</span>'}
                  </td>
                  <td class="font-mono">
                    ${isRunning ? `
                      <span>${fmtUptime(s.uptime_s)}</span>
                      <span style="color:var(--text-dim); margin-left:4px;">#${s.pid || ''}</span>
                    ` : '<span style="color:var(--text-dim);">--</span>'}
                  </td>
                  <td style="text-align:right;">
                    <div style="display:inline-flex; align-items:center; gap:5px;">
                      ${isRunning ? `
                        <a href="${getServiceUrl(s)}" target="_blank" rel="noopener" class="btn btn-action-icon" style="color:var(--accent-sky);" title="Open UI">↗</a>
                        <button onclick="controlService('${s.id}', 'restart')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon" title="Restart">⟳</button>
                        <button onclick="controlService('${s.id}', 'stop')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon stop" title="Stop">■</button>
                      ` : `
                        <button onclick="controlService('${s.id}', 'start')" ${isBusy ? 'disabled' : ''} class="btn btn-action-icon" style="color:var(--accent-emerald);" title="Start">▶</button>
                      `}
                      <button onclick="navigateTo('service', '${s.id}')" class="btn btn-action-icon" title="Console">⚙</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* ─── 3. DEDICATED SERVICE WORKSPACE ─── */
async function renderDedicatedServiceWorkspace(container, serviceId) {
  const service = state.services.find(s => s.id === serviceId);
  if (!service) {
    container.innerHTML = `
      <div style="padding:40px; text-align:center;">
        <div style="font-size:16px; font-weight:600;">Service "${esc(serviceId)}" not found</div>
        <button onclick="navigateTo('dashboard')" class="btn" style="margin-top:16px; background:var(--bg-card); border:1px solid var(--border); padding:6px 14px;">Return to Fleet</button>
      </div>
    `;
    return;
  }

  const isRunning = service.is_running && service.status_str !== 'failed';
  const isBootEnabled = service.unit_file_state === 'enabled';

  container.innerHTML = `
    <div class="service-workspace">
      <!-- Top Action Bar -->
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <button onclick="navigateTo('services')" class="btn" style="color:var(--text-secondary); background:var(--bg-surface); border:1px solid var(--border); padding:5px 12px;">
          ← Back to Fleet
        </button>
        <div style="display:flex; align-items:center; gap:8px;">
          <button onclick="copyClip('${service.unit}', 'Copied unit name')" class="btn" style="background:var(--bg-surface); border:1px solid var(--border); padding:5px 10px; font-family:var(--font-mono); font-size:11px;">
            ${esc(service.unit)}
          </button>
        </div>
      </div>

      <!-- Workspace Header -->
      <div class="workspace-header">
        <div class="workspace-title-block">
          <div class="workspace-icon-large">
            ${getIcon(service.icon, 24)}
          </div>
          <div>
            <div class="workspace-name">${esc(service.name)}</div>
            <div class="workspace-meta-row">
              <span class="port-badge" onclick="copyClip('http://127.0.0.1:${service.port}')">:${service.port}</span>
              <span>·</span>
              <span>${esc(service.category)}</span>
              <span>·</span>
              <span class="chip ${isRunning ? 'active' : 'stopped'}">
                <span class="status-pip ${isRunning ? 'active' : 'stopped'}"></span>
                <span>${isRunning ? 'ACTIVE' : 'STOPPED'}</span>
              </span>
              <span>·</span>
              <span class="chip" style="${isBootEnabled ? 'background:var(--accent-emerald-subtle); color:var(--accent-emerald);' : ''}">
                Autostart: ${isBootEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </div>
        </div>

        <div class="workspace-actions">
          ${isRunning ? `
            <a href="${getServiceUrl(service)}" target="_blank" rel="noopener" class="btn btn-action-primary open" style="padding:7px 14px;">
              <span>Launch Web UI</span>
              ${getIcon('external', 14)}
            </a>
            <button onclick="controlService('${service.id}', 'restart')" class="btn btn-action-icon" style="padding:7px 11px;" title="Restart Unit">
              ${getIcon('refresh-cw', 14)}
            </button>
            <button onclick="controlService('${service.id}', 'stop')" class="btn btn-action-icon stop" style="padding:7px 11px;" title="Stop Service">
              ${getIcon('square', 14)}
            </button>
          ` : `
            <button onclick="controlService('${service.id}', 'start')" class="btn btn-action-primary" style="padding:7px 16px; color:var(--accent-emerald); border-color:var(--accent-emerald-border);">
              ${getIcon('play', 14)}
              <span>Start Service</span>
            </button>
          `}
          <button onclick="toggleAutostart('${service.id}', ${!isBootEnabled})" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:7px 12px;">
            ${isBootEnabled ? 'Disable Autostart' : 'Enable at Login'}
          </button>
        </div>
      </div>

      <!-- Tab Navigation -->
      <div class="workspace-nav-tabs">
        <button onclick="setServiceTab('overview')" class="workspace-tab-btn ${state.activeServiceTab === 'overview' ? 'active' : ''}">
          ${getIcon('activity', 14)} Overview &amp; Health
        </button>
        <button onclick="setServiceTab('config')" class="workspace-tab-btn ${state.activeServiceTab === 'config' ? 'active' : ''}">
          ${getIcon('file-text', 14)} Unit Config (.service)
        </button>
        <button onclick="setServiceTab('logs')" class="workspace-tab-btn ${state.activeServiceTab === 'logs' ? 'active' : ''}">
          ${getIcon('terminal', 14)} Live Journalctl Stream
        </button>
        <button onclick="setServiceTab('data')" class="workspace-tab-btn ${state.activeServiceTab === 'data' ? 'active' : ''}">
          ${getIcon('database', 14)} Databases &amp; Backups
        </button>
      </div>

      <!-- Tab Content Area -->
      <div id="service-tab-content">
        <div style="padding:30px; text-align:center; color:var(--text-muted);">Loading workspace details...</div>
      </div>
    </div>
  `;

  // Load tab content
  loadServiceTab(service);
}

function setServiceTab(tab) {
  state.activeServiceTab = tab;
  renderView();
}

async function loadServiceTab(service) {
  const container = document.getElementById('service-tab-content');
  if (!container) return;

  if (state.activeServiceTab === 'overview') {
    // Health probe
    let healthData = { online: false, status_code: null, latency_ms: null };
    if (service.is_running && service.port) {
      try {
        const hRes = await fetch(`/api/service/${service.id}/health`);
        healthData = await hRes.json();
      } catch {}
    }

    container.innerHTML = `
      <div class="tab-pane">
        <div class="info-grid">
          <div class="info-tile">
            <span class="info-tile-label">Systemd Active State</span>
            <span class="info-tile-val" style="color:${service.is_running ? 'var(--accent-emerald)' : 'var(--text-muted)'};">${service.status_str} (${service.sub_state || 'none'})</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">Process ID (PID)</span>
            <span class="info-tile-val">${service.pid ? '#' + service.pid : 'None (idle)'}</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">Process Uptime</span>
            <span class="info-tile-val">${fmtUptime(service.uptime_s)}</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">RAM Usage</span>
            <span class="info-tile-val">${service.memory_mb ? service.memory_mb + ' MB' : '--'}</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">GPU VRAM Allocated</span>
            <span class="info-tile-val" style="color:var(--accent-emerald);">${service.vram_mb ? service.vram_mb + ' MB' : '0 MB (VRAM Free)'}</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">Restart Count</span>
            <span class="info-tile-val">${service.restarts || 0}</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">TCP Port &amp; Socket</span>
            <span class="info-tile-val">:${service.port} (${service.socket_open ? 'Open' : 'Closed'})</span>
          </div>
          <div class="info-tile">
            <span class="info-tile-label">HTTP Health Probe</span>
            <span class="info-tile-val" style="color:${healthData.online ? 'var(--accent-emerald)' : 'var(--text-muted)'};">
              ${healthData.online ? `${healthData.status_code} OK (${healthData.latency_ms}ms)` : 'Offline'}
            </span>
          </div>
        </div>

        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; display:flex; flex-direction:column; gap:8px;">
          <div style="font-weight:600; font-size:12.5px;">Service Scope &amp; Path Metadata</div>
          <div style="font-size:11.5px; font-family:var(--font-mono); color:var(--text-secondary); line-height:1.6;">
            <div>• Unit Name: <code>${esc(service.unit)}</code> (${service.scope} scope)</div>
            <div>• Fragment Path: <code>${esc(service.fragment_path || 'Pending discovery')}</code></div>
            <div>• Working Directory: <code>${esc(service.working_dir || 'Not specified in unit')}</code></div>
            <div>• Launch URL: <a href="${getServiceUrl(service)}" target="_blank" style="color:var(--accent-sky); text-decoration:underline;">${getServiceUrl(service)}</a></div>
          </div>
        </div>
      </div>
    `;
  } else if (state.activeServiceTab === 'config') {
    container.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted);">Fetching unit configuration file...</div>`;
    try {
      const res = await fetch(`/api/service/${service.id}/config`);
      const cfg = await res.json();

      container.innerHTML = `
        <div class="tab-pane">
          <div class="code-editor-panel">
            <div class="code-editor-toolbar">
              <div style="display:flex; align-items:center; gap:8px; font-family:var(--font-mono); font-size:11px; color:var(--text-muted);">
                <span>File:</span>
                <span style="color:var(--text-primary); font-weight:600;">${esc(cfg.path)}</span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button onclick="copyClip(document.getElementById('unit-editor-textarea').value, 'Unit config copied')" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:4px 10px; font-size:11px;">
                  Copy
                </button>
                <button onclick="saveUnitConfig('${service.id}')" class="btn" style="background:var(--accent-emerald-subtle); border:1px solid var(--accent-emerald-border); color:var(--accent-emerald); padding:4px 12px; font-size:11px; font-weight:600;">
                  Save &amp; Reload Daemon
                </button>
              </div>
            </div>
            <textarea id="unit-editor-textarea" class="code-editor-textarea" spellcheck="false">${esc(cfg.content)}</textarea>
          </div>
          <div style="font-size:11px; color:var(--text-muted);">
            💡 Saving automatically creates a timestamped <code>.bak</code> copy before writing, and executes <code>systemctl --user daemon-reload</code>.
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div style="padding:20px; color:var(--accent-rose);">Failed to load unit config: ${e.message}</div>`;
    }
  } else if (state.activeServiceTab === 'logs') {
    container.innerHTML = `
      <div class="tab-pane">
        <div class="logs-viewer-box">
          <div class="logs-toolbar">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="status-pip active"></span>
              <span style="font-family:var(--font-mono); font-size:11.5px; font-weight:600;">journalctl -u ${esc(service.unit)} -f</span>
              <span id="service-logs-count" style="font-size:11px; color:var(--text-dim); font-family:var(--font-mono);">0 lines</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <input type="text" id="service-log-filter" oninput="filterServiceLogs()" placeholder="Filter lines..." class="search-input" style="background:var(--bg-card); border:1px solid var(--border); padding:4px 8px; border-radius:var(--radius-xs); width:180px;">
              <button id="btn-service-autoscroll" onclick="toggleServiceAutoScroll()" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:4px 9px; font-size:11px;">
                Scroll: On
              </button>
              <button onclick="copyServiceLogs()" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:4px 9px; font-size:11px;">
                Copy
              </button>
              <button onclick="downloadServiceLogs('${service.id}')" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:4px 9px; font-size:11px;">
                Export .log
              </button>
            </div>
          </div>
          <pre id="service-logs-stream" class="logs-screen"></pre>
        </div>
      </div>
    `;
    startDedicatedLogStream(service.id);
  } else if (state.activeServiceTab === 'data') {
    container.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted);">Scanning databases and project directories...</div>`;
    try {
      const res = await fetch(`/api/service/${service.id}/data`);
      const data = await res.json();

      container.innerHTML = `
        <div class="tab-pane">
          <!-- Database discovery -->
          <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <div style="font-weight:600; font-size:13px; display:flex; align-items:center; gap:8px;">
                ${getIcon('database', 16)}
                <span>Discovered Project Databases</span>
              </div>
              ${data.databases?.length ? `
                <button onclick="triggerServiceBackup('${service.id}')" class="btn" style="background:var(--accent-emerald-subtle); border:1px solid var(--accent-emerald-border); color:var(--accent-emerald); padding:5px 12px; font-size:11.5px; font-weight:600;">
                  Create Safe Snapshot Now (.bak)
                </button>
              ` : ''}
            </div>

            ${data.databases?.length ? `
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${data.databases.map(db => `
                  <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); border-radius:var(--radius-sm); padding:10px 12px; display:flex; align-items:center; justify-content:space-between;">
                    <div>
                      <div style="font-weight:600; font-family:var(--font-mono); font-size:12px;">${esc(db.name)}</div>
                      <div style="font-size:10.5px; color:var(--text-muted); font-family:var(--font-mono);">${esc(db.path)}</div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-weight:600; font-family:var(--font-mono); font-size:12px;">${db.size_mb} MB</div>
                      <div style="font-size:10.5px; color:var(--text-muted);">SQLite Database</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div style="color:var(--text-muted); font-size:12px; padding:12px 0;">
                No SQLite (.db) databases detected in working directory <code>${esc(data.working_dir || 'n/a')}</code>.
              </div>
            `}
          </div>

          <!-- Backup snapshots history -->
          <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px; display:flex; flex-direction:column; gap:12px;">
            <div style="font-weight:600; font-size:13px; display:flex; align-items:center; gap:8px;">
              ${getIcon('harddrive', 16)}
              <span>Snapshot Backups History (${data.backups?.length || 0})</span>
            </div>

            ${data.backups?.length ? `
              <div style="display:flex; flex-direction:column; gap:6px;">
                ${data.backups.map(bak => `
                  <div style="background:var(--bg-surface); border:1px solid var(--border-subtle); border-radius:var(--radius-sm); padding:8px 12px; display:flex; align-items:center; justify-content:space-between;">
                    <div>
                      <div style="font-family:var(--font-mono); font-weight:600; font-size:12px;">${esc(bak.filename)}</div>
                      <div style="font-size:10.5px; color:var(--text-muted);">${new Date(bak.timestamp * 1000).toLocaleString()}</div>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                      <span class="chip" style="font-family:var(--font-mono);">${bak.size_mb} MB</span>
                      <button onclick="copyClip('${esc(bak.path)}', 'Copied backup path')" class="btn" style="background:var(--bg-subtle); border:1px solid var(--border); padding:3px 8px; font-size:11px;">Path</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div style="color:var(--text-muted); font-size:12px; padding:12px 0;">
                No backups created yet. Click "Create Safe Snapshot Now" above to create an atomic, WAL-checkpointed snapshot.
              </div>
            `}
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div style="padding:20px; color:var(--accent-rose);">Failed to inspect service data: ${e.message}</div>`;
    }
  }
}

async function saveUnitConfig(serviceId) {
  const textarea = document.getElementById('unit-editor-textarea');
  if (!textarea) return;
  const content = textarea.value;

  showToast('Saving unit config & reloading systemd...');
  try {
    const res = await fetch(`/api/service/${serviceId}/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });
    const data = await res.json();
    showToast(data.message || 'Config saved', !!data.success);
    fetchStatus();
  } catch (err) {
    showToast(`Failed to save config: ${err.message}`, false);
  }
}

async function triggerServiceBackup(serviceId) {
  showToast('Creating database snapshot...');
  try {
    const res = await fetch(`/api/service/${serviceId}/backup`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Backup completed', !!data.success);
    const service = state.services.find(s => s.id === serviceId);
    if (service) loadServiceTab(service);
  } catch (err) {
    showToast(`Backup failed: ${err.message}`, false);
  }
}

/* Dedicated live log stream */
let dedicatedLogLines = [];
let dedicatedLogSource = null;
let dedicatedAutoScroll = true;

function startDedicatedLogStream(serviceId) {
  stopDedicatedLogStream();
  dedicatedLogLines = [];
  const screen = document.getElementById('service-logs-stream');
  if (!screen) return;
  screen.textContent = 'Connecting to journalctl live stream...\n';

  try {
    dedicatedLogSource = new EventSource(`/api/service/${serviceId}/logs/stream`);
    dedicatedLogSource.onopen = () => { screen.textContent = ''; };
    dedicatedLogSource.onmessage = e => {
      let text = e.data;
      try {
        const parsed = JSON.parse(e.data);
        text = parsed.line || e.data;
      } catch {}
      appendDedicatedLog(text);
    };
    dedicatedLogSource.onerror = () => {
      appendDedicatedLog('── Stream disconnected ──');
    };
  } catch (err) {
    screen.textContent = 'Failed to connect stream.';
  }
}

function stopDedicatedLogStream() {
  if (dedicatedLogSource) {
    dedicatedLogSource.close();
    dedicatedLogSource = null;
  }
}

function appendDedicatedLog(line) {
  dedicatedLogLines.push(line);
  if (dedicatedLogLines.length > 2500) dedicatedLogLines.shift();

  const filter = (document.getElementById('service-log-filter')?.value || '').toLowerCase();
  const screen = document.getElementById('service-logs-stream');
  if (!screen) return;

  if (!filter || line.toLowerCase().includes(filter)) {
    const span = document.createElement('span');
    if (line.includes('ERROR') || line.includes('ERR') || line.includes('Failed')) {
      span.className = 'log-err';
    } else if (line.includes('WARN')) {
      span.className = 'log-warn';
    } else if (line.includes('INFO')) {
      span.className = 'log-info';
    }
    span.textContent = line + '\n';
    screen.appendChild(span);
    if (dedicatedAutoScroll) screen.scrollTop = screen.scrollHeight;
  }

  const countEl = document.getElementById('service-logs-count');
  if (countEl) countEl.textContent = `${dedicatedLogLines.length} lines`;
}

function filterServiceLogs() {
  const filter = (document.getElementById('service-log-filter')?.value || '').toLowerCase();
  const screen = document.getElementById('service-logs-stream');
  if (!screen) return;
  screen.textContent = '';

  dedicatedLogLines.forEach(line => {
    if (!filter || line.toLowerCase().includes(filter)) {
      const span = document.createElement('span');
      if (line.includes('ERROR') || line.includes('ERR') || line.includes('Failed')) span.className = 'log-err';
      else if (line.includes('WARN')) span.className = 'log-warn';
      else if (line.includes('INFO')) span.className = 'log-info';
      span.textContent = line + '\n';
      screen.appendChild(span);
    }
  });
  if (dedicatedAutoScroll) screen.scrollTop = screen.scrollHeight;
}

function toggleServiceAutoScroll() {
  dedicatedAutoScroll = !dedicatedAutoScroll;
  const btn = document.getElementById('btn-service-autoscroll');
  if (btn) btn.textContent = dedicatedAutoScroll ? 'Scroll: On' : 'Scroll: Paused';
}

function copyServiceLogs() {
  copyClip(dedicatedLogLines.join('\n'), 'Logs copied');
}

function downloadServiceLogs(serviceId) {
  const blob = new Blob([dedicatedLogLines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${serviceId}_${Date.now()}.log`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ─── 4. AUTOSTART & BOOT MANAGER VIEW ─── */
function renderAutostartManager(container) {
  const enabledCount = state.services.filter(s => s.unit_file_state === 'enabled').length;
  const totalCount = state.services.length;

  container.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:var(--space-5);">
      <!-- Summary & Presets -->
      <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; align-items:center; justify-content:space-between; gap:20px; flex-wrap:wrap;">
        <div>
          <div style="font-size:16px; font-weight:700;">Login &amp; Boot Autostart Control</div>
          <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
            Configure which services start automatically when you log into your CachyOS desktop session.
          </div>
          <div style="margin-top:8px;">
            <span class="chip active" style="font-size:11px;">${enabledCount} of ${totalCount} Services Autostarting</span>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:11px; color:var(--text-muted); font-weight:600;">PRESETS:</span>
          <button onclick="applyAutostartPreset('dev')" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:6px 12px;">Dev &amp; Billing Only</button>
          <button onclick="applyAutostartPreset('minimal')" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:6px 12px;">Minimal</button>
        </div>
      </div>

      <!-- Autostart Services Table -->
      <div class="table-panel">
        <table class="dense-table">
          <thead>
            <tr>
              <th style="width:30px;"></th>
              <th>Service Name</th>
              <th>Systemd Unit</th>
              <th>Category</th>
              <th>Current Status</th>
              <th>Login Autostart Toggle</th>
              <th style="text-align:right;">Manage</th>
            </tr>
          </thead>
          <tbody>
            ${state.services.map(s => {
              const isEnabled = s.unit_file_state === 'enabled';
              const isRunning = s.is_running && s.status_str !== 'failed';

              return `
                <tr>
                  <td>${getIcon(s.icon, 16)}</td>
                  <td>
                    <div style="font-weight:600; cursor:pointer;" onclick="navigateTo('service', '${s.id}')">${esc(s.name)}</div>
                  </td>
                  <td style="font-family:var(--font-mono); font-size:11px; color:var(--text-muted);">${esc(s.unit)}</td>
                  <td style="color:var(--text-secondary);">${esc(s.category)}</td>
                  <td>
                    <span class="chip ${isRunning ? 'active' : 'stopped'}">
                      <span class="status-pip ${isRunning ? 'active' : 'stopped'}"></span>
                      <span>${isRunning ? 'ACTIVE' : 'STOPPED'}</span>
                    </span>
                  </td>
                  <td>
                    <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer;">
                      <input type="checkbox" ${isEnabled ? 'checked' : ''} onchange="toggleAutostart('${s.id}', this.checked)" style="width:16px; height:16px; cursor:pointer; accent-color:var(--accent-emerald);">
                      <span style="font-weight:600; font-family:var(--font-mono); color:${isEnabled ? 'var(--accent-emerald)' : 'var(--text-muted)'};">${isEnabled ? 'Enabled (ON)' : 'Disabled (OFF)'}</span>
                    </label>
                  </td>
                  <td style="text-align:right;">
                    <button onclick="navigateTo('service', '${s.id}')" class="btn btn-action-icon" style="padding:4px 8px;">⚙ Edit</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function applyAutostartPreset(preset) {
  if (preset === 'minimal') {
    if (!confirm('Disable autostart for all services except LocalHub & Syncthing?')) return;
    showToast('Applying minimal preset...');
    for (const s of state.services) {
      if (s.id !== 'localhub' && s.id !== 'syncthing') {
        await fetch(`/api/service/${s.id}/autostart?enabled=false`, { method: 'POST' });
      }
    }
    showToast('Minimal profile applied');
    fetchStatus();
  } else if (preset === 'dev') {
    if (!confirm('Enable autostart for Business & Utilities, and disable heavy AI?')) return;
    showToast('Applying Dev & Billing preset...');
    for (const s of state.services) {
      const isDevOrBiz = s.category === 'Business & Billing' || s.category === 'Core & Utilities';
      await fetch(`/api/service/${s.id}/autostart?enabled=${isDevOrBiz}`, { method: 'POST' });
    }
    showToast('Dev & Billing profile applied');
    fetchStatus();
  }
}

/* ─── 5. BACKUPS & SNAPSHOTS CENTER VIEW ─── */
async function renderBackupsManager(container) {
  container.innerHTML = `<div style="padding:40px; text-align:center; color:var(--text-muted);">Scanning workstation backup storage...</div>`;

  try {
    const res = await fetch('/api/backups');
    const data = await res.json();

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:var(--space-5);">
        <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; align-items:center; justify-content:space-between; gap:20px; flex-wrap:wrap;">
          <div>
            <div style="font-size:16px; font-weight:700;">Database &amp; Snapshot Automation</div>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
              Automated, WAL-safe SQLite snapshots conforming to AGENTS.md database integrity standards.
            </div>
            <div style="margin-top:8px; display:flex; gap:8px;">
              <span class="chip active">${data.total_backups} Snapshots Stored</span>
              <span class="chip" style="font-family:var(--font-mono);">${data.total_size_mb} MB Storage Used</span>
            </div>
          </div>

          <button onclick="triggerBackupAll()" class="btn" style="background:var(--accent-emerald-subtle); border:1px solid var(--accent-emerald-border); color:var(--accent-emerald); padding:8px 16px; font-weight:600;">
            ${getIcon('database', 16)} Backup All Critical DBs Now
          </button>
        </div>

        <div class="table-panel">
          <table class="dense-table">
            <thead>
              <tr>
                <th>Service Owner</th>
                <th>Snapshot Filename</th>
                <th>Size</th>
                <th>Timestamp</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.backups?.length ? data.backups.map(b => `
                <tr>
                  <td>
                    <span class="chip" style="font-weight:600;">${esc(b.service_id)}</span>
                  </td>
                  <td>
                    <div style="font-family:var(--font-mono); font-weight:600;">${esc(b.filename)}</div>
                    <div style="font-size:10px; color:var(--text-muted); font-family:var(--font-mono);">${esc(b.path)}</div>
                  </td>
                  <td style="font-family:var(--font-mono);">${b.size_mb} MB</td>
                  <td style="font-size:11px; color:var(--text-secondary);">${new Date(b.timestamp * 1000).toLocaleString()}</td>
                  <td style="text-align:right;">
                    <button onclick="copyClip('${esc(b.path)}', 'Copied full path')" class="btn" style="background:var(--bg-surface); border:1px solid var(--border); padding:4px 8px; font-size:11px;">Copy Path</button>
                  </td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="5" style="text-align:center; padding:30px; color:var(--text-muted);">No snapshots found in <code>/home/arch/project/backups/</code></td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="padding:20px; color:var(--accent-rose);">Failed to list backups: ${err.message}</div>`;
  }
}

async function triggerBackupAll() {
  showToast('Creating snapshots for all database-backed services...');
  try {
    const res = await fetch('/api/backups/all', { method: 'POST' });
    const data = await res.json();
    showToast(`Fleet backup complete (${data.results?.length || 0} services processed)`, true);
    renderView();
  } catch (e) {
    showToast(`Fleet backup failed: ${e.message}`, false);
  }
}

/* ─── 6. SYSTEM & HARDWARE TELEMETRY VIEW ─── */
function renderSystemTelemetry(container) {
  if (!state.system) {
    container.innerHTML = `<div style="padding:40px; text-align:center;">Loading system telemetry...</div>`;
    return;
  }

  const { cpu, ram, gpu, disk, thermals, tailscale } = state.system;

  container.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:var(--space-5);">
      <!-- Hardware Grid -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:var(--space-4);">
        <!-- CPU Deck -->
        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
              ${getIcon('cpu', 18)} AMD Ryzen 7 6800H
            </div>
            <span class="chip active">${cpu?.pct || 0}% Utilized</span>
          </div>
          <div style="font-size:12px; font-family:var(--font-mono); color:var(--text-secondary); line-height:1.7;">
            <div>• Core Architecture: 8 Cores / 16 Threads</div>
            <div>• Load Averages: 1m: <strong>${cpu?.load?.[0] || '--'}</strong>, 5m: <strong>${cpu?.load?.[1] || '--'}</strong>, 15m: <strong>${cpu?.load?.[2] || '--'}</strong></div>
            <div>• Thermal Core Temp: <strong>${thermals?.cpu_temp_c || '--'}°C</strong></div>
            <div>• Cooling Fan Speed: <strong>${thermals?.cpu_fan_rpm || 0} RPM</strong></div>
          </div>
        </div>

        <!-- GPU Deck -->
        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
              ${getIcon('activity', 18)} ${gpu?.name || 'NVIDIA RTX 3060'}
            </div>
            <span class="chip ${gpu?.memory_pct > 80 ? 'conflict' : 'active'}">${gpu?.memory_pct || 0}% VRAM</span>
          </div>
          <div style="font-size:12px; font-family:var(--font-mono); color:var(--text-secondary); line-height:1.7;">
            <div>• Dedicated VRAM: <strong>${(gpu?.memory_used_mb / 1024).toFixed(1)} / ${(gpu?.memory_total_mb / 1024).toFixed(1)} GB</strong></div>
            <div>• GPU Compute Engine: <strong>${gpu?.utilization_pct || 0}% Utilization</strong></div>
            <div>• GPU Core Temperature: <strong>${gpu?.temp_c || '--'}°C</strong></div>
            <div>• Cooling Fan Speed: <strong>${thermals?.gpu_fan_rpm || 0} RPM</strong></div>
          </div>
        </div>

        <!-- NVMe Storage Deck -->
        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
              ${getIcon('harddrive', 18)} NVMe Root Partition (/)
            </div>
            <span class="chip ${disk?.pct > 85 ? 'conflict' : 'active'}">${disk?.pct || 0}% Full</span>
          </div>
          <div style="font-size:12px; font-family:var(--font-mono); color:var(--text-secondary); line-height:1.7;">
            <div>• Total Partition Size: <strong>${disk?.total_gb || '--'} GB</strong></div>
            <div>• Storage Used: <strong>${disk?.used_gb || '--'} GB</strong></div>
            <div>• Storage Available: <strong style="${disk?.pct > 85 ? 'color:var(--accent-amber);' : ''}">${disk?.free_gb || '--'} GB</strong></div>
            <div>• Status: ${disk?.pct > 85 ? '⚠️ Warning: Storage above 85%' : 'Optimal'}</div>
          </div>
        </div>

        <!-- Tailscale Mesh Deck -->
        <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
              ${getIcon('wifi', 18)} Tailscale Mesh Network
            </div>
            <span class="chip ${tailscale?.active ? 'active' : 'stopped'}">${tailscale?.active ? 'Connected' : 'Offline'}</span>
          </div>
          <div style="font-size:12px; font-family:var(--font-mono); color:var(--text-secondary); line-height:1.7;">
            <div>• Workstation IP: <strong onclick="copyClip('${tailscale?.ip}')" style="cursor:pointer; color:var(--accent-sky);">${tailscale?.ip || '--'}</strong></div>
            <div>• Node Hostname: <strong>${tailscale?.hostname || 'arch'}</strong></div>
            <div>• Online Peers: <strong>${(tailscale?.peers || []).filter(p => p.online).length} machines active</strong></div>
            <div>• Configured: KAPIL-PRODUCTS, muse, Nothing Phone</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ─── 7. JOURNALCTL CONSOLE VIEW ─── */
let consoleServiceId = 'all';

function renderLogsConsole(container) {
  container.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:var(--space-4); height:100%;">
      <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-lg); padding:14px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:12px; font-weight:600;">Tail Service:</span>
          <select id="console-service-select" onchange="onConsoleServiceChange(this.value)" style="background:var(--bg-card); border:1px solid var(--border); padding:5px 10px; border-radius:var(--radius-sm); font-size:12px; font-family:var(--font-mono); color:var(--text-primary); cursor:pointer;">
            ${state.services.map(s => `
              <option value="${s.id}" ${consoleServiceId === s.id ? 'selected' : ''}>${esc(s.name)} (${esc(s.unit)})</option>
            `).join('')}
          </select>
        </div>

        <div style="display:flex; align-items:center; gap:8px;">
          <input type="text" id="console-log-filter" oninput="filterConsoleLogs()" placeholder="Search log text..." class="search-input" style="background:var(--bg-card); border:1px solid var(--border); padding:5px 10px; border-radius:var(--radius-sm); width:200px;">
          <button id="btn-console-autoscroll" onclick="toggleConsoleAutoScroll()" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:5px 10px;">Scroll: On</button>
          <button onclick="copyConsoleLogs()" class="btn" style="background:var(--bg-card); border:1px solid var(--border); padding:5px 10px;">Copy All</button>
        </div>
      </div>

      <div class="logs-viewer-box" style="flex:1;">
        <pre id="console-logs-screen" class="logs-screen" style="min-height:550px;"></pre>
      </div>
    </div>
  `;

  const select = document.getElementById('console-service-select');
  if (select && select.value) {
    startConsoleStream(select.value);
  }
}

let consoleLogLines = [];
let consoleLogSource = null;
let consoleAutoScroll = true;

function onConsoleServiceChange(val) {
  consoleServiceId = val;
  startConsoleStream(val);
}

function startConsoleStream(serviceId) {
  stopConsoleStream();
  consoleLogLines = [];
  const screen = document.getElementById('console-logs-screen');
  if (!screen) return;
  screen.textContent = `Connecting to journalctl stream for ${serviceId}...\n`;

  try {
    consoleLogSource = new EventSource(`/api/service/${serviceId}/logs/stream`);
    consoleLogSource.onopen = () => { screen.textContent = ''; };
    consoleLogSource.onmessage = e => {
      let text = e.data;
      try {
        const parsed = JSON.parse(e.data);
        text = parsed.line || e.data;
      } catch {}
      appendConsoleLog(text);
    };
    consoleLogSource.onerror = () => {
      appendConsoleLog('── Stream disconnected ──');
    };
  } catch (err) {
    screen.textContent = 'Failed to connect stream.';
  }
}

function stopConsoleStream() {
  if (consoleLogSource) {
    consoleLogSource.close();
    consoleLogSource = null;
  }
}

function appendConsoleLog(line) {
  consoleLogLines.push(line);
  if (consoleLogLines.length > 2500) consoleLogLines.shift();

  const filter = (document.getElementById('console-log-filter')?.value || '').toLowerCase();
  const screen = document.getElementById('console-logs-screen');
  if (!screen) return;

  if (!filter || line.toLowerCase().includes(filter)) {
    const span = document.createElement('span');
    if (line.includes('ERROR') || line.includes('ERR') || line.includes('Failed')) span.className = 'log-err';
    else if (line.includes('WARN')) span.className = 'log-warn';
    else if (line.includes('INFO')) span.className = 'log-info';
    span.textContent = line + '\n';
    screen.appendChild(span);
    if (consoleAutoScroll) screen.scrollTop = screen.scrollHeight;
  }
}

function filterConsoleLogs() {
  const filter = (document.getElementById('console-log-filter')?.value || '').toLowerCase();
  const screen = document.getElementById('console-logs-screen');
  if (!screen) return;
  screen.textContent = '';

  consoleLogLines.forEach(line => {
    if (!filter || line.toLowerCase().includes(filter)) {
      const span = document.createElement('span');
      if (line.includes('ERROR') || line.includes('ERR') || line.includes('Failed')) span.className = 'log-err';
      else if (line.includes('WARN')) span.className = 'log-warn';
      else if (line.includes('INFO')) span.className = 'log-info';
      span.textContent = line + '\n';
      screen.appendChild(span);
    }
  });
  if (consoleAutoScroll) screen.scrollTop = screen.scrollHeight;
}

function toggleConsoleAutoScroll() {
  consoleAutoScroll = !consoleAutoScroll;
  const btn = document.getElementById('btn-console-autoscroll');
  if (btn) btn.textContent = consoleAutoScroll ? 'Scroll: On' : 'Scroll: Paused';
}

function copyConsoleLogs() {
  copyClip(consoleLogLines.join('\n'), 'Console logs copied');
}

/* ─── KEYBOARD SHORTCUTS ─── */
document.addEventListener('keydown', e => {
  if (e.key === '/' && !['input', 'textarea', 'select'].includes(document.activeElement?.tagName?.toLowerCase())) {
    e.preventDefault();
    const inp = document.getElementById('fleet-search-input');
    if (inp) inp.focus();
    else navigateTo('services');
  }
  if ((e.key === 'r' || e.key === 'R') && !['input', 'textarea', 'select'].includes(document.activeElement?.tagName?.toLowerCase())) {
    fetchStatus(true);
  }
  if ((e.key === 'g' || e.key === 'G') && !['input', 'textarea', 'select'].includes(document.activeElement?.tagName?.toLowerCase())) {
    setViewMode('grid');
  }
  if ((e.key === 't' || e.key === 'T') && !['input', 'textarea', 'select'].includes(document.activeElement?.tagName?.toLowerCase())) {
    setViewMode('table');
  }
  if (e.key === 'Escape') {
    if (document.activeElement?.tagName?.toLowerCase() === 'input') {
      document.activeElement.blur();
    }
  }
});

/* ─── BOOTSTRAP ─── */
function startPolling() {
  clearInterval(state.pollTimer);
  fetchStatus();
  state.pollTimer = setInterval(fetchStatus, state.POLL_INTERVAL);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInterval(state.pollTimer);
  else startPolling();
});

// Initial boot
handleRouteChange();
startPolling();
