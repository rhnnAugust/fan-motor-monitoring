"use client";

import { useMemo, useState } from "react";

type Mode = "manual" | "slow" | "fast" | "ultra";
type IconName = "grid" | "sliders" | "history" | "settings" | "fan" | "motor" | "thermo" | "drop" | "wave" | "bolt" | "chevron" | "logout" | "arrow" | "shield";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths: Record<IconName, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    sliders: <><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3"/><path d="M2 14h4m4-6h4m4 8h4"/></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.8 1L15.7 21h-2.8l-.4-1.9a8 8 0 0 1-1.9-1l-1.7.6-1.4-2.4L9 15.1a8 8 0 0 1 0-2.2l-1.5-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.8-1L12.8 7h2.8l.4 1.9a8 8 0 0 1 1.9 1l1.7-.6 1.4 2.4-1.5 1.1a8 8 0 0 1-.1 2.2Z"/></>,
    fan: <><circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 2.7-7 2.1 0 3 2.1 1.4 4.4L13.5 11M14 12c4-1 7 0 7 2.7 0 2.1-2.1 3-4.4 1.4L13 13.5M12 14c1 4 0 7-2.7 7-2.1 0-3-2.1-1.4-4.4L10.5 13M10 12c-4 1-7 0-7-2.7 0-2.1 2.1-3 4.4-1.4L11 10.5"/></>,
    motor: <><rect x="5" y="6" width="14" height="12" rx="2"/><path d="M2 10v4m20-4v4M8 6V4m8 2V4m-8 14v2m8-2v2m-5-7h2"/></>,
    thermo: <><path d="M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z"/><path d="M11 11v6"/></>,
    drop: <><path d="M12 3.5S5.5 11 5.5 15.5a6.5 6.5 0 0 0 13 0C18.5 11 12 3.5 12 3.5Z"/><path d="M9 16a3 3 0 0 0 3 3"/></>,
    wave: <><path d="M2 12h3l2.2-6 4.2 12 3.2-9 2.1 6H22"/></>,
    bolt: <><path d="m13 2-3 8H5l6 12 3-8h5L13 2Z"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    logout: <><path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const curvePresets: Record<Exclude<Mode, "manual">, { label: string; points: number[]; color: string }> = {
  slow: { label: "Slow", points: [0, 0, 20, 22, 35, 43, 55, 69, 75, 88, 90, 100], color: "#a5bf87" },
  fast: { label: "Fast", points: [0, 0, 20, 38, 35, 64, 55, 83, 75, 96, 90, 100], color: "#d6b66b" },
  ultra: { label: "Ultra", points: [0, 0, 20, 55, 35, 78, 55, 96, 75, 100, 90, 100], color: "#e77c61" },
};

const temperatures = [37, 37.2, 37.1, 37.6, 38, 38.2, 38.1, 38.7, 39, 38.8, 39.2, 39.4, 39.1, 39.4, 39.6, 39.3, 39.5, 39.6];
const chartPoints = (values: number[], width: number, height: number, min: number, max: number) => values.map((value, index) => `${(index / (values.length - 1)) * width},${height - ((value - min) / (max - min)) * height}`).join(" ");

function TemperatureChart() {
  const line = chartPoints(temperatures, 680, 198, 30, 60);
  return (
    <div className="chart-wrap">
      <div className="chart-y-axis"><span>60°</span><span>50°</span><span>40°</span><span>30°</span></div>
      <svg className="temperature-chart" viewBox="0 0 680 198" role="img" aria-label="Grafik temperatur motor selama 30 menit. Nilai terakhir 39,6 derajat Celsius.">
        {[0, 66, 132, 198].map(y => <line key={y} x1="0" x2="680" y1={y} y2={y} className="chart-grid" />)}
        <polygon points={`0,198 ${line} 680,${198 - ((39.6 - 30) / 30) * 198} 680,198`} className="chart-fill" />
        <polyline points={line} className="chart-line" />
        <circle cx="680" cy={198 - ((39.6 - 30) / 30) * 198} r="5" className="chart-dot" />
      </svg>
      <div className="chart-x-axis"><span>30 mnt lalu</span><span>20 mnt</span><span>10 mnt</span><span>Sekarang</span></div>
    </div>
  );
}

