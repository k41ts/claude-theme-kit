# Panduan lengkap

Catatan teknis buat Claude, atau buat lu yang mau ngerjain manual. Kalau cuma mau pakai, cukup [README](../README.md).

## Tema desktop

Bikin tema desktop Claude Code dari gambar lu sendiri: latarnya bergerak, warna aplikasinya ngikut, dan bubble chat-nya disesuaiin.

![Simulasi tema contoh Night Lake](preview.png)

Isi repo:

| Folder | Isinya |
| --- | --- |
| `night-lake/` | Tema contoh yang langsung bisa dipasang, sekaligus template |
| `tools/trace.py` | Mengubah gambar jadi vektor |
| `tools/preview.mjs` | Melihat gerakannya di browser tanpa memasang tema |
| `art/night-lake.svg` | Gambar asli tema contohnya |

## Pasang tema contohnya

Dari terminal:

```
claude plugin install night-lake --marketplace k41ts/claude-theme-kit
```

Atau di dalam sesi Claude Code di terminal:

```
/plugin install night-lake --marketplace k41ts/claude-theme-kit
```

Jawab `y` kalau ditanya soal menambah marketplace, lalu pilih scope `user`.

Di aplikasi desktop: klik **+** di sebelah kotak chat, **Plugins**, **Add marketplace**, isi `k41ts/claude-theme-kit`, lalu **Add plugin**.

Temanya muncul di aplikasi desktop, di dalam sesi. Halaman awal sebelum sesi dibuka tidak ikut berubah. Cuma satu tema yang tampil sekaligus, jadi nonaktifkan tema lain dulu.

Untuk mencopotnya:

```
claude plugin uninstall night-lake@theme-kit
```

## Bikin tema sendiri

Yang dibutuhkan: Claude Code, Python 3 untuk menjiplak gambar, dan Node.js untuk preview.

```
git clone https://github.com/k41ts/claude-theme-kit
cd claude-theme-kit
pip install opencv-python numpy
```

### 1. Pilih gambar

Latar tema harus berupa vektor (SVG) tanpa foto atau gambar di dalamnya, jadi gambar lu bakal dijiplak ulang jadi bentuk-bentuk berwarna. Hasilnya tergantung gambarnya:

- **Bagus:** ilustrasi dengan warna rata dan tepi tegas, gaya kartun, poster, siluet.
- **Jelek:** foto dan lukisan penuh gradasi halus. Detailnya hilang dan hasilnya jauh dari aslinya.

Titik yang sangat kecil, seperti bintang, juga bisa hilang, dan gradasi berubah jadi garis-garis warna.

Perhatikan juga letaknya. Bagian tengah jendela ketutup chat, jadi taruh wajah atau objek utama di sekitar 16–32% dari kiri, yaitu celah antara sidebar dan chat. Ukuran pastinya tergantung lebar jendela.

Kalau sumbernya video, ambil satu frame dulu:

```
ffmpeg -ss 2 -i video.mp4 -frames:v 1 frame.png
```

### 2. Jiplak ke vektor

```
python tools/trace.py frame.png --out night-lake/hooks/scene.js
```

Script ini mencetak `viewBox`, misalnya `0 0 4000 2560`. Catat angkanya buat langkah 3.

Pilihan yang sering kepakai:

| Pilihan | Gunanya |
| --- | --- |
| `--detail 950,900,300,260` | Jiplak satu area lebih halus, misalnya wajah: titik tengah x,y lalu lebar dan tinggi jari-jarinya, dalam satuan `viewBox`. Boleh diulang |
| `--crop 200,0,3000,1900` | Pakai sebagian gambar: x,y,lebar,tinggi dalam piksel gambar asli |
| `--flip` | Balik kiri-kanan |
| `--colors 32` | Jumlah warna, bawaannya 24 |

Aplikasi membatasi panjang SVG 131.072 karakter. Script ini menyederhanakan gambarnya sendiri sampai muat.

Punya SVG buatan sendiri? Masukkan langsung: `python tools/trace.py gambar.svg`. Isinya harus bentuk semua, tanpa `<image>` dan `<text>`.

### 3. Kasih gerakan

Buka `night-lake/hooks/sway.ts`. Kode ini jalan untuk tiap piksel di kartu grafis, dan triknya cuma dua:

- **Menggeser:** baca gambar dari posisi yang sedikit beda, dan bagian itu kelihatan bergerak.
- **Menerangkan:** ubah terangnya pelan-pelan, dan bagian itu kelihatan menyala.

`part(x, y, cx, cy, rx, ry)` menentukan bagian mana yang kena. Contoh, rambut berayun di sekitar titik (700, 1500):

```ts
const hair = part(x, y, 700, 1500, 200, 400)
const sx = x + hair * 15 * sin(y * 0.0075 - t * 1.45)
```

Bintang, air, perahu, dan lampu di file itu khusus buat gambar contoh. Hapus yang nggak kepakai, lalu ganti `4000`, `2560`, dan titik tengahnya (`2000`, `1280`) sesuai `viewBox` lu.

