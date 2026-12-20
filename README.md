# Rotor Console

Dashboard web untuk monitoring dan kontrol fan/motor. UI awal memakai nilai simulasi lokal dan tidak mengirim perintah ke hardware.

## Menjalankan lokal

```bash
pnpm install
pnpm dev
```

Buka `http://localhost:3000`. Sampai konfigurasi Supabase ditambahkan, status perangkat dan angka sensor pada layar hanya simulasi.

## Arah integrasi

- Next.js di Vercel untuk web app.
- Supabase Auth + Postgres untuk akun, role, konfigurasi dan telemetry terbaru.
- Supabase Realtime untuk menyegarkan dashboard saat ada perubahan.
- ESP32 akan memakai HTTPS untuk mengirim telemetry dan membaca konfigurasi/perintah. Protokol Nano ↔ ESP32 akan dipetakan setelah kode Arduino tersedia.
- Akun viewer hanya membaca. Perubahan output dan kurva hanya tersedia untuk admin.

Jangan commit `.env.local`, service role key, atau rahasia device.
