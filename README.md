# Prototipe-Listrikita
Berikut adalah prototipe dari Listrikita, sebuah solusi untuk memprediksi dan menghemat pengeluaran tagihan listrik. 
Dirancang untuk membantu pengguna dalam menghitung, memperkirakan, dan melakukan efisiensi penggunaan listrik.

Tutorial Penggunaan dan Cara Kerja Listrikita : 

Important = Download semua file yang ada dan jadikan satu folder

Installment Tutorial = Di repositori, klik tombol berwarna hijau bertuliskan code, lalu download ZIP dan ekstrak di file manager 

Pertama, saat anda masuk ke halaman awal Listrikita, tekan saya siap

Kedua, setelah itu anda diberi pilihan antara pascabayar dan prabayar. Pilih salah satu sesuai metode yang anda pakai.

Ketiga, anda akan diarahkan ke main menu Listrikita. Disana anda akan menemui dua fitur utama yang bisa anda gunakan.

==========================

1. Tab Kalkulator Listrik

Tarif listrik: isi tarif per kWh sesuai golongan daya di tagihan atau token. Isian awal Rp1.444,70 hanya contoh (golongan 1.300 VA dan 2.200 VA). Golongan lain berbeda, misalnya 900 VA nonsubsidi Rp1.352.

Metode pembayaran: pilih Prabayar (Token) atau Pascabayar (Bulanan). Pilihan ini mengganti label kolom kalibrasi.

Kalibrasi (opsional): isi token yang dibeli atau tagihan bulan ini dalam rupiah. Hasil per alat lalu disesuaikan dengan pemakaian aktual.

Alat listrik: isi nama alat, daya (watt), dan jam pakai per hari. Alat bisa ditambah dari katalog (AC, kipas, kulkas, dan lain-lain) atau diisi sendiri, dan dihapus dengan tombol ×. Jika wattnya tidak diketahui, lihat label di badan alat.

Hasil Total: menampilkan total biaya per bulan dan batang biaya tiap alat, diurutkan dari yang paling boros.

Saran Hemat: muncul untuk alat yang biayanya sudah melewati batas aman.

====================================

Biaya alat per bulan	Tingkat	Warna

Rp100.000 ke atas	Darurat	Merah

Rp50.000 sampai di bawah Rp100.000	Penting	Kuning

Rp25.000 sampai di bawah Rp50.000	Waspada	Hijau

Di bawah Rp25.000	Aman	Tidak ada saran

Tingkat turun otomatis saat jam pakai dikurangi. Kalau semua alat sudah aman, tidak ada saran yang ditampilkan.

Simpan ke riwayat bulan ini: menyimpan total kWh bulan berjalan ke data prediksi.

==============================

2. Tab Prediksi Bulan Depan

Riwayat tagihan: pilih bulan, isi tagihan dalam rupiah, lalu tekan Simpan. Bulan yang sama akan diganti nilainya.

Prediksi tampil setelah ada minimal 4 bulan riwayat. Bulan yang disimpan dari tab Kalkulator juga ikut dihitung.

Batang hijau tua adalah riwayat, batang kuning adalah prediksi bulan depan, dan batang hijau muda (Hemat) adalah perkiraan jika saran hemat diikuti.

Mengubah tarif di tab Kalkulator mengubah angka rupiah prediksi saat kamu kembali ke tab ini.

==========

Cara kerja

Biaya per alat: kWh = watt × jam per hari × 30 ÷ 1000, lalu biaya = kWh × tarif.

Kalibrasi: k = kWh dari tagihan ÷ jumlah estimasi kWh semua alat, lalu kWh tiap alat dikalikan k.
Prediksi (komponen AI): ridge regression sederhana (λ = 0,1) yang dijalankan di browser. Fiturnya bulan ke-t dan kWh bulan sebelumnya. Hasil dalam kWh, lalu dikali tarif.
