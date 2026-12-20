"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell, useAppUser } from "@/app/components/app-shell";
import { Icon } from "@/app/components/ui-icon";
import { supabase } from "@/lib/supabase/client";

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

function ActivityIcon({ name, active, speed }: { name: "fan" | "motor"; active: boolean; speed: number }) {
  const duration = `${Math.max(0.28, 3 - speed / 38)}s`;
  const vibration = `${0.6 + speed / 100 * 1.3}px`;
  return <span className={`activity-icon ${name} ${active && speed > 0 ? "spinning" : ""}`} style={{ "--spin-duration": duration, "--vibration-distance": vibration } as React.CSSProperties}><Icon name={name} size={27} /></span>;
}

function Metric({ label, value, unit, name, note }: { label: string; value: string; unit?: string; name: "temperature" | "humidity" | "vibration"; note: string }) {
  return <article className="overview-metric"><div className="overview-metric-head"><span className="overview-metric-icon"><Icon name={name} size={20} /></span><h2>{label}</h2></div><p className="overview-metric-value">{value}<span>{unit}</span></p><p className="overview-metric-note">{note}</p></article>;
}

export default function Dashboard() {
  const { demoMode } = useAppUser();
  const [state, setState] = useState<DeviceState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    if (demoMode || !supabase) return;
    const { data, error } = await supabase.from("device_state").select("*").eq("device_id", "motor-main").maybeSingle();
    if (error) setLoadError(true);
    else { setLoadError(false); setState(data as DeviceState | null); }
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches and synchronizes remote device state after mount.
    void load();
    const channel = supabase?.channel("overview-device-state")
      .on("postgres_changes", { event: "*", schema: "public", table: "device_state", filter: "device_id=eq.motor-main" }, payload => setState(payload.new as DeviceState))
      .subscribe();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { if (channel && supabase) void supabase.removeChannel(channel); window.clearInterval(timer); };
  }, [demoMode, load]);

  const displayed = demoMode ? {
    temperature_c: 39.6, humidity_pct: 48, vibration_value: 0.18, vibration_unit: "g",
    fan_on: true, fan_speed_pct: 64, motor_on: true, motor_speed_pct: 38,
    received_at: new Date().toISOString(),
  } : state;
  const age = displayed ? now - new Date(displayed.received_at).getTime() : Infinity;
  const online = demoMode || age < 15000;
  const updatedText = demoMode ? "Simulasi" : displayed ? age < 60000 ? `Diperbarui ${Math.max(1, Math.floor(age / 1000))} dtk lalu` : `Diperbarui ${new Date(displayed.received_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Belum ada telemetri";

  return <AppShell title="Ringkasan" subtitle="Kondisi motor dan kipas saat ini.">
    <section className={`device-status-panel ${online ? "online" : "offline"}`} aria-live="polite">
      <div className="device-status-main"><span className="device-status-led" /><div><strong>{loadError ? "Status tidak tersedia" : demoMode ? "Simulasi aktif" : online ? "Perangkat online" : "Perangkat offline"}</strong><span>{loadError ? "Gagal membaca status perangkat." : updatedText}</span></div></div>
      {loadError && <button type="button" className="quiet-button status-retry" onClick={() => void load()}>Coba lagi</button>}
      <span className="device-status-connection"><span />ESP32 <span className="connection-separator">·</span> Wi-Fi</span>
    </section>

    <section className="overview-metrics" aria-label="Pembacaan sensor terakhir">
      <Metric name="temperature" label="Suhu motor" value={displayed?.temperature_c?.toFixed(1) ?? "—"} unit="°C" note="Rentang referensi 30–70 °C" />
      <Metric name="humidity" label="Kelembapan" value={displayed?.humidity_pct?.toFixed(0) ?? "—"} unit="%" note="Kelembapan relatif" />
      <Metric name="vibration" label="Getaran" value={displayed?.vibration_value?.toFixed(2) ?? "—"} unit={displayed?.vibration_unit ?? ""} note={demoMode ? "Nilai contoh, sensor belum dipetakan" : "Unit dan skala mengikuti firmware"} />
    </section>

    <section className="overview-output-section">
      <div className="section-heading"><div><h2>Output</h2><p>Status terakhir dari perangkat</p></div><Link className="text-link" href="/control">Buka kontrol <Icon name="arrow" size={16} /></Link></div>
      <div className="output-list">
        <article className="output-card"><div className="output-card-main"><ActivityIcon name="fan" active={Boolean(displayed?.fan_on && online)} speed={displayed?.fan_speed_pct ?? 0} /><div><h3>Kipas pendingin</h3><p>{displayed?.fan_on ? "Berjalan" : "Mati"}</p></div></div><div className="output-reading"><strong>{displayed?.fan_on ? displayed?.fan_speed_pct : 0}<span>%</span></strong><span>kecepatan</span></div></article>
        <article className="output-card"><div className="output-card-main"><ActivityIcon name="motor" active={Boolean(displayed?.motor_on && online)} speed={displayed?.motor_speed_pct ?? 0} /><div><h3>Motor getar</h3><p>{displayed?.motor_on ? "Berjalan" : "Mati"}</p></div></div><div className="output-reading"><strong>{displayed?.motor_on ? displayed?.motor_speed_pct : 0}<span>%</span></strong><span>kecepatan</span></div></article>
      </div>
      {!online && !demoMode && <p className="offline-note"><Icon name="alert" size={17} /> Nilai yang tampil adalah pembacaan terakhir. Kipas dan motor mempertahankan kondisi terakhir saat ESP32 offline.</p>}
    </section>

    <section className="overview-next-grid">
      <Link href="/control" className="overview-next-card"><span className="overview-next-icon"><Icon name="control" size={21} /></span><span><strong>Atur perangkat</strong><small>Mode otomatis, kurva suhu, dan kecepatan manual.</small></span><Icon name="chevron" size={17} /></Link>
      <Link href="/history" className="overview-next-card"><span className="overview-next-icon"><Icon name="history" size={21} /></span><span><strong>Lihat riwayat</strong><small>Tren suhu, kelembapan, getaran, dan output.</small></span><Icon name="chevron" size={17} /></Link>
    </section>
  </AppShell>;
}