Bikin gerakannya pelan. Jangan ada yang berkedip lebih dari tiga kali per detik, karena bisa memicu kejang pada orang dengan epilepsi fotosensitif.

### 4. Atur warna

Semuanya ada di `night-lake/hooks/register.tsx`:

- `roles` dan `anchors`: warna aplikasi. `surface` untuk latar, `text` untuk tulisan.
- `UserMessage` dan `AssistantMessage`: bubble lu dan balasan Claude. Dua digit terakhir di kode warna adalah kepekatannya, misalnya `d9` sekitar 85%.
- `alt`: deskripsi gambar buat pembaca layar.

Biarkan `glass.blur` di `0`. Kaca aplikasi juga menutupi area chat, jadi kalau dinaikkan gambarnya ikut buram.

### 5. Lihat hasilnya

```
node tools/preview.mjs night-lake
```

Buka `preview.html` di browser. Gerakannya patah-patah dan agak buram karena dihitung tanpa kartu grafis; di aplikasi lebih tajam dan mulus. Untuk satu frame tajam di detik ke-3,7, tambahkan `#t=3.7` di belakang alamatnya, lalu muat ulang.

Terus cek temanya:

```
claude plugin validate night-lake
claude plugin test night-lake
```

### 6. Pasang dari folder sendiri

```
claude plugin marketplace add ./
claude plugin install night-lake@theme-kit --scope user
```

Buka sesi baru di aplikasi desktop buat melihatnya. Setiap habis mengubah sesuatu, naikkan `version` di `night-lake/.claude-plugin/plugin.json`, lalu:

```
claude plugin marketplace update theme-kit
claude plugin update night-lake@theme-kit
```

### 7. Ganti namanya dan bagikan

1. Ganti nama folder `night-lake`.
2. Ganti tulisan `night-lake` di `plugin.json`, `register.tsx`, `register.test.tsx`, dan `.claude-plugin/marketplace.json`.
3. Ganti juga `name` dan `owner` di `marketplace.json`.
4. Upload ke GitHub. Orang lain memasangnya dengan `claude plugin install <nama-tema> --marketplace <username>/<repo>`.

## Tema CLI

Tema desktop tidak tampil di terminal. Tampilan CLI dibuat dari profil Windows Terminal, dan contohnya ada di `hacker-cli/`:

| File | Isinya |
| --- | --- |
| `setup.py` | Menambah profil "Claude Hacker" dan perintah `hacker`. `--start <folder>` memilih folder awal, `--undo` mencopot semuanya |
| `rain.py` | Menggambar `rain.gif`, latar hujan kodenya |
| `glitch.hlsl` | Efek glitch dan layar merah. Hurufnya ada di `LETTERS`, waktunya di `SCRIPT` dalam `mod/hooks/register.tsx` |
| `theme.json`, `claude-settings.json` | Warna garis input, kata-kata loading, dan mode layar |
| `mod/` | Sapaan pembuka, bentuk chat, dan penanda "lagi nunggu jawaban" |

Cara kerjanya: selama Claude menunggu, `mod/` memutar efeknya frame demi frame. Tiap frame, ia mengecat empat sel di bawah input dengan warna yang berisi nomor frame-nya. `glitch.hlsl` mencari warna itu, menyembunyikannya, lalu menggambar frame tersebut. Kalau urutan frame atau warnanya diganti, ganti di dua file itu.

Jangan pakai `Time` di `glitch.hlsl`. Begitu dipakai, Windows Terminal menggambar ulang layar tanpa henti walaupun tidak ada yang bergerak. Di satu laptop dengan layar 165 Hz, itu memakan sekitar 60% GPU, dibanding 1-3% dengan cara yang sekarang.

Teks "MENUNGGU JAWABAN ANDA" digambar per titik: tiap huruf 5 x 7 titik, baris 0-3 di angka pertama dan baris 4-6 di angka kedua, lima bit per baris. Kalau teksnya diganti, ganti juga `COUNT`.

Untuk latar gambar biasa tanpa efek, cukup satu profil Windows Terminal dengan `backgroundImage` (JPG, PNG, atau GIF), `backgroundImageOpacity` sekitar 0.25, dan `commandline` ke `claude`. Selalu backup `settings.json` dulu, dan jangan ubah profil lain.

Setelah mengubah `glitch.hlsl`, buka jendela baru. Jendela lama masih memakai efek yang lama.

## Soal hak cipta

Menjiplak gambar ke vektor tidak menjadikannya milik lu. Tema dari karya orang lain sebaiknya disimpan buat dipakai sendiri. Sebelum membagikannya, minta izin pembuatnya.

Kode dan gambar contoh di repo ini berlisensi [MIT](../LICENSE), kecuali `make-colors.js` dan `make-colors.d.ts`: keduanya file bawaan dari alat pembuat tema Claude Code dan disertakan apa adanya.
