# Rotor Console

Dashboard monitoring dan kontrol untuk satu motor dan kipas pendingin.

## Menjalankan lokal

Gunakan Node.js aktif di terminal dan dependency di `node_modules`:

```powershell
npm run dev
```

Tambahkan `.env.local` berdasarkan `.env.example`. Mode demo tidak mengirim perubahan ke perangkat.

## Supabase

1. Jalankan migration di `supabase/migrations` sekali pada Supabase project.
2. Buat akun awal di Supabase Auth dan tambahkan role admin di `public.profiles`.
3. Matikan pendaftaran publik melalui pengaturan Auth setelah akun admin dibuat.
4. Tambahkan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, dan `NEXT_PUBLIC_DEMO_MODE=false` pada Vercel.
5. Untuk panel Pengguna, tambahkan `SUPABASE_SECRET_KEY` sebagai server-only environment variable di Vercel. Jangan gunakan prefix `NEXT_PUBLIC_`.

Panel Pengguna memvalidasi bearer session dan role admin pada server sebelum menjalankan Supabase Auth Admin API. Admin dapat membuat akun, mengatur role, mengganti nama tampilan, dan menonaktifkan atau memulihkan akses. Aplikasi tidak menyediakan pendaftaran publik.

## Data perangkat

- Supabase Realtime menyegarkan status perangkat pada dashboard.
- Riwayat sensor dibaca dari `telemetry_history` dan disegarkan setiap 15 detik.
- Kontrol menyimpan revisi konfigurasi pada `device_config`. UI menunggu `applied_config_revision` dari ESP32 sebelum menandai perubahan diterapkan.
- Protokol Arduino Nano ↔ ESP32, pemetaan sensor, serta HTTPS untuk membaca konfigurasi masih memerlukan firmware ESP32.

Jangan commit `.env.local`, Supabase secret key, atau kredensial perangkat.
