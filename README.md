# 🌊 Rescue Wave — Fox & Timy

Game web 3D edukasi kesiapsiagaan bencana. Pimpin **Fox** atau **Timy** menyelamatkan warga di sepanjang jalur evakuasi 360 m — dari pesisir desa, hutan sakura, hingga puncak gunung — sambil menghindari rintangan dan menjawab kuis kesiapsiagaan bencana (gempa, tsunami, banjir).

Dibuat dengan [Three.js](https://threejs.org) (r128, dimuat lokal — tanpa internet), tanpa build step, langsung jalan di browser.

## 🎮 Cara Bermain

### 🖥️ Komputer
| Tombol | Fungsi |
|---|---|
| `W` / `S` | Maju / mundur |
| `A` / `D` | Belok kiri / kanan |
| `Space` | Lompat |
| `Shift` / `C` | Slide |
| Drag mouse | Putar kamera |

### 📱 HP (kontrol sentuh otomatis muncul saat bermain)
- **Joystick kiri bawah** — bergerak & belok
- **LOMPAT / SLIDE** — tombol kanan bawah
- **Geser layar** — putar kamera

## 🎯 Misi
1. ✅ Mulai evakuasi
2. 👥 Selamatkan warga (dekati mereka agar mengikutimu)
3. ❓ Jawab kuis di box bercahaya (benar = poin + nyawa)
4. ⛰️ Capai gapura Puncak Gunung Evakuasi

Menabrak rintangan = −1 nyawa & 2 warga tercecer. Slide di bawah papan roboh, lompati puing/palang/tiang listrik, hindari lumpur banjir yang memperlambat.

## 🚀 Menjalankan
Buka `index.html` langsung di browser — tidak perlu server, tidak perlu internet. Atau main versi online: [https://vickhanpradana.github.io/rescue-wave/](https://vickhanpradana.github.io/rescue-wave/)

## 📁 Struktur
```
index.html       # UI, menu, HUD, modal
css/style.css    # Gaya responsif (desktop & HP, portrait & landscape)
js/three.min.js  # Three.js r128 (lokal)
js/world.js      # Dunia: jalan berkurva, terrain, laut, puncak + plaza finish
js/models.js     # Model 3D low-poly: karakter, warga, rintangan, props
js/game.js       # Gameplay: gerak, tabrakan, kuis, skor, kontrol sentuh
js/audio.js       # Efek suara WebAudio
tests/           # Uji otomatis penempatan lintasan (node --test)
```

## 🧪 Uji Otomatis
```bash
node --test tests/
```
Memverifikasi: rintangan selalu di dalam lajur, tidak menimpa warga/kotak kuis, jarak antar rintangan cukup untuk bereaksi, dan scenery berpijak di tanah.