export default function Dashboard() {
  const [mode, setMode] = useState<Mode>("fast");
  const [fanOn, setFanOn] = useState(true);
  const [motorOn, setMotorOn] = useState(true);
  const [fanSpeed, setFanSpeed] = useState(64);
  const [motorSpeed, setMotorSpeed] = useState(38);
  const [editingCurve, setEditingCurve] = useState(false);
  const [toast, setToast] = useState("");
  const preset = mode === "manual" ? null : curvePresets[mode];
  const path = useMemo(() => {
    const points = mode === "manual" ? curvePresets.fast.points : curvePresets[mode].points;
    return points;
  }, [mode]);

  function announce(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#dashboard" aria-label="Rotor Console beranda">
          <span className="brand-mark"><Icon name="fan" size={21} /></span>
          <span className="brand-name">rotor<span> / console</span></span>
        </a>
        <div className="workspace-label">PERANGKAT</div>
        <div className="device-switcher">
          <span className="device-indicator" />
          <span className="device-switch-text"><strong>Motor utama</strong><small>ESP32 · perangkat tunggal</small></span>
          <Icon name="chevron" size={16} />
        </div>
        <div className="workspace-label nav-label">MENU</div>
        <nav className="side-nav" aria-label="Navigasi utama">
          <a className="nav-item active" href="#dashboard"><Icon name="grid" /><span>Ringkasan</span></a>
          <a className="nav-item" href="#controls"><Icon name="sliders" /><span>Kontrol</span></a>
          <a className="nav-item" href="#history"><Icon name="history" /><span>Riwayat</span></a>
          <a className="nav-item" href="#settings"><Icon name="settings" /><span>Pengaturan</span></a>
        </nav>
        <div className="sidebar-foot">
          <div className="demo-note"><span className="demo-dot" />MODE DEMO<br /><small>Nilai simulasi lokal</small></div>
          <button className="profile-button" type="button" onClick={() => announce("Login Supabase akan diaktifkan setelah konfigurasi project.")}>
            <span className="avatar">RA</span><span className="profile-copy"><strong>Raihaan</strong><small>Admin demo</small></span><Icon name="logout" size={16} />
          </button>
        </div>
      </aside>

      <section className="main-panel" id="dashboard">
        <header className="topbar">
          <div className="breadcrumbs"><span>Perangkat</span><b>/</b><strong>Motor utama</strong></div>
          <div className="topbar-right">
            <span className="demo-pill"><span /> SIMULASI</span>
            <button className="user-menu" type="button" aria-label="Pengaturan akun" onClick={() => announce("Akun simulasi: Admin.")}><span className="avatar small">RA</span><span>Admin</span><Icon name="chevron" size={14} /></button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><p className="eyebrow">MONITORING / KONTROL</p><h1>Motor utama</h1><p className="page-subtitle">Status perangkat dan kondisi operasional saat ini.</p></div>
            <div className="connection-box"><span className="connection-light" /><span><strong>Terhubung</strong><small>Data simulasi · diperbarui sekarang</small></span><span className="connection-rule" /><span className="cloud-tag"><Icon name="bolt" size={14} /> Wi-Fi</span></div>
          </div>

          <section className="metric-grid" aria-label="Nilai sensor saat ini">
            <article className="metric-card temp-card">
              <div className="metric-top"><span className="metric-label"><Icon name="thermo" size={16} /> SUHU MOTOR</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">39.6<span>°C</span></div><div className="metric-foot"><span>Rentang aman</span><strong>30–70 °C</strong></div><div className="metric-meter"><span style={{ width: "32%" }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="fan" size={16} /> KECEPATAN KIPAS</span><span className="metric-state state-running">BERJALAN</span></div>
              <div className="metric-value">{fanOn ? fanSpeed : 0}<span>%</span></div><div className="metric-foot"><span>Kecepatan aktual</span><strong>— RPM</strong></div><div className="metric-meter fan-meter"><span style={{ width: `${fanOn ? fanSpeed : 0}%` }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="drop" size={16} /> KELEMBAPAN</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">48<span>%</span></div><div className="metric-foot"><span>Kelembapan relatif</span><strong>RH</strong></div><div className="metric-meter humidity-meter"><span style={{ width: "48%" }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="wave" size={16} /> GETARAN</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">0.18<span>g</span></div><div className="metric-foot"><span>RMS simulasi</span><strong>Sensor belum dipetakan</strong></div><div className="metric-meter vibration-meter"><span style={{ width: "18%" }} /></div>
            </article>
          </section>

          <div className="dashboard-grid">
            <section className="panel trend-panel" id="history">
              <div className="panel-heading"><div><h2>Temperatur motor</h2><p>Perubahan selama 30 menit terakhir</p></div><button className="period-button" type="button" onClick={() => announce("Rentang grafik: 30 menit terakhir.")}>30 menit <Icon name="chevron" size={14} /></button></div>
              <div className="chart-key"><span><i /> Temperatur <strong>39.6 °C</strong></span><span className="chart-sim-label">DATA SIMULASI</span></div>
              <TemperatureChart />
              <div className="chart-summary"><span><b className="summary-mark" /> Stabil dalam rentang operasi</span><span>Rata-rata <strong>38.9 °C</strong></span></div>
            </section>

            <section className="panel mode-panel" id="controls">
              <div className="panel-heading"><div><h2>Kontrol kipas</h2><p>Pilih cara mengatur kecepatan</p></div><span className="admin-only"><Icon name="shield" size={13} /> ADMIN</span></div>
              <div className="mode-tabs" role="group" aria-label="Mode kontrol kipas">
                {(["manual", "slow", "fast", "ultra"] as Mode[]).map((value) => <button type="button" key={value} className={`mode-tab ${mode === value ? "selected" : ""}`} onClick={() => { setMode(value); if (value !== "manual") announce(`Profil ${curvePresets[value].label} dipilih.`); }} aria-pressed={mode === value}>{value === "manual" ? "Manual" : curvePresets[value].label}</button>)}
              </div>
              <div className="mode-description"><span className={`mode-color ${mode}`} />{mode === "manual" ? "Kecepatan ditetapkan langsung oleh admin." : `Profil ${preset?.label} menaikkan kipas mengikuti suhu motor.`}</div>
              <div className="curve-box">
                <div className="curve-caption"><span>KECEPATAN KIPAS</span><span>{mode === "manual" ? "KONTROL LANGSUNG" : "KURVA RESPONS SUHU"}</span></div>
                <svg viewBox="0 0 360 150" className="curve-chart" role="img" aria-label="Kurva kecepatan kipas berdasarkan temperatur motor">
                  {[0, 1, 2, 3].map(i => <line key={i} x1="36" x2="350" y1={18 + i * 37} y2={18 + i * 37} className="curve-grid" />)}
                  <line x1="36" x2="36" y1="18" y2="129" className="curve-axis" />
                  <line x1="36" x2="350" y1="129" y2="129" className="curve-axis" />
                  <text x="2" y="22" className="axis-text">100%</text><text x="14" y="132" className="axis-text">0%</text>
                  <text x="34" y="146" className="axis-text">30°</text><text x="183" y="146" className="axis-text">60°</text><text x="322" y="146" className="axis-text">90°C</text>
                  <polyline points={path.map((p, i) => i % 2 === 0 ? `${36 + (p / 100) * 314},${129 - (path[i + 1] / 100) * 111}` : "").filter(Boolean).join(" ")} className={`curve-line ${mode}`} />
                  {path.map((p, i) => i % 2 === 0 ? <circle key={i} cx={36 + (p / 100) * 314} cy={129 - (path[i + 1] / 100) * 111} r="3.5" className={`curve-point ${mode}`} /> : null)}
                </svg>
                {mode !== "manual" && <button type="button" className="edit-curve" onClick={() => { setEditingCurve(!editingCurve); announce(editingCurve ? "Perubahan kurva disimpan pada simulasi." : "Mode edit kurva simulasi dibuka."); }}>{editingCurve ? "Simpan perubahan" : "Atur kurva"}<Icon name="arrow" size={14} /></button>}
              </div>
              {mode === "manual" && <div className="range-control"><div className="range-label"><label htmlFor="fan-speed">Kecepatan kipas</label><strong>{fanSpeed}%</strong></div><input id="fan-speed" type="range" min="0" max="100" value={fanSpeed} onChange={e => setFanSpeed(Number(e.target.value))} disabled={!fanOn} /><div className="range-ends"><span>0%</span><span>100%</span></div></div>}
              <div className="control-footer"><span><Icon name="bolt" size={14} /> Perubahan dikirim ke perangkat</span><span className="status-sent">SIMULASI</span></div>
            </section>
          </div>

          <section className="panel equipment-panel">
            <div className="panel-heading equipment-heading"><div><h2>Perangkat</h2><p>Kontrol daya dan kecepatan output</p></div><span className="admin-only"><Icon name="shield" size={13} /> ADMIN</span></div>
            <div className="equipment-row">
              <div className="equipment-main"><span className={`equipment-icon ${motorOn ? "active-icon" : ""}`}><Icon name="motor" size={19} /></span><span><strong>Motor getar</strong><small>Output motor</small></span><span className={`power-state ${motorOn ? "on" : "off"}`}><i />{motorOn ? "Aktif" : "Nonaktif"}</span></div>
              <div className="equipment-control"><span className="speed-label">KECEPATAN <strong>{motorOn ? motorSpeed : 0}%</strong></span><input aria-label="Kecepatan motor" type="range" min="0" max="100" value={motorSpeed} onChange={e => setMotorSpeed(Number(e.target.value))} disabled={!motorOn} /><button type="button" className={`power-toggle ${motorOn ? "is-on" : ""}`} aria-pressed={motorOn} onClick={() => { setMotorOn(!motorOn); announce(`Motor ${motorOn ? "dimatikan" : "dinyalakan"} pada simulasi.`); }}>{motorOn ? "MATIKAN" : "NYALAKAN"}</button></div>
            </div>
            <div className="equipment-row">
              <div className="equipment-main"><span className={`equipment-icon ${fanOn ? "active-icon" : ""}`}><Icon name="fan" size={19} /></span><span><strong>Kipas pendingin</strong><small>Output kipas</small></span><span className={`power-state ${fanOn ? "on" : "off"}`}><i />{fanOn ? "Aktif" : "Nonaktif"}</span></div>
              <div className="equipment-control"><span className="speed-label">KECEPATAN <strong>{fanOn ? fanSpeed : 0}%</strong></span><input aria-label="Kecepatan kipas" type="range" min="0" max="100" value={fanSpeed} onChange={e => { setFanSpeed(Number(e.target.value)); setMode("manual"); }} disabled={!fanOn || mode !== "manual"} /><button type="button" className={`power-toggle ${fanOn ? "is-on" : ""}`} aria-pressed={fanOn} onClick={() => { setFanOn(!fanOn); announce(`Kipas ${fanOn ? "dimatikan" : "dinyalakan"} pada simulasi.`); }}>{fanOn ? "MATIKAN" : "NYALAKAN"}</button></div>
            </div>
          </section>

          <footer className="page-foot"><span>ROTOR CONSOLE <i>·</i> VERSI PROTOTIPE</span><span><span className="foot-indicator" /> Perangkat demo aktif</span></footer>
        </div>
      </section>
      {toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}</div>}
    </main>
  );
}
