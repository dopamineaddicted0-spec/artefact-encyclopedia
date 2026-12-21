# Arsip Arkanum

Ensiklopedia artefak fantasi interaktif berbahasa Indonesia. Memuat sepuluh catatan artefak, pencarian, riwayat penelusuran lokal, arsip, linimasa, panduan, dan berkas artefak yang akan datang.

## Menjalankan secara lokal

Tidak memerlukan instalasi dependensi. Jalankan server statis dari direktori ini:

```sh
python3 -m http.server 8000
```

Buka `http://localhost:8000`.

## Berkas

- `index.html` — struktur halaman dan navigasi.
- `styles.css` — gaya responsif dan tampilan terang/gelap.
- `records.js` — data artefak dan ringkasan sejarahnya.
- `app.js` — pencarian, filter, navigasi, dan tampilan detail.
