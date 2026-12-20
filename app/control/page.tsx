"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell, useAppUser } from "@/app/components/app-shell";
import { Icon } from "@/app/components/ui-icon";
import { supabase } from "@/lib/supabase/client";

type Mode = "manual" | "slow" | "fast" | "ultra";
type Point = { temperature: number; speed: number };
type Config = { mode: Mode; manual_fan_speed_pct: number; manual_motor_speed_pct: number; fan_enabled: boolean; motor_enabled: boolean; temperature_curve: { points: Point[] }; revision: number };
type DeviceState = { fan_on: boolean; fan_speed_pct: number; motor_on: boolean; motor_speed_pct: number; temperature_c: number | null; applied_config_revision: number; received_at: string };
const presets: Record<Exclude<Mode, "manual">, Point[]> = {
  slow: [{ temperature: 30, speed: 0 }, { temperature: 42, speed: 22 }, { temperature: 51, speed: 43 }, { temperature: 63, speed: 69 }, { temperature: 75, speed: 88 }, { temperature: 90, speed: 100 }],
  fast: [{ temperature: 30, speed: 0 }, { temperature: 42, speed: 38 }, { temperature: 51, speed: 64 }, { temperature: 63, speed: 83 }, { temperature: 75, speed: 96 }, { temperature: 90, speed: 100 }],
  ultra: [{ temperature: 30, speed: 0 }, { temperature: 42, speed: 55 }, { temperature: 51, speed: 78 }, { temperature: 63, speed: 96 }, { temperature: 75, speed: 100 }, { temperature: 90, speed: 100 }],
};
const defaults: Config = { mode: "manual", manual_fan_speed_pct: 0, manual_motor_speed_pct: 0, fan_enabled: false, motor_enabled: false, temperature_curve: { points: presets.fast }, revision: 0 };

function AnimatedEquipment({ fan, active, speed }: { fan: boolean; active: boolean; speed: number }) {
  return <span className={`control-equipment-icon ${active && speed > 0 ? "spinning" : ""}`} style={{ "--spin-duration": `${Math.max(.28, 3 - speed / 38)}s`, "--vibration-distance": `${0.6 + speed / 100 * 1.3}px` } as React.CSSProperties}><Icon name={fan ? "fan" : "motor"} size={26} /></span>;
}

function Curve({ points, mode }: { points: Point[]; mode: Mode }) {
  const coords = points.map(point => `${38 + (point.temperature - 30) / 60 * 320},${132 - point.speed / 100 * 108}`).join(" ");
  return <svg className="response-curve" viewBox="0 0 372 158" role="img" aria-label="Kurva kecepatan kipas terhadap temperatur">
    {[0, 1, 2, 3].map(row => <line key={row} x1="38" x2="358" y1={24 + row * 36} y2={24 + row * 36} className="curve-gridline" />)}
    <line x1="38" x2="38" y1="24" y2="132" className="curve-axisline"/><line x1="38" x2="358" y1="132" y2="132" className="curve-axisline"/>
    <text x="1" y="28" className="curve-axislabel">100%</text><text x="12" y="136" className="curve-axislabel">0%</text><text x="36" y="151" className="curve-axislabel">30°</text><text x="183" y="151" className="curve-axislabel">60°</text><text x="331" y="151" className="curve-axislabel">90°C</text>
    <polyline points={coords} className={`curve-line curve-${mode}`} />{points.map((point, index) => <circle key={index} cx={38 + (point.temperature - 30) / 60 * 320} cy={132 - point.speed / 100 * 108} r="4" className={`curve-point curve-${mode}`} />)}
  </svg>;
}

function curveSpeedAt(points: Point[], temperature: number | null) {
  if (temperature === null || points.length === 0) return null;
  if (temperature <= points[0].temperature) return points[0].speed;
  for (let index = 1; index < points.length; index++) {
    const right = points[index]; const left = points[index - 1];
    if (temperature <= right.temperature) {
      const ratio = (temperature - left.temperature) / (right.temperature - left.temperature || 1);
      return Math.round(left.speed + ratio * (right.speed - left.speed));
    }
  }
  return points[points.length - 1].speed;
}

