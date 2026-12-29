# Rotor Console

Dashboard monitoring dan kontrol satu motor dan kipas dengan Firebase Authentication dan Realtime Database.

## Konfigurasi Firebase

1. Aktifkan Email/Password di Firebase Authentication dan buat Realtime Database di region Singapore.
2. Daftarkan web app, lalu isi seluruh `NEXT_PUBLIC_FIREBASE_*` dari Firebase web config.
3. Terapkan `database.rules.json` di Firebase Realtime Database → Rules.
4. Buat service account dari Firebase Project Settings → Service accounts. Simpan JSON sebagai `FIREBASE_SERVICE_ACCOUNT_JSON` di Vercel (server-only, jangan commit atau kirim lewat chat).
5. Buat akun admin pertama lewat Firebase Authentication → Users, lalu set `FIREBASE_BOOTSTRAP_EMAIL` ke email tersebut. Login satu kali di website untuk memberi custom claim admin. Setelah itu hapus `FIREBASE_BOOTSTRAP_EMAIL` dari Vercel dan redeploy.
6. Admin membuat akun viewer/device berikutnya dari panel Pengguna.

Nilai web config Firebase adalah konfigurasi publik. Service account JSON adalah rahasia server. Jangan masukkan JSON service account ke environment `NEXT_PUBLIC_*`.

## Menjalankan lokal

Copy `.env.example` ke `.env.local`, isi konfigurasi Firebase publik dan server, lalu jalankan:

```powershell
yarn install
yarn dev
```

Mode demo hanya simulasi; ia tidak mengubah Firebase atau hardware.

## Jalur data

- `/device/config`: konfigurasi output dan kurva fan dari admin.
- `/device/state`: status terakhir yang ditulis akun device.
- `/telemetry/{pushId}`: riwayat telemetri realtime.
- Peran disimpan sebagai Firebase Auth custom claim `role` (`admin`, `viewer`, `device`).
- ESP8266 melakukan Firebase Auth REST dan Realtime Database REST setiap 10 detik. Saat offline, output hardware bertahan pada nilai terakhir.

Bridge `firmware/esp8266/RotorDevice.ino` menghubungkan Wemos ke Firebase dan mengendalikan motor serta kipas ON/OFF melalui Nano. Program Nano yang cocok ada di `firmware/arduino-nano/NanoTUBES.ino`. Kipas menggunakan keluaran Nano D12 melalui relay/MOSFET driver; jangan hubungkan motor kipas langsung ke pin Nano. Kelembapan tidak dikirim atau ditampilkan; AHT10/AHT20 tetap menjadi sumber suhu. Nilai getaran masih indikator mentah, belum terkalibrasi. Isi Wi-Fi, Firebase web API key, akun device, dan password di sketch sebelum upload; jangan commit kredensial pribadi.

Supabase migrations dan sketch Nano lama dipertahankan sebagai arsip transisi. Aplikasi web aktif menggunakan Firebase.
