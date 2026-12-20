"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell, useAppUser } from "@/app/components/app-shell";
import { Icon } from "@/app/components/ui-icon";
import { supabase } from "@/lib/supabase/client";

type Sample = { id: number; sampled_at: string; temperature_c: number | null; humidity_pct: number | null; vibration_value: number | null; vibration_unit: string | null; fan_speed_pct: number; motor_speed_pct: number };
type MetricKey = "temperature_c" | "humidity_pct" | "vibration_value" | "fan_speed_pct" | "motor_speed_pct";
const metrics: { key: MetricKey; label: string; unit: string; color: string }[] = [
  { key: "temperature_c", label: "Suhu motor", unit: "°C", color: "#527a53" },
  { key: "humidity_pct", label: "Kelembapan", unit: "%", color: "#557d8d" },
  { key: "vibration_value", label: "Getaran", unit: "", color: "#b47a42" },
  { key: "fan_speed_pct", label: "Kecepatan kipas", unit: "%", color: "#66875d" },
  { key: "motor_speed_pct", label: "Kecepatan motor", unit: "%", color: "#9b6558" },
];

function HistoryChart({ samples, metric }: { samples: Sample[]; metric: typeof metrics[number] }) {
  const values = samples.map(sample => sample[metric.key]).filter((value): value is number => value !== null && Number.isFinite(value));
  if (values.length < 2) return <div className="history-empty-chart">Belum cukup data untuk membentuk grafik.</div>;
  const minValue = Math.min(...values); const maxValue = Math.max(...values);
  const padding = (maxValue - minValue) * .12 || Math.max(Math.abs(maxValue) * .08, 1);
  const min = minValue - padding; const max = maxValue + padding;
  const valid = samples.map(sample => ({ sample, value: sample[metric.key] })).filter((entry): entry is { sample: Sample; value: number } => entry.value !== null && Number.isFinite(entry.value));
  const coords = valid.map(({ value }, index) => `${index / (valid.length - 1) * 720},${220 - (value - min) / (max - min || 1) * 200}`).join(" ");
  const latest = valid[valid.length - 1];
  return <><div className="history-chart-legend"><span><i style={{ backgroundColor: metric.color }} />{metric.label}</span><strong>{latest.value.toFixed(2)} {metric.unit}</strong></div><svg className="history-chart" viewBox="0 0 720 236" role="img" aria-label={`Grafik ${metric.label} selama 30 menit, ${valid.length} sampel`}>
    {[20, 70, 120, 170, 220].map(y => <line key={y} x1="0" x2="720" y1={y} y2={y} className="history-gridline"/>)}
    <polyline points={coords} fill="none" stroke={metric.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx={720} cy={220 - (latest.value - min) / (max - min || 1) * 200} r="5" fill={metric.color}/>
  </svg><div className="history-chart-axis"><span>{new Date(valid[0].sample.sampled_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span><span>30 menit terakhir</span><span>{new Date(latest.sample.sampled_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span></div></>;
}

export default function HistoryPage() {
  const { demoMode } = useAppUser();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [metricKey, setMetricKey] = useState<MetricKey>("temperature_c");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const metric = metrics.find(item => item.key === metricKey) ?? metrics[0];
  const displayMetric = metric.key === "vibration_value" ? { ...metric, unit: samples.find(sample => sample.vibration_unit)?.vibration_unit ?? "" } : metric;
  const stats = useMemo(() => {
    const values = samples.map(sample => sample[metricKey]).filter((value): value is number => value !== null && Number.isFinite(value));
    if (!values.length) return null;
    return { min: Math.min(...values), max: Math.max(...values), average: values.reduce((sum, value) => sum + value, 0) / values.length };
  }, [samples, metricKey]);

  const load = useCallback(async () => {
    if (demoMode || !supabase) { setLoading(false); return; }
    setError("");
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data, error: queryError } = await supabase.from("telemetry_history").select("id, sampled_at, temperature_c, humidity_pct, vibration_value, vibration_unit, fan_speed_pct, motor_speed_pct").eq("device_id", "motor-main").gte("sampled_at", since).order("sampled_at", { ascending: true }).limit(1000);
    setLoading(false);
    if (queryError) setError("Riwayat belum bisa dimuat. Periksa migration telemetry_history dan izin aksesnya.");
    else { setSamples((data ?? []) as Sample[]); setUpdatedAt(new Date()); }
  }, [demoMode]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- performs the initial telemetry query after mount.
    void load();
    const timer = window.setInterval(() => { void load(); }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  return <AppShell title="Riwayat sensor" subtitle="Sampel telemetri yang diterima dalam 30 menit terakhir.">
    {demoMode && <div className="read-only-note">Mode demo tidak memiliki data riwayat perangkat.</div>}
    <section className="history-panel">
      <div className="history-panel-head"><div><h2>Tren telemetri</h2><p>{updatedAt ? `Diperbarui ${updatedAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Data otomatis diperbarui setiap 15 detik"}</p></div><button type="button" className="quiet-button" onClick={() => { setLoading(true); void load(); }} disabled={loading}>{loading ? "Memuat…" : "Muat ulang"}</button></div>
      <div className="history-metric-tabs" role="group" aria-label="Pilih sensor untuk grafik">{metrics.map(item => <button key={item.key} type="button" className={metricKey === item.key ? "active" : ""} onClick={() => setMetricKey(item.key)} aria-pressed={metricKey === item.key}>{item.label}</button>)}</div>
      {error ? <div className="history-empty-chart error" role="alert"><p>{error}</p><button type="button" className="quiet-button" onClick={() => { setLoading(true); void load(); }}>Coba lagi</button></div> : loading ? <div className="history-skeleton" aria-label="Memuat grafik"><i/><b/><span/></div> : samples.length < 2 ? <div className="history-empty-chart"><div><strong>Belum ada cukup riwayat</strong><p>Grafik akan terisi setelah ESP32 mengirim setidaknya dua sampel ke telemetry_history.</p></div></div> : <HistoryChart samples={samples} metric={displayMetric} />}
    </section>
    <section className="history-stat-grid" aria-label="Ringkasan nilai">
      <article><span>SAMPEL</span><strong>{samples.length}</strong><small>Dalam 30 menit</small></article>
      <article><span>MINIMUM</span><strong>{stats ? `${stats.min.toFixed(2)} ${displayMetric.unit}` : "—"}</strong><small>{metric.label}</small></article>
      <article><span>RATA-RATA</span><strong>{stats ? `${stats.average.toFixed(2)} ${displayMetric.unit}` : "—"}</strong><small>{metric.label}</small></article>
      <article><span>MAKSIMUM</span><strong>{stats ? `${stats.max.toFixed(2)} ${displayMetric.unit}` : "—"}</strong><small>{metric.label}</small></article>
    </section>
    <p className="history-footnote"><Icon name="alert" size={16} /> Nilai getaran ditampilkan sesuai unit dari firmware. Interpretasi skala RMS/peak mengikuti jenis sensor yang dipasang.</p>
  </AppShell>;
}
