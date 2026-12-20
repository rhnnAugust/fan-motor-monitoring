"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

type Mode = "manual" | "slow" | "fast" | "ultra";
type UserRole = "admin" | "viewer";
type DeviceState = {
  device_id: string;
  motor_on: boolean;
  motor_speed_pct: number;
  fan_on: boolean;
  fan_speed_pct: number;
  temperature_c: number | null;
  humidity_pct: number | null;
  vibration_value: number | null;
  vibration_unit: string | null;
  received_at: string;
};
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
  slow: { label: "Slow", points: [30, 0, 42, 22, 51, 43, 63, 69, 75, 88, 90, 100], color: "#a5bf87" },
  fast: { label: "Fast", points: [30, 0, 42, 38, 51, 64, 63, 83, 75, 96, 90, 100], color: "#d6b66b" },
  ultra: { label: "Ultra", points: [30, 0, 42, 55, 51, 78, 63, 96, 75, 100, 90, 100], color: "#e77c61" },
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
  const router = useRouter();
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [authReady, setAuthReady] = useState(demoMode);
  const [userRole, setUserRole] = useState<UserRole>("admin");
  const [deviceState, setDeviceState] = useState<DeviceState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"simulated" | "connecting" | "online" | "offline" | "setup-required">(demoMode ? "simulated" : "connecting");
  const [mode, setMode] = useState<Mode>("fast");
  const [fanOn, setFanOn] = useState(true);
  const [motorOn, setMotorOn] = useState(true);
  const [fanSpeed, setFanSpeed] = useState(64);
  const [motorSpeed, setMotorSpeed] = useState(38);
  const [editingCurve, setEditingCurve] = useState(false);
  const [curveDraft, setCurveDraft] = useState<number[]>(curvePresets.fast.points);
  const [toast, setToast] = useState("");
  const preset = mode === "manual" ? null : curvePresets[mode];

  useEffect(() => {
    if (demoMode) return;
    const client = supabase;
    if (!client) {
      router.replace("/login?error=configuration");
      return;
    }

    let active = true;
    let channel: ReturnType<typeof client.channel> | null = null;
    const connect = async () => {
      const { data: { user }, error: authError } = await client.auth.getUser();
      if (!active) return;
      if (authError || !user) {
        router.replace("/login");
        return;
      }
      const { data: profile, error: profileError } = await client.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      if (profileError || !profile || (profile.role !== "admin" && profile.role !== "viewer")) {
        await client.auth.signOut();
        router.replace("/login?error=profile");
        return;
      }
      setUserRole(profile.role);
      setAuthReady(true);

      const { data: state, error: stateError } = await client.from("device_state").select("*").eq("device_id", "motor-main").maybeSingle();
      if (!active) return;
      if (stateError) {
        setConnectionStatus("setup-required");
        return;
      }
      const currentState = state as DeviceState | null;
      setDeviceState(currentState);
      setConnectionStatus(currentState && Date.now() - new Date(currentState.received_at).getTime() < 15000 ? "online" : "offline");
      channel = client.channel("motor-main-state")
        .on("postgres_changes", { event: "*", schema: "public", table: "device_state", filter: "device_id=eq.motor-main" }, payload => {
          if (!payload.new || !("device_id" in payload.new)) return;
          const nextState = payload.new as DeviceState;
          setDeviceState(nextState);
          setConnectionStatus(Date.now() - new Date(nextState.received_at).getTime() < 15000 ? "online" : "offline");
        })
        .subscribe(status => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setConnectionStatus("setup-required");
        });
    };

    void connect();
    return () => {
      active = false;
      if (channel) void client.removeChannel(channel);
    };
  }, [demoMode, router]);

  useEffect(() => {
    if (demoMode || !deviceState) return;
    const updateFreshness = () => setConnectionStatus(Date.now() - new Date(deviceState.received_at).getTime() < 15000 ? "online" : "offline");
    const timer = window.setInterval(updateFreshness, 1000);
    return () => window.clearInterval(timer);
  }, [demoMode, deviceState]);
  useEffect(() => {
    if (mode !== "manual") setCurveDraft([...curvePresets[mode].points]);
  }, [mode]);

  function editCurvePoint(index: number, field: "temperature" | "speed", value: number) {
    setCurveDraft(current => {
      const next = [...current];
      next[index + (field === "speed" ? 1 : 0)] = value;
      return next;
    });
  }

  function saveCurve() {
    const temperaturesAtPoints = curveDraft.filter((_, index) => index % 2 === 0);
    const inRange = temperaturesAtPoints.every(value => value >= 30 && value <= 90);
    const increasing = temperaturesAtPoints.every((value, index) => index === 0 || value > temperaturesAtPoints[index - 1]);
    if (!inRange) {
      announce("Suhu titik harus berada pada rentang 30–90 °C.");
      return;
    }
    if (!increasing) {
      announce("Suhu tiap titik harus meningkat dari kiri ke kanan.");
      return;
    }
    const points = Array.from({ length: curveDraft.length / 2 }, (_, index) => ({ temperature: curveDraft[index * 2], speed: curveDraft[index * 2 + 1] }));
    void updateDeviceConfig({ mode, temperature_curve: { points } });
    setEditingCurve(false);
    announce(demoMode ? "Kurva simulasi disimpan." : "Kurva disimpan ke konfigurasi perangkat.");
  }

  function announce(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  async function updateDeviceConfig(values: Record<string, unknown>) {
    if (demoMode) return;
    if (!supabase) {
      announce("Supabase belum terkonfigurasi.");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("device_config").update({ ...values, updated_by: user?.id, updated_at: new Date().toISOString() }).eq("device_id", "motor-main");
    if (error) announce("Perintah belum tersimpan. Periksa setup Supabase.");
  }

  async function signOut() {
    if (!demoMode && supabase) await supabase.auth.signOut();
    router.replace("/login");
  }

  if (!authReady) return <main className="auth-loading" aria-live="polite">Memeriksa sesi…</main>;

  const displayedTemperature = demoMode ? 39.6 : deviceState?.temperature_c;
  const displayedHumidity = demoMode ? 48 : deviceState?.humidity_pct;
  const displayedVibration = demoMode ? 0.18 : deviceState?.vibration_value;
  const displayedVibrationUnit = demoMode ? "g" : deviceState?.vibration_unit ?? "";
  const displayedFanOn = demoMode ? fanOn : deviceState?.fan_on ?? false;
  const displayedFanSpeed = demoMode ? fanSpeed : deviceState?.fan_speed_pct ?? 0;
  const displayedMotorOn = demoMode ? motorOn : deviceState?.motor_on ?? false;
  const displayedMotorSpeed = demoMode ? motorSpeed : deviceState?.motor_speed_pct ?? 0;
  const isAdmin = demoMode || userRole === "admin";
  const connectionLabel = connectionStatus === "simulated" ? "Mode simulasi" : connectionStatus === "online" ? "Terhubung" : connectionStatus === "connecting" ? "Menghubungkan" : connectionStatus === "setup-required" ? "Setup database" : "Offline";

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
          <div className="demo-note"><span className="demo-dot" />{demoMode ? "MODE DEMO" : `AKSES ${userRole.toUpperCase()}`}<br /><small>{demoMode ? "Nilai simulasi lokal" : "Akun terverifikasi"}</small></div>
          <button className="profile-button" type="button" onClick={signOut}>
            <span className="avatar">{demoMode ? "RA" : userRole === "admin" ? "AD" : "VW"}</span><span className="profile-copy"><strong>{demoMode ? "Raihaan" : "Akun"}</strong><small>{demoMode ? "Admin demo" : userRole === "admin" ? "Admin" : "Viewer"}</small></span><Icon name="logout" size={16} />
          </button>
        </div>
      </aside>

      <section className="main-panel" id="dashboard">
        <header className="topbar">
          <div className="breadcrumbs"><span>Perangkat</span><b>/</b><strong>Motor utama</strong></div>
          <div className="topbar-right">
            {demoMode && <span className="demo-pill"><span /> SIMULASI</span>}
            <button className="user-menu" type="button" onClick={signOut} aria-label="Keluar"><span className="avatar small">{demoMode ? "RA" : userRole === "admin" ? "AD" : "VW"}</span><span>{demoMode ? "Admin" : userRole === "admin" ? "Admin" : "Viewer"}</span><Icon name="logout" size={14} /></button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><p className="eyebrow">MONITORING / KONTROL</p><h1>Motor utama</h1><p className="page-subtitle">Status perangkat dan kondisi operasional saat ini.</p></div>
            <div className={`connection-box ${connectionStatus}`}><span className="connection-light" /><span><strong>{connectionLabel}</strong><small>{demoMode ? "Data simulasi · diperbarui sekarang" : deviceState ? `Telemetry ${new Date(deviceState.received_at).toLocaleTimeString("id-ID")}` : "Menunggu data ESP32"}</small></span><span className="connection-rule" /><span className="cloud-tag"><Icon name="bolt" size={14} /> {connectionStatus === "online" || demoMode ? "Wi-Fi" : "—"}</span></div>
          </div>

          <section className="metric-grid" aria-label="Nilai sensor saat ini">
            <article className="metric-card temp-card">
              <div className="metric-top"><span className="metric-label"><Icon name="thermo" size={16} /> SUHU MOTOR</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">{displayedTemperature?.toFixed(1) ?? "—"}<span>°C</span></div><div className="metric-foot"><span>Rentang aman</span><strong>30–70 °C</strong></div><div className="metric-meter"><span style={{ width: `${Math.max(0, Math.min(100, ((displayedTemperature ?? 30) - 30) / 40 * 100))}%` }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="fan" size={16} /> KECEPATAN KIPAS</span><span className="metric-state state-running">BERJALAN</span></div>
              <div className="metric-value">{displayedFanOn ? displayedFanSpeed : 0}<span>%</span></div><div className="metric-foot"><span>Kecepatan aktual</span><strong>— RPM</strong></div><div className="metric-meter fan-meter"><span style={{ width: `${displayedFanOn ? displayedFanSpeed : 0}%` }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="drop" size={16} /> KELEMBAPAN</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">{displayedHumidity?.toFixed(0) ?? "—"}<span>%</span></div><div className="metric-foot"><span>Kelembapan relatif</span><strong>RH</strong></div><div className="metric-meter humidity-meter"><span style={{ width: `${displayedHumidity ?? 0}%` }} /></div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label"><Icon name="wave" size={16} /> GETARAN</span><span className="metric-state state-normal">NORMAL</span></div>
              <div className="metric-value">{displayedVibration?.toFixed(2) ?? "—"}<span>{displayedVibrationUnit}</span></div><div className="metric-foot"><span>{demoMode ? "RMS simulasi" : "Nilai sensor"}</span><strong>{demoMode ? "Sensor belum dipetakan" : "Aktual"}</strong></div><div className="metric-meter vibration-meter"><span style={{ width: `${Math.min(100, (displayedVibration ?? 0) * 100)}%` }} /></div>
            </article>
          </section>

          <div className="dashboard-grid">
            <section className="panel trend-panel" id="history">
              <div className="panel-heading"><div><h2>Temperatur motor</h2><p>Perubahan selama 30 menit terakhir</p></div><button className="period-button" type="button" onClick={() => announce("Rentang grafik: 30 menit terakhir.")}>30 menit <Icon name="chevron" size={14} /></button></div>
              <div className="chart-key"><span><i /> Temperatur <strong>{displayedTemperature?.toFixed(1) ?? "—"} °C</strong></span>{demoMode && <span className="chart-sim-label">DATA SIMULASI</span>}</div>
              {demoMode ? <TemperatureChart /> : <div className="chart-empty">Grafik riwayat akan muncul setelah ESP32 mengirimkan sampel telemetry.</div>}
              <div className="chart-summary"><span><b className="summary-mark" /> {demoMode ? "Stabil dalam rentang operasi" : "Menampilkan data perangkat langsung"}</span><span>{demoMode ? <>Rata-rata <strong>38.9 °C</strong></> : "Riwayat belum tersedia"}</span></div>
            </section>

            <section className="panel mode-panel" id="controls">
              <div className="panel-heading"><div><h2>Kontrol kipas</h2><p>Pilih cara mengatur kecepatan</p></div>{isAdmin && <span className="admin-only"><Icon name="shield" size={13} /> ADMIN</span>}</div>
              <div className="mode-tabs" role="group" aria-label="Mode kontrol kipas">
                {(["manual", "slow", "fast", "ultra"] as Mode[]).map((value) => <button type="button" key={value} disabled={!isAdmin} className={`mode-tab ${mode === value ? "selected" : ""}`} onClick={() => { setMode(value); if (!demoMode) void updateDeviceConfig({ mode: value }); if (value !== "manual") announce(`Profil ${curvePresets[value].label} dipilih.`); }} aria-pressed={mode === value}>{value === "manual" ? "Manual" : curvePresets[value].label}</button>)}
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
                  <polyline points={curveDraft.map((p, i) => i % 2 === 0 ? `${36 + ((p - 30) / 60) * 314},${129 - (curveDraft[i + 1] / 100) * 111}` : "").filter(Boolean).join(" ")} className={`curve-line ${mode}`} />
                  {curveDraft.map((p, i) => i % 2 === 0 ? <circle key={i} cx={36 + ((p - 30) / 60) * 314} cy={129 - (curveDraft[i + 1] / 100) * 111} r="3.5" className={`curve-point ${mode}`} /> : null)}
                </svg>
                {mode !== "manual" && <button type="button" className="edit-curve" onClick={() => { if (editingCurve) saveCurve(); else { setEditingCurve(true); announce("Atur titik suhu dan kecepatan kurva."); } }}>{editingCurve ? "Simpan perubahan" : "Atur kurva"}<Icon name="arrow" size={14} /></button>}
                {editingCurve && <div className="curve-editor" aria-label="Editor kurva fan">
                  {Array.from({ length: curveDraft.length / 2 }, (_, pointIndex) => <div className="curve-editor-row" key={pointIndex}>
                    <label htmlFor={`curve-temp-${pointIndex}`}>Titik {pointIndex + 1}<input id={`curve-temp-${pointIndex}`} type="number" min="30" max="90" value={curveDraft[pointIndex * 2]} onChange={event => editCurvePoint(pointIndex * 2, "temperature", Number(event.target.value))} /><span>°C</span></label>
                    <label htmlFor={`curve-speed-${pointIndex}`}>Kecepatan <strong>{curveDraft[pointIndex * 2 + 1]}%</strong><input id={`curve-speed-${pointIndex}`} type="range" min="0" max="100" value={curveDraft[pointIndex * 2 + 1]} onChange={event => editCurvePoint(pointIndex * 2, "speed", Number(event.target.value))} /></label>
                  </div>)}
                </div>}
              </div>
              {mode === "manual" && <div className="range-control"><div className="range-label"><label htmlFor="fan-speed">Kecepatan kipas</label><strong>{displayedFanSpeed}%</strong></div><input id="fan-speed" type="range" min="0" max="100" value={fanSpeed} onChange={e => { setFanSpeed(Number(e.target.value)); if (!demoMode) void updateDeviceConfig({ manual_fan_speed_pct: Number(e.target.value) }); }} disabled={!isAdmin || !fanOn} /><div className="range-ends"><span>0%</span><span>100%</span></div></div>}
              <div className="control-footer"><span><Icon name="bolt" size={14} /> {demoMode ? "Kontrol simulasi lokal" : "Konfigurasi tersimpan di Supabase"}</span><span className="status-sent">{demoMode ? "SIMULASI" : "REALTIME"}</span></div>
            </section>
          </div>

          <section className="panel equipment-panel">
            <div className="panel-heading equipment-heading"><div><h2>Perangkat</h2><p>Kontrol daya dan kecepatan output</p></div>{isAdmin && <span className="admin-only"><Icon name="shield" size={13} /> ADMIN</span>}</div>
            <div className="equipment-row">
              <div className="equipment-main"><span className={`equipment-icon ${displayedMotorOn ? "active-icon" : ""}`}><Icon name="motor" size={19} /></span><span><strong>Motor getar</strong><small>Output motor</small></span><span className={`power-state ${displayedMotorOn ? "on" : "off"}`}><i />{displayedMotorOn ? "Aktif" : "Nonaktif"}</span></div>
              <div className="equipment-control"><span className="speed-label">KECEPATAN <strong>{displayedMotorOn ? displayedMotorSpeed : 0}%</strong></span><input aria-label="Kecepatan motor" type="range" min="0" max="100" value={motorSpeed} onChange={e => { setMotorSpeed(Number(e.target.value)); if (!demoMode) void updateDeviceConfig({ manual_motor_speed_pct: Number(e.target.value) }); }} disabled={!isAdmin || !motorOn} /><button type="button" disabled={!isAdmin} className={`power-toggle ${motorOn ? "is-on" : ""}`} aria-pressed={motorOn} onClick={() => { const next = !motorOn; setMotorOn(next); if (!demoMode) void updateDeviceConfig({ motor_enabled: next }); announce(`Motor ${next ? "dinyalakan" : "dimatikan"}${demoMode ? " pada simulasi" : ""}.`); }}>{motorOn ? "MATIKAN" : "NYALAKAN"}</button></div>
            </div>
            <div className="equipment-row">
              <div className="equipment-main"><span className={`equipment-icon ${displayedFanOn ? "active-icon" : ""}`}><Icon name="fan" size={19} /></span><span><strong>Kipas pendingin</strong><small>Output kipas</small></span><span className={`power-state ${displayedFanOn ? "on" : "off"}`}><i />{displayedFanOn ? "Aktif" : "Nonaktif"}</span></div>
              <div className="equipment-control"><span className="speed-label">KECEPATAN <strong>{displayedFanOn ? displayedFanSpeed : 0}%</strong></span><input aria-label="Kecepatan kipas" type="range" min="0" max="100" value={fanSpeed} onChange={e => { const speed = Number(e.target.value); setFanSpeed(speed); setMode("manual"); if (!demoMode) void updateDeviceConfig({ mode: "manual", manual_fan_speed_pct: speed }); }} disabled={!isAdmin || !fanOn || mode !== "manual"} /><button type="button" disabled={!isAdmin} className={`power-toggle ${fanOn ? "is-on" : ""}`} aria-pressed={fanOn} onClick={() => { const next = !fanOn; setFanOn(next); if (!demoMode) void updateDeviceConfig({ fan_enabled: next }); announce(`Kipas ${next ? "dinyalakan" : "dimatikan"}${demoMode ? " pada simulasi" : ""}.`); }}>{fanOn ? "MATIKAN" : "NYALAKAN"}</button></div>
            </div>
          </section>

          <footer className="page-foot"><span>ROTOR CONSOLE <i>·</i> VERSI PROTOTIPE</span><span><span className="foot-indicator" /> {demoMode ? "Perangkat demo aktif" : connectionLabel}</span></footer>
        </div>
      </section>
      {toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}</div>}
    </main>
  );
}