export default function ControlPage() {
  const { demoMode, user } = useAppUser();
  const isAdmin = demoMode || user?.role === "admin";
  const [config, setConfig] = useState<Config>(defaults);
  const [state, setState] = useState<DeviceState | null>(null);
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(demoMode);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [editCurve, setEditCurve] = useState(false);

  const load = useCallback(async () => {
    if (demoMode || !supabase) return;
    const [{ data: configData, error: configError }, { data: deviceData, error: stateError }] = await Promise.all([
      supabase.from("device_config").select("*").eq("device_id", "motor-main").maybeSingle(),
      supabase.from("device_state").select("fan_on, fan_speed_pct, motor_on, motor_speed_pct, temperature_c, applied_config_revision, received_at").eq("device_id", "motor-main").maybeSingle(),
    ]);
    if (configError || stateError) setLoadError("Konfigurasi atau status belum dapat dimuat. Periksa koneksi dan izin Supabase.");
    else { setLoadError(""); if (configData) setConfig(configData as Config); }
    setState(deviceData as DeviceState | null);
    setLoaded(true);
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads Supabase config after route mount.
    void load();
    const configChannel = supabase?.channel("control-device-config").on("postgres_changes", { event: "*", schema: "public", table: "device_config", filter: "device_id=eq.motor-main" }, payload => setConfig(payload.new as Config)).subscribe();
    const stateChannel = supabase?.channel("control-device-state").on("postgres_changes", { event: "*", schema: "public", table: "device_state", filter: "device_id=eq.motor-main" }, payload => setState(payload.new as DeviceState)).subscribe();
    const freshnessTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { if (supabase && configChannel) void supabase.removeChannel(configChannel); if (supabase && stateChannel) void supabase.removeChannel(stateChannel); window.clearInterval(freshnessTimer); };
  }, [demoMode, load]);

  function update(next: Partial<Config>) { setConfig(current => ({ ...current, ...next })); setNotice(""); }
  async function save() {
    if (!isAdmin) return;
    if (config.mode !== "manual") {
      const points = config.temperature_curve.points;
      if (points.some(point => point.temperature < 30 || point.temperature > 90 || point.speed < 0 || point.speed > 100) || points.some((point, index) => index > 0 && point.temperature <= points[index - 1].temperature)) {
        setNotice("Periksa kembali kurva: suhu harus naik berurutan pada rentang 30–90 °C."); return;
      }
    }
    if (demoMode || !supabase) { setNotice("Perubahan tersimpan pada simulasi."); return; }
    setSaving(true);
    const { data: { user: authUser } } = await supabase.auth.getUser();
    const nextRevision = config.revision + 1;
    const { error } = await supabase.from("device_config").update({
      mode: config.mode,
      manual_fan_speed_pct: config.manual_fan_speed_pct,
      manual_motor_speed_pct: config.manual_motor_speed_pct,
      fan_enabled: config.fan_enabled,
      motor_enabled: config.motor_enabled,
      temperature_curve: config.temperature_curve,
      revision: nextRevision,
      updated_by: authUser?.id,
      updated_at: new Date().toISOString(),
    }).eq("device_id", "motor-main");
    setSaving(false);
    if (error) setNotice("Perubahan gagal disimpan. Cek koneksi atau izin admin.");
    else { setConfig(current => ({ ...current, revision: nextRevision })); setNotice(`Konfigurasi r${nextRevision} tersimpan. Menunggu ESP32 menerapkannya.`); }
  }

  const acknowledged = state && config.revision > 0 && state.applied_config_revision >= config.revision;
  const deviceOnline = demoMode || Boolean(state && now > 0 && now - new Date(state.received_at).getTime() < 15000);
  const actualFeedbackAvailable = Boolean(deviceOnline && state && config.revision > 0 && state.applied_config_revision >= config.revision);
  const points = config.temperature_curve.points?.length ? config.temperature_curve.points : defaults.temperature_curve.points;
  const freshTemperature = deviceOnline ? state?.temperature_c ?? (demoMode ? 39.6 : null) : null;
  const automaticFanTarget = curveSpeedAt(points, freshTemperature);
  const fanTargetSpeed = config.mode === "manual" ? config.manual_fan_speed_pct : automaticFanTarget;
  const fanVisualSpeed = actualFeedbackAvailable && state ? state.fan_speed_pct : fanTargetSpeed ?? 0;
  const motorVisualSpeed = actualFeedbackAvailable && state ? state.motor_speed_pct : config.manual_motor_speed_pct;
  const fanVisualActive = actualFeedbackAvailable && state ? state.fan_on && state.fan_speed_pct > 0 : config.fan_enabled && (fanTargetSpeed ?? 0) > 0;
  const motorVisualActive = actualFeedbackAvailable && state ? state.motor_on && state.motor_speed_pct > 0 : config.motor_enabled && config.manual_motor_speed_pct > 0;
  const fanVisualCaption = actualFeedbackAvailable && state ? state.fan_on ? `Aktual · ${state.fan_speed_pct}%` : "Aktual · mati" : config.mode !== "manual" && fanTargetSpeed === null ? "Menunggu suhu motor" : config.fan_enabled ? `Preview target · ${fanTargetSpeed ?? 0}%` : "Target · mati";
  const motorVisualCaption = actualFeedbackAvailable && state ? state.motor_on ? `Aktual · ${state.motor_speed_pct}%` : "Aktual · mati" : config.motor_enabled ? `Preview target · ${config.manual_motor_speed_pct}%` : "Target · mati";

  return <AppShell title="Kontrol perangkat" subtitle="Atur cara kipas dan motor bekerja.">
    {!isAdmin && <div className="read-only-note">Akun viewer hanya dapat melihat status. Hubungi admin untuk mengubah konfigurasi.</div>}
    {!loaded && <div className="control-skeleton" aria-label="Memuat kontrol"><i/><span/><b/></div>}
    {loadError && <div className="inline-notice error" role="alert"><span>{loadError}</span><button type="button" className="quiet-button" onClick={() => { setLoaded(false); void load(); }}>Coba lagi</button></div>}
    <section className="control-mode-section">
      <div className="section-heading"><div><h2>Respons kipas</h2><p>Pilih kontrol manual atau kurva otomatis berdasarkan suhu motor.</p></div></div>
      <div className="mode-options" role="group" aria-label="Mode kontrol kipas">
        {(["manual", "slow", "fast", "ultra"] as Mode[]).map(mode => <button key={mode} type="button" disabled={!isAdmin} onClick={() => update({ mode, ...(mode !== "manual" && !editCurve ? { temperature_curve: { points: presets[mode] } } : {}) })} className={`mode-option ${config.mode === mode ? "selected" : ""}`} aria-pressed={config.mode === mode}>
          <strong>{mode === "manual" ? "Manual" : mode[0].toUpperCase() + mode.slice(1)}</strong><span>{mode === "manual" ? "Atur kecepatan langsung" : mode === "slow" ? "Kipas naik bertahap" : mode === "fast" ? "Pendinginan responsif" : "Pendinginan maksimum"}</span>
        </button>)}
      </div>
      {config.mode !== "manual" && <div className="curve-panel">
        <div className="curve-panel-heading"><div><h3>Kurva suhu ke kecepatan</h3><p>{editCurve ? "Edit titik kurva yang ingin digunakan." : "Kecepatan kipas berubah mengikuti temperatur motor."}</p></div><button type="button" disabled={!isAdmin} className="quiet-button" onClick={() => setEditCurve(value => !value)}>{editCurve ? "Selesai edit" : "Edit kurva"}</button></div>
        <Curve points={points} mode={config.mode} />
        {editCurve && <div className="curve-point-list">{points.map((point, index) => <div className="curve-point-row" key={index}><label>Suhu titik {index + 1}<input type="number" min="30" max="90" value={point.temperature} disabled={!isAdmin} onChange={event => { const next = [...points]; next[index] = { ...point, temperature: Number(event.target.value) }; update({ temperature_curve: { points: next } }); }} /><span>°C</span></label><label>Kecepatan kipas <strong>{point.speed}%</strong><input type="range" min="0" max="100" value={point.speed} disabled={!isAdmin} onChange={event => { const next = [...points]; next[index] = { ...point, speed: Number(event.target.value) }; update({ temperature_curve: { points: next } }); }} /></label></div>)}</div>}
      </div>}
    </section>

    <section className="output-visualization-section">
      <div className="section-heading"><div><h2>Visual output</h2><p>Putaran mengikuti target konfigurasi atau feedback aktual perangkat.</p></div></div>
      <div className="output-visualization-grid">
        <article className="output-visualization-card fan-card"><div className="visualization-motion-area"><span className="visualization-grille"/><span className={`visualization-device fan ${fanVisualActive ? "active" : ""}`} style={{ "--spin-duration": `${Math.max(.28, 3 - fanVisualSpeed / 38)}s` } as React.CSSProperties}><Icon name="fan" size={112}/></span><span className={`visualization-led ${fanVisualActive ? "active" : ""}`} /></div><div className="visualization-copy"><div><h3>Kipas pendingin</h3><span className={`visualization-state ${actualFeedbackAvailable ? "actual" : "target"}`}>{actualFeedbackAvailable ? "Aktual" : "Preview target"}</span></div><p>{fanVisualCaption}</p><div className="visualization-speed"><strong>{fanVisualSpeed}<span>%</span></strong><div><i style={{ width: `${fanVisualSpeed}%` }} /></div></div></div></article>
        <article className="output-visualization-card motor-card"><div className="visualization-motion-area"><span className={`visualization-device motor ${motorVisualActive ? "active" : ""}`} style={{ "--spin-duration": `${Math.max(.28, 1.1 - motorVisualSpeed / 130)}s`, "--vibration-distance": `${.6 + motorVisualSpeed / 100 * 1.5}px` } as React.CSSProperties}><Icon name="motor" size={108}/></span><span className={`visualization-led ${motorVisualActive ? "active" : ""}`} /></div><div className="visualization-copy"><div><h3>Motor getar</h3><span className={`visualization-state ${actualFeedbackAvailable ? "actual" : "target"}`}>{actualFeedbackAvailable ? "Aktual" : "Preview target"}</span></div><p>{motorVisualCaption}</p><div className="visualization-speed"><strong>{motorVisualSpeed}<span>%</span></strong><div><i style={{ width: `${motorVisualSpeed}%` }} /></div></div></div></article>
      </div>
      {!actualFeedbackAvailable && !demoMode && <p className="visualization-note">Animasi menunjukkan target konfigurasi. Gerakan fisik belum dikonfirmasi ESP32; feedback aktual tampil setelah applied_config_revision diperbarui.</p>}
    </section>

    <section className="actuator-section">
      <div className="section-heading"><div><h2>Output perangkat</h2><p>Aktifkan output dan atur level manual.</p></div></div>
      <div className="actuator-list">
        <article className="actuator-card"><div className="actuator-card-heading"><AnimatedEquipment fan active={Boolean((demoMode ? config.fan_enabled : deviceOnline && state?.fan_on) && (state?.fan_speed_pct ?? config.manual_fan_speed_pct) > 0)} speed={state?.fan_speed_pct ?? config.manual_fan_speed_pct} /><div><h3>Kipas pendingin</h3><p>{state ? deviceOnline ? state.fan_on ? `Berjalan · ${state.fan_speed_pct}%` : "Mati" : "Status terakhir · offline" : config.fan_enabled ? "Diaktifkan di konfigurasi" : "Belum ada data"}</p></div><label className={`switch-control ${config.fan_enabled ? "on" : ""}`}><input type="checkbox" checked={config.fan_enabled} disabled={!isAdmin} onChange={event => update({ fan_enabled: event.target.checked })} /><span aria-hidden="true" /><b>{config.fan_enabled ? "Aktif" : "Mati"}</b></label></div>
          <div className="actuator-slider"><div><label htmlFor="fan-speed-control">Kecepatan manual</label><strong>{config.manual_fan_speed_pct}%</strong></div><input id="fan-speed-control" type="range" min="0" max="100" value={config.manual_fan_speed_pct} disabled={!isAdmin || config.mode !== "manual" || !config.fan_enabled} onChange={event => update({ manual_fan_speed_pct: Number(event.target.value) })} /><div className="range-caption"><span>0%</span><span>100%</span></div>{config.mode !== "manual" && <small>Kecepatan diatur oleh kurva otomatis.</small>}</div>
        </article>
        <article className="actuator-card"><div className="actuator-card-heading"><AnimatedEquipment fan={false} active={Boolean((demoMode ? config.motor_enabled : deviceOnline && state?.motor_on) && (state?.motor_speed_pct ?? config.manual_motor_speed_pct) > 0)} speed={state?.motor_speed_pct ?? config.manual_motor_speed_pct} /><div><h3>Motor getar</h3><p>{state ? deviceOnline ? state.motor_on ? `Berjalan · ${state.motor_speed_pct}%` : "Mati" : "Status terakhir · offline" : config.motor_enabled ? "Diaktifkan di konfigurasi" : "Belum ada data"}</p></div><label className={`switch-control ${config.motor_enabled ? "on" : ""}`}><input type="checkbox" checked={config.motor_enabled} disabled={!isAdmin} onChange={event => update({ motor_enabled: event.target.checked })} /><span aria-hidden="true" /><b>{config.motor_enabled ? "Aktif" : "Mati"}</b></label></div>
          <div className="actuator-slider"><div><label htmlFor="motor-speed-control">Kecepatan motor</label><strong>{config.manual_motor_speed_pct}%</strong></div><input id="motor-speed-control" type="range" min="0" max="100" value={config.manual_motor_speed_pct} disabled={!isAdmin || !config.motor_enabled} onChange={event => update({ manual_motor_speed_pct: Number(event.target.value) })} /><div className="range-caption"><span>0%</span><span>100%</span></div></div>
        </article>
      </div>
    </section>
    <section className="save-control-bar"><div><strong>{acknowledged ? "ESP32 sudah menerapkan konfigurasi" : "Konfigurasi belum dikonfirmasi perangkat"}</strong><span>{demoMode ? "Mode simulasi tidak mengirim perintah ke hardware." : "Status diterapkan menunggu ESP32 memperbarui applied_config_revision."}</span></div><button type="button" className="primary-button" onClick={save} disabled={!isAdmin || saving || !loaded || Boolean(loadError)}>{saving ? "Menyimpan…" : "Simpan konfigurasi"}</button></section>
    {notice && <div className="inline-notice" role="status">{notice}</div>}
  </AppShell>;
}
