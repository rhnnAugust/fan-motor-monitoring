"use client";

import { useEffect, useState } from "react";
import { AppShell, useAppUser } from "@/app/components/app-shell";
import { Icon } from "@/app/components/ui-icon";
import { onValue, ref, update as updateDatabase } from "firebase/database";
import { firebaseDatabase } from "@/lib/firebase/client";

type Config = { manual_motor_speed_pct: number; fan_enabled: boolean; motor_enabled: boolean; revision: number };
type DeviceState = { fan_on: boolean; motor_on: boolean; motor_speed_pct: number; temperature_c: number | null; applied_config_revision: number; received_at: string };
const defaults: Config = { manual_motor_speed_pct: 0, fan_enabled: false, motor_enabled: false, revision: 0 };

function AnimatedEquipment({ fan, active, speed }: { fan: boolean; active: boolean; speed: number }) {
  return <span className={`control-equipment-icon ${active && speed > 0 ? "spinning" : ""}`} style={{ "--spin-duration": `${Math.max(.28, 3 - speed / 38)}s`, "--vibration-distance": `${0.6 + speed / 100 * 1.3}px` } as React.CSSProperties}><Icon name={fan ? "fan" : "motor"} size={26} /></span>;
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

  useEffect(() => {
    if (demoMode || !firebaseDatabase) return;
    let configReady = false; let stateReady = false;
    const configUnsub = onValue(ref(firebaseDatabase, "device/config"), snapshot => { if (snapshot.exists()) setConfig({ ...defaults, ...snapshot.val() } as Config); configReady = true; if (stateReady) setLoaded(true); setLoadError(""); }, () => { setLoadError("Konfigurasi Firebase belum dapat dimuat. Periksa Database Rules."); setLoaded(true); });
    const stateUnsub = onValue(ref(firebaseDatabase, "device/state"), snapshot => { setState(snapshot.exists() ? snapshot.val() as DeviceState : null); stateReady = true; if (configReady) setLoaded(true); }, () => { setLoadError("Status perangkat belum dapat dimuat dari Firebase."); setLoaded(true); });
    const freshnessTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { configUnsub(); stateUnsub(); window.clearInterval(freshnessTimer); };
  }, [demoMode]);

  function update(next: Partial<Config>) { setConfig(current => ({ ...current, ...next })); setNotice(""); }
  async function save() {
    if (!isAdmin) return;
    if (demoMode || !firebaseDatabase) { setNotice("Firebase belum dikonfigurasi."); return; }
    setSaving(true);
    const nextRevision = config.revision + 1;
    try { await updateDatabase(ref(firebaseDatabase, "device/config"), {
      mode: null,
      manual_fan_speed_pct: null,
      temperature_curve: null,
      manual_motor_speed_pct: config.manual_motor_speed_pct,
      fan_enabled: config.fan_enabled,
      motor_enabled: config.motor_enabled,
      revision: nextRevision,
      updated_at: new Date().toISOString(),
    }); setConfig(current => ({ ...current, revision: nextRevision })); setNotice(`Konfigurasi r${nextRevision} tersimpan. Menunggu ESP8266 menerapkannya.`); }
    catch { setNotice("Perubahan gagal disimpan. Periksa Firebase Database Rules dan koneksi."); }
    finally { setSaving(false); }
  }

  const acknowledged = state && config.revision > 0 && state.applied_config_revision >= config.revision;
  const deviceOnline = demoMode || Boolean(state && now > 0 && now - new Date(state.received_at).getTime() < 15000);
  const actualFeedbackAvailable = Boolean(deviceOnline && state && config.revision > 0 && state.applied_config_revision >= config.revision);
  const motorVisualSpeed = actualFeedbackAvailable && state ? state.motor_speed_pct : config.manual_motor_speed_pct;
  const fanVisualActive = actualFeedbackAvailable && state ? state.fan_on : config.fan_enabled;
  const motorVisualActive = actualFeedbackAvailable && state ? state.motor_on && state.motor_speed_pct > 0 : config.motor_enabled && config.manual_motor_speed_pct > 0;
  const fanVisualCaption = actualFeedbackAvailable && state ? state.fan_on ? "Aktual · ON" : "Aktual · OFF" : config.fan_enabled ? "Target · ON" : "Target · OFF";
  const motorVisualCaption = actualFeedbackAvailable && state ? state.motor_on ? `Aktual · ${state.motor_speed_pct}%` : "Aktual · mati" : config.motor_enabled ? `Preview target · ${config.manual_motor_speed_pct}%` : "Target · mati";

  return <AppShell title="Kontrol perangkat" subtitle="Kipas ON/OFF dan kecepatan motor.">
    {!isAdmin && <div className="read-only-note">Akun viewer hanya dapat melihat status. Hubungi admin untuk mengubah konfigurasi.</div>}
    {!loaded && <div className="control-skeleton" aria-label="Memuat kontrol"><i/><span/><b/></div>}
    {loadError && <div className="inline-notice error" role="alert"><span>{loadError}</span></div>}
    <section className="output-visualization-section">
      <div className="section-heading"><div><h2>Visual output</h2><p>Menampilkan target ON/OFF kipas dan level motor.</p></div></div>
      <div className="output-visualization-grid">
        <article className="output-visualization-card fan-card"><div className="visualization-motion-area"><span className="visualization-grille"/><span className={`visualization-device fan ${fanVisualActive ? "active" : ""}`}><Icon name="fan" size={112}/></span><span className={`visualization-led ${fanVisualActive ? "active" : ""}`} /></div><div className="visualization-copy"><div><h3>Kipas pendingin</h3><span className={`visualization-state ${actualFeedbackAvailable ? "actual" : "target"}`}>{actualFeedbackAvailable ? "Aktual" : "Target"}</span></div><p>{fanVisualCaption}</p></div></article>
        <article className="output-visualization-card motor-card"><div className="visualization-motion-area"><span className={`visualization-device motor ${motorVisualActive ? "active" : ""}`} style={{ "--spin-duration": `${Math.max(.28, 1.1 - motorVisualSpeed / 130)}s`, "--vibration-distance": `${.6 + motorVisualSpeed / 100 * 1.5}px` } as React.CSSProperties}><Icon name="motor" size={108}/></span><span className={`visualization-led ${motorVisualActive ? "active" : ""}`} /></div><div className="visualization-copy"><div><h3>Motor getar</h3><span className={`visualization-state ${actualFeedbackAvailable ? "actual" : "target"}`}>{actualFeedbackAvailable ? "Aktual" : "Preview target"}</span></div><p>{motorVisualCaption}</p><div className="visualization-speed"><strong>{motorVisualSpeed}<span>%</span></strong><div><i style={{ width: `${motorVisualSpeed}%` }} /></div></div></div></article>
      </div>
      {!actualFeedbackAvailable && !demoMode && <p className="visualization-note">Animasi menunjukkan target konfigurasi. Gerakan fisik belum dikonfirmasi ESP8266; feedback aktual tampil setelah applied_config_revision diperbarui.</p>}
    </section>

    <section className="actuator-section">
      <div className="section-heading"><div><h2>Output perangkat</h2><p>Kipas hanya ON/OFF; kecepatan motor tetap dapat diatur.</p></div></div>
      <div className="actuator-list">
        <article className="actuator-card"><div className="actuator-card-heading"><AnimatedEquipment fan active={fanVisualActive} speed={fanVisualActive ? 100 : 0} /><div><h3>Kipas pendingin</h3><p>{actualFeedbackAvailable && state ? state.fan_on ? "Aktual · ON" : "Aktual · OFF" : config.fan_enabled ? "Target · ON" : "Target · OFF"}</p></div><label className={`switch-control ${config.fan_enabled ? "on" : ""}`}><input type="checkbox" checked={config.fan_enabled} disabled={!isAdmin} onChange={event => update({ fan_enabled: event.target.checked })} /><span aria-hidden="true" /><b>{config.fan_enabled ? "ON" : "OFF"}</b></label></div>
        </article>
        <article className="actuator-card"><div className="actuator-card-heading"><AnimatedEquipment fan={false} active={Boolean((demoMode ? config.motor_enabled : deviceOnline && state?.motor_on) && (state?.motor_speed_pct ?? config.manual_motor_speed_pct) > 0)} speed={state?.motor_speed_pct ?? config.manual_motor_speed_pct} /><div><h3>Motor getar</h3><p>{state ? deviceOnline ? state.motor_on ? `Berjalan · ${state.motor_speed_pct}%` : "Mati" : "Status terakhir · offline" : config.motor_enabled ? "Diaktifkan di konfigurasi" : "Belum ada data"}</p></div><label className={`switch-control ${config.motor_enabled ? "on" : ""}`}><input type="checkbox" checked={config.motor_enabled} disabled={!isAdmin} onChange={event => update({ motor_enabled: event.target.checked })} /><span aria-hidden="true" /><b>{config.motor_enabled ? "Aktif" : "Mati"}</b></label></div>
          <div className="actuator-slider"><div><label htmlFor="motor-speed-control">Kecepatan motor</label><strong>{config.manual_motor_speed_pct}%</strong></div><input id="motor-speed-control" type="range" min="0" max="100" value={config.manual_motor_speed_pct} disabled={!isAdmin || !config.motor_enabled} onChange={event => update({ manual_motor_speed_pct: Number(event.target.value) })} /><div className="range-caption"><span>0%</span><span>100%</span></div></div>
        </article>
      </div>
      <p className="visualization-note">Perintah kipas disimpan sebagai ON/OFF. Kipas fisik belum dapat dikendalikan sampai pin dan driver kipas ditentukan di hardware.</p>
    </section>
    <section className="save-control-bar"><div><strong>{acknowledged ? "ESP8266 sudah menerapkan konfigurasi" : "Konfigurasi belum dikonfirmasi perangkat"}</strong><span>{demoMode ? "Mode simulasi tidak mengirim perintah ke hardware." : "Status diterapkan menunggu ESP8266 memperbarui applied_config_revision."}</span></div><button type="button" className="primary-button" onClick={save} disabled={!isAdmin || saving || !loaded || Boolean(loadError)}>{saving ? "Menyimpan…" : "Simpan konfigurasi"}</button></section>
    {notice && <div className="inline-notice" role="status">{notice}</div>}
  </AppShell>;
}
