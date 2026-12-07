/* ===== Helper ===== */
const $ = (id) => document.getElementById(id);

// Format angka jadi rupiah, mis. 250000 -> "Rp250.000"
const rp = (x) => "Rp" + Math.round(x).toLocaleString("id-ID");

// Ubah "Rp200.000", "200.000", "200000" jadi 200000
const angka = (s) => parseFloat(String(s).replace(/[^\d]/g, "")) || 0;

// Cegah karakter HTML khusus agar aman ditampilkan
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[c]));

/* ===== Data awal ===== */
// Daftar alat dimulai kosong; pengguna menambahkannya sendiri
const D = [];
let M = "Pascabayar"; // metode pembayaran aktif
let TOTAL = 0; // total biaya terakhir dari calc()
let RANK = []; // alat diurutkan dari yang paling boros
let PREDIKSI = 0; // prediksi tagihan bulan depan terakhir (untuk angka berputar)
let LEWAT = false; // true = tagihan sedang melebihi anggaran (untuk animasi getar)

/* ===== Katalog alat (nama, watt, jam pakai/hari bawaan) ===== */
const KATALOG = [
  { n: "AC 1 PK",      w: 800, h: 8 },
  { n: "Kulkas",       w: 100, h: 8 },  // kompresor tidak menyala 24 jam penuh
  { n: "TV LED",       w: 60,  h: 5 },
  { n: "Charger HP",   w: 10,  h: 3 },
  { n: "Laptop",       w: 65,  h: 6 },
  { n: "Rice Cooker",  w: 350, h: 1 },
  { n: "Lampu LED",    w: 10,  h: 8 },
  { n: "Kipas Angin",  w: 50,  h: 8 },
  { n: "Setrika",      w: 350, h: 1 },
  { n: "Dispenser",    w: 350, h: 4 },
  { n: "Mesin Cuci",   w: 350, h: 1 },
  { n: "Pompa Air",    w: 250, h: 2 },
  { n: "Wi-Fi Router", w: 10,  h: 24 },
];

const KURANG_GERAK = matchMedia("(prefers-reduced-motion: reduce)").matches;
let animBar = false; // true = bar biaya akan beranimasi sekali

/* ===== Navigasi layar & tab ===== */
function go(id) {
  ["s1", "s2", "app"].forEach((s) => $(s).classList.remove("on"));
  $(id).classList.add("on");
}

function pick(metode, stay) {
  M = metode;
  $("mP").classList.toggle("on", metode === "Prabayar");
  $("mB").classList.toggle("on", metode === "Pascabayar");

  $("lblA").textContent =
    metode === "Prabayar"
      ? "Token sebulan terakhir (Rp), opsional"
      : "Tagihan bulan ini (Rp), opsional";
  $("tokWrap").style.display = metode === "Prabayar" ? "block" : "none";
  $("budWrap").style.display = metode === "Prabayar" ? "none" : "block";

  if (!stay) go("app");
  calc();
}

function tab(n) {
  $("p1").style.display = n === 1 ? "block" : "none";
  $("p2").style.display = n === 2 ? "block" : "none";
  $("t1").classList.toggle("on", n === 1);
  $("t2").classList.toggle("on", n === 2);

  // Grafik tumbuh & angka prediksi berputar setiap tab prediksi dibuka
  if (n === 2) {
    animGrafik();
    isiPrediksi(PREDIKSI, true);
  }
}

// Grafik dan peringkat beranimasi sekali; dipanggil saat tab dibuka atau input riwayat selesai diubah
let tmGrafik;
function animGrafik() {
  const el = [$("ch"), $("rank")];
  el.forEach((e) => e.classList.remove("anim"));
  void $("ch").offsetWidth; // paksa reflow agar animasi bisa diulang
  el.forEach((e) => e.classList.add("anim"));
  clearTimeout(tmGrafik);
  tmGrafik = setTimeout(() => el.forEach((e) => e.classList.remove("anim")), 900);
}

/* ===== Dropdown katalog (komponen buatan sendiri, bukan <select>) ===== */
function isiKatalog() {
  const item = (v, nama, watt, kelas = "") =>
    `<button type="button" role="option" class="dd-item ${kelas}" data-v="${v}" tabindex="-1">` +
    `<span class="dd-n">${nama}</span>` +
    (watt ? `<span class="dd-w">${watt} W</span>` : "") +
    `</button>`;

  $("ddList").innerHTML =
    '<div class="dd-grp" role="presentation">Isi manual</div>' +
    item(-1, "Isi sendiri (nama &amp; watt)", 0, "dd-manual") +
    '<div class="dd-grp" role="presentation">Template alat</div>' +
    KATALOG.map((a, i) => item(i, esc(a.n), a.w)).join("");
}

const ddItems = () => Array.from($("ddList").querySelectorAll(".dd-item"));

function ddBuka(fokusPertama) {
  $("ddList").hidden = false;
  $("ddList").scrollTop = 0;
  $("dd").classList.add("open");
  $("ddBtn").setAttribute("aria-expanded", "true");
  $("ddList").scrollIntoView({ block: "nearest", behavior: KURANG_GERAK ? "auto" : "smooth" });
  if (fokusPertama) ddItems()[0].focus();
}

function ddTutup(balikFokus) {
  $("ddList").hidden = true;
  $("dd").classList.remove("open");
  $("ddBtn").setAttribute("aria-expanded", "false");
  if (balikFokus) $("ddBtn").focus();
}

function ddPilih(v) {
  ddTutup(true);
  pilihAlat(v);
}

function ddKunci(e) {
  const buka = !$("ddList").hidden;
  const daftar = ddItems();
  const i = daftar.indexOf(document.activeElement);

  // Pada tombol: panah membuka daftar
  if (e.target === $("ddBtn")) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!buka) ddBuka(true);
      else daftar[0].focus();
    }
    if (e.key === "Escape" && buka) ddTutup(false);
    return;
  }

  // Pada daftar: panah, Home/End, Esc, Tab
  if (e.key === "ArrowDown") { e.preventDefault(); daftar[Math.min(daftar.length - 1, i + 1)].focus(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); daftar[Math.max(0, i - 1)].focus(); }
  else if (e.key === "Home") { e.preventDefault(); daftar[0].focus(); }
  else if (e.key === "End") { e.preventDefault(); daftar[daftar.length - 1].focus(); }
  else if (e.key === "Escape") { e.preventDefault(); ddTutup(true); }
  else if (e.key === "Tab") ddTutup(false);
}

// v = indeks katalog, -1 = baris kosong untuk isi manual
function pilihAlat(v) {
  const i = parseInt(v, 10);
  if (isNaN(i)) return;

  if (i < 0) {
    D.push({ n: "", w: 0, h: 1, q: 1 });
    return draw(D.length - 1, "masuk");
  }

  const a = KATALOG[i];
  const ada = D.findIndex((d) => d.n === a.n && d.w === a.w);

  // Alat yang sama sudah ada -> tambah jumlahnya saja (baris berkedip kuning)
  if (ada >= 0) {
    D[ada].q += 1;
    return draw(ada, "flash");
  }

  D.push({ n: a.n, w: a.w, h: a.h, q: 1 });
  draw(D.length - 1, "masuk");
}

/* ===== Panduan kode MCB -> daya -> tarif ===== */
const KODE = [
  { k: "C2",      v: "450 VA",           t: 415,     l: "Rp415",      s: "Bersubsidi" },
  { k: "C4",      v: "900 VA",           t: 605,     l: "Rp605",      s: "Bersubsidi" },
  { k: "C4",      v: "900 VA",           t: 1352,    l: "Rp1.352",    s: "Nonsubsidi" },
  { k: "C6",      v: "1.300 VA",         t: 1444.7,  l: "Rp1.444,70", s: "Nonsubsidi" },
  { k: "C10",     v: "2.200 VA",         t: 1444.7,  l: "Rp1.444,70", s: "Nonsubsidi" },
  { k: "C16–C25", v: "3.500–5.500 VA",   t: 1699.53, l: "Rp1.699,53", s: "Nonsubsidi" },
];
let KODE_ON = -1; // indeks kode yang sedang dipilih

function isiKode() {
  $("kode").innerHTML = KODE.map(
    (x, i) => `
    <button type="button" class="${i === KODE_ON ? "on" : ""}" onclick="pilihKode(${i})">
      <b>${x.k} · ${x.v}</b>${x.s} · ${x.l}/kWh
    </button>`
  ).join("");
}

function pilihKode(i) {
  KODE_ON = i;
  $("tarif").value = KODE[i].t;
  isiKode();
  calc();
}

/* ===== Daftar alat listrik ===== */
// Hapus: jalankan animasi keluar dulu, baru data dibuang
function del(i) {
  const tr = $("tb").rows[i];
  if (!tr || tr.classList.contains("keluar")) return;
  tr.classList.add("keluar");

  setTimeout(() => {
    D.splice(i, 1);
    draw(-1, "hapus");
  }, KURANG_GERAK ? 0 : 250);
}

// Dipanggil saat input di tabel berubah
function set(i, field, value, el) {
  if (field === "n") {
    D[i].n = value;
  } else {
    let v = Math.max(0, parseFloat(value) || 0);
    if (field === "h" && v > 24) {
      v = 24; // sehari hanya 24 jam
      if (el) el.value = 24;
    }
    D[i][field] = v;
  }
  calc();
}

// Gambar ulang baris tabel alat
// sorot = indeks baris yang beranimasi, kelas = "masuk" | "flash" | "hapus"
function draw(sorot = -1, kelas = "") {
  animBar = !!kelas; // bar biaya ikut beranimasi hanya saat daftar berubah

  const kolom = (i, d, key, attr = "") =>
    `<td><input ${attr} value="${esc(d[key])}" oninput="set(${i},'${key}',this.value,this)"></td>`;

  if (D.length === 0) {
    $("tb").innerHTML =
      '<tr><td colspan="5" style="font-size:.8rem;color:var(--mu);padding:8px 2px">Belum ada alat.</td></tr>';
    calc();
    return;
  }

  $("tb").innerHTML = D.map(
    (d, i) => `
    <tr class="${i === sorot && kelas !== "hapus" ? kelas : ""}">
      ${kolom(i, d, "n")}
      ${kolom(i, d, "w", 'type="number" min="0"')}
      ${kolom(i, d, "h", 'type="number" min="0" max="24" step="0.5"')}
      ${kolom(i, d, "q", 'type="number" min="1"')}
      <td><button class="xb" onclick="del(${i})" aria-label="Hapus">✕</button></td>
    </tr>`
  ).join("");

  calc();
}

/* ===== Angka total ala meteran listrik: tiap digit berputar ke angka tujuan ===== */
const TINGGI_DIGIT = 1.2; // em, harus sama dengan .od di style.css

function meteran(el, nilai, ulang) {
  const teks = rp(nilai);
  const pola = teks.replace(/\d/g, "9"); // bentuk angka: jumlah digit dan tanda titik
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", teks);

  // Bentuk berubah (mis. Rp99.000 -> Rp100.000): bangun ulang, digit mulai dari 0
  if (ulang || el.dataset.pola !== pola) {
    el.dataset.pola = pola;
    const strip = [..."0123456789"].map((d) => `<span>${d}</span>`).join("");
    el.innerHTML = [...teks]
      .map((c) =>
        /\d/.test(c)
          ? `<span class="od" aria-hidden="true"><span class="od-strip">${strip}</span></span>`
          : `<span aria-hidden="true">${c}</span>`
      )
      .join("");
    el.getBoundingClientRect(); // paksa reflow agar transisi berjalan dari posisi 0
  }

  // Putar tiap digit ke angka tujuan; digit kiri sedikit lebih lambat
  const kolom = el.querySelectorAll(".od-strip");
  let n = 0;
  [...teks].forEach((c) => {
    if (!/\d/.test(c)) return;
    kolom[n].style.transitionDelay = n * 0.035 + "s";
    kolom[n].style.transform = `translateY(-${Number(c) * TINGGI_DIGIT}em)`;
    n++;
  });
}

/* ===== Saran cara pemakaian per jenis alat ===== */
const TIPS_ALAT = [
  [/\bac\b|air con/i, "Suhu 24–26°C, pakai timer, matikan saat kamar kosong."],
  [/kulkas|lemari es/i, "Jarang buka pintu, jangan terlalu penuh, jangan isi makanan panas."],
  [/rice|magic|penanak/i, "Cabut colokan setelah nasi matang, jangan biarkan mode warm."],
  [/lampu|led|bohlam/i, "Matikan saat keluar ruangan, pakai LED berdaya kecil."],
  [/kipas/i, "Pakai kecepatan rendah, matikan saat ruangan kosong."],
  [/laptop|komputer|\bpc\b/i, "Aktifkan mode hemat daya, cabut charger saat penuh."],
  [/charger|\bhp\b|ponsel/i, "Cabut saat penuh, jangan isi semalaman."],
  [/\btv\b|televisi/i, "Matikan total (bukan standby), kecilkan kecerahan."],
  [/setrika/i, "Setrika sekaligus, cabut sebelum selesai (panas masih tersisa)."],
  [/dispenser/i, "Matikan pemanas saat malam atau tidak dipakai."],
  [/mesin cuci/i, "Cuci sekali jalan dalam jumlah penuh."],
  [/pompa/i, "Perbaiki keran bocor, tampung air agar pompa jarang menyala."],
];

function saranAlat(nama) {
  const cocok = TIPS_ALAT.find(([pola]) => pola.test(nama));
  return cocok
    ? cocok[1]
    : "Cabut saat tidak dipakai, standby tetap menyedot daya.";
}

/* ===== Hitung biaya, kalibrasi & saran hemat ===== */
function calc() {
  const tarif = parseFloat($("tarif").value) || 0;
  const aktual = parseFloat($("aktual").value) || 0;

  // kWh per alat per bulan = watt x jam x jumlah x 30 / 1000
  const est = D.map((d) => (d.w * d.h * d.q * 30) / 1000);
  const kwh = est.reduce((s, x) => s + x, 0);

  // Total mengikuti alat yang diinput (k = 1).
  // Tagihan nyata hanya pembanding: rasio = tagihan nyata : estimasi alat.
  const k = 1;
  const rasio = aktual > 0 && tarif > 0 && kwh > 0 ? aktual / (tarif * kwh) : 0;

  const biaya = est.map((e) => e * tarif * k);
  const total = biaya.reduce((s, x) => s + x, 0);
  TOTAL = total;

  // Hasil total: angka berputar seperti meteran listrik (lihat meteran())
  $("totSmall").textContent =
    `${kwh.toFixed(1)} kWh/bulan · ${M}` + (rasio ? ` · tagihan nyata ${rp(aktual)}` : "");
  meteran($("totNum"), total);

  tampilInfo(total, tarif);
  tampilExtra(total, tarif);

  // Urutan alat dari yang paling boros
  const urut = biaya.map((_, i) => i).sort((a, b) => biaya[b] - biaya[a]);
  RANK = urut.map((i) => ({ n: D[i].n || "Alat", h: D[i].h, biaya: biaya[i] }));
  const maks = biaya[urut[0]] || 1;

  // Bar biaya per alat
  $("bars").innerHTML = urut
    .map(
      (i) => `
      <div class="bar">
        <span>${esc(D[i].n || "Alat")}</span>
        <i style="width:${Math.max(2, (biaya[i] / maks) * 100)}%"></i>
        <b>${rp(biaya[i])}</b>
      </div>`
    )
    .join("");

  // Bar tumbuh hanya saat daftar alat berubah, bukan setiap mengetik
  $("bars").classList.toggle("anim", animBar);
  animBar = false;

  $("barsWrap") && ($("barsWrap").style.display = D.length ? "" : "none");

  // Saran hemat (3 alat paling boros)
  const warna = ["r", "k", "h"];
  const judul = ["Prioritas tinggi", "Prioritas sedang", "Prioritas ringan"];
  let saran = "";

  urut.slice(0, 3).forEach((i, n) => {
    const d = D[i];
    if (biaya[i] <= 0) return;

    const hemat = ((d.w * d.q * 30) / 1000) * tarif * k; // kurangi 1 jam/hari
    const persen = total ? Math.round((biaya[i] / total) * 100) : 0;

    // Dampak mengurangi 1 jam per hari (beda untuk prabayar & pascabayar)
    let efek = `Kurangi 1 jam/hari, hemat ${rp(hemat)}/bulan.`;
    const token = parseFloat($("token").value) || 0;
    const perHari = total / 30;
    if (M === "Prabayar" && token > 0 && perHari > 0) {
      const perHariBaru = perHari - hemat / 30;
      if (perHariBaru > 0) {
        const tambah = token / perHariBaru - token / perHari;
        efek = `Kurangi 1 jam/hari: token +${tambah.toFixed(1)} hari, hemat ${rp(hemat)}/bulan.`;
      }
    }

    saran += `
      <div class="sa ${warna[n]}">
        <b>${judul[n]}: ${esc(d.n || "Alat")} (${persen}% dari total)</b>
        ${efek}
        <br>${saranAlat(d.n || "")}
      </div>`;
  });

  // Pascabayar: rencana agar tagihan kembali di bawah anggaran
  const anggaran = parseFloat($("budget").value) || 0;
  if (M === "Pascabayar" && anggaran > 0 && total > anggaran) {
    let kurang = total - anggaran;
    const langkah = [];

    urut.slice(0, 3).forEach((i) => {
      const d = D[i];
      const perJam = ((d.w * d.q * 30) / 1000) * tarif * k;
      if (kurang <= 0 || perJam <= 0) return;

      const jam = Math.min(d.h, Math.ceil((kurang / perJam) * 2) / 2);
      langkah.push(`${esc(d.n || "Alat")} −${jam} jam/hari`);
      kurang -= jam * perJam;
    });

    saran =
      `<div class="sa r"><b>Agar sesuai anggaran</b>
        Maks ${rp(anggaran)}: ${langkah.join(", ")}.
        ${kurang > 0 ? "Masih perlu kurangi alat lain." : ""}
      </div>` + saran;
  }

  if (saran) {
    saran += `
      <div class="sa h">
        <b>Tips umum</b>Jangan nyalakan AC, setrika, rice cooker bersamaan.
      </div>`;
  }

  if (rasio) {
    let judulC = "Sesuai tagihan nyata";
    let isiC = `Estimasi ${rp(total)} ≈ tagihan ${rp(aktual)}.`;

    if (rasio > 1.25) {
      judulC = "Tagihan lebih besar dari estimasi";
      isiC = `Tagihan ${rp(aktual)} > estimasi ${rp(total)}. Mungkin ada alat belum dicatat.`;
    } else if (rasio < 0.8) {
      judulC = "Estimasi lebih besar dari tagihan";
      isiC = `Estimasi ${rp(total)} > tagihan ${rp(aktual)}. Cek jam dan jumlah alat.`;
    }

    saran += `<div class="sa k"><b>${judulC}</b>${isiC}</div>`;
  }

  $("tips").innerHTML =
    saran ||
    '<p style="font-size:.8rem;color:var(--mu)">Tambahkan alat untuk melihat saran.</p>';

  pred();
}

/* ===== Info khusus metode pembayaran ===== */
function tanggalPlus(hari) {
  const t = new Date();
  t.setDate(t.getDate() + Math.floor(hari));
  return t.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function tampilInfo(total, tarif) {
  const box = $("info");
  const perHari = total / 30;
  let html = "";

  if (M === "Prabayar") {
    const token = parseFloat($("token").value) || 0;

    if (token > 0 && perHari > 0) {
      const hari = token / perHari;
      const kwhMasuk = tarif > 0 ? token / tarif : 0;

      html =
        `<b>Token bertahan ±${Math.floor(hari)} hari</b>${rp(token)}` +
        (kwhMasuk ? ` (±${kwhMasuk.toFixed(1)} kWh)` : "") +
        `. Habis ±${tanggalPlus(hari)}, isi ulang sebelum ${tanggalPlus(Math.max(0, hari - 3))}.`;
    } else {
      html =
        "<b>Token bertahan</b>Isi nominal token dan alat.";
    }
  } else if (total > 0) {
    html =
      `<b>Perkiraan tagihan</b>${rp(total)}/bulan (${rp(perHari)}/hari).`;
  }

  box.innerHTML = html;
  box.style.display = html ? "block" : "none";
}

/* ===== Bagian tambahan: simulasi token (prabayar) / batas anggaran (pascabayar) ===== */
function tampilExtra(total, tarif) {
  const perHari = total / 30;
  let html = "";
  let lewat = false;

  if (M === "Prabayar") {
    if (perHari > 0 && tarif > 0) {
      const opsi = [20000, 50000, 100000, 200000];
      html =
        '<div class="sh"><h3>Simulasi isi token</h3>' +
        opsi
          .map((n) => {
            const hari = n / perHari;
            return `
            <div class="bar">
              <span>${rp(n)}</span>
              <i style="width:${(n / 200000) * 100}%;background:var(--y)"></i>
              <b>${Math.floor(hari)} hari</b>
            </div>`;
          })
          .join("") +
        "</div>";
    }
  } else {
    const budget = parseFloat($("budget").value) || 0;

    if (budget > 0 && total > 0) {
      const persen = Math.round((total / budget) * 100);
      const lebih = total > budget;
      lewat = lebih;
      const baru = lebih && !LEWAT; // getar hanya saat baru melewati batas

      html = `
        <div class="sh"><h3>Batas anggaran</h3>
          <div class="bar" style="grid-template-columns:1fr">
            <i style="width:${Math.min(100, persen)}%;background:${lebih ? "#d62828" : "var(--g)"}"></i>
          </div>
          <div class="sa ${lebih ? "r lewat" + (baru ? " getar" : "") : persen >= 90 ? "k" : "h"}">
            <b>${lebih ? '<span class="ikon-p">⚠️</span> Melebihi anggaran' : persen >= 90 ? "Hampir batas" : "Masih aman"}</b>
            ${rp(total)} = ${persen}% dari batas ${rp(budget)}.
            ${lebih ? `Lebih ${rp(total - budget)}.` : `Sisa ${rp(budget - total)}.`}
          </div>
        </div>`;
    }
  }

  $("extra").innerHTML = html;
  LEWAT = lewat;
}

/* ===== Prediksi tagihan bulan depan (ridge regression sederhana) ===== */
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const singkat = (i) => BULAN[((i % 12) + 12) % 12].slice(0, 3);
const ribu = (v) => Math.round(v / 1000) + "rb";

// Isi pilihan bulan; default = bulan sebelum bulan ini
function isiBulan() {
  $("bulan").innerHTML = BULAN.map((b, i) => `<option value="${i}">${b}</option>`).join("");
  $("bulan").value = (new Date().getMonth() + 11) % 12;
}

// indeks bulan absolut (tahun*12 + bulan) dari dropdown
function akhirIndeks() {
  const sel = parseInt($("bulan").value, 10) || 0;
  const now = new Date();
  const th = sel > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
  return th * 12 + sel;
}

function gambarGrafik(data, akhir, nRiwayat) {
  const maks = Math.max(...data, 0);
  const puncak = Math.max(40000, Math.ceil((maks * 1.05) / 40000) * 40000);
  const sumbu = [1, 0.75, 0.5, 0.25, 0].map((f) => `<span>${ribu(puncak * f)}</span>`).join("");

  const batang = data.length
    ? data
        .map((v, i) => {
          const label = singkat(akhir - (nRiwayat - 1 - i));
          return `
        <div class="${i === nRiwayat ? "p" : ""}" style="height:${Math.max(3, (v / puncak) * 100)}%">
          <em>${ribu(v)}</em><small>${label}</small>
        </div>`;
        })
        .join("")
    : '<span class="kosong">Isi riwayat untuk melihat grafik</span>';

  $("ch").innerHTML = `<div class="cwrap"><div class="cy">${sumbu}</div><div class="ch">${batang}</div></div>`;

  // label tahun di bawah grafik
  if (data.length) {
    const thAwal = Math.floor((akhir - (nRiwayat - 1)) / 12);
    const thAkhir = Math.floor((akhir + 1) / 12);
    $("thn").textContent = "Tahun " + (thAwal === thAkhir ? thAwal : thAwal + "–" + thAkhir);
  } else {
    $("thn").textContent = "";
  }
}

function tampilRank() {
  const ada = RANK.filter((r) => r.biaya > 0);
  $("rank").innerHTML = ada.length
    ? ada
        .map(
          (r) =>
            `<li><b>${esc(r.n)}</b> · ${r.h} jam/hari · ${rp(r.biaya)}/bulan</li>`
        )
        .join("")
    : '<li class="kosong">Belum ada alat.</li>';
}

function tampilKet(prediksi) {
  let teks = "";
  if (prediksi > 0) {
    teks = `Perkiraan bulan depan ±${ribu(prediksi)}.`;
    if (RANK.length && RANK[0].biaya > 0) {
      teks += ` Kurangi ${RANK[0].n} untuk menekan biaya.`;
    }
  }
  $("ket").textContent = teks;
}

// Angka prediksi ikut berputar seperti meteran; ulang = bangun ulang dari 0 (saat tab dibuka)
function isiPrediksi(v, ulang) {
  const el = $("prNum");
  PREDIKSI = v;
  if (v > 0) {
    meteran(el, v, ulang);
  } else {
    delete el.dataset.pola;
    el.removeAttribute("role");
    el.removeAttribute("aria-label");
    el.textContent = "–";
  }
}

function pred() {
  const y = $("riw")
    .value.split(/[,;\n]+/) // pisah dengan koma, titik koma, atau baris baru
    .map(angka)
    .filter((v) => v > 0);
  const n = y.length;
  const akhir = akhirIndeks();

  tampilRank();

  if (!n) {
    gambarGrafik([], akhir, 0);
    isiPrediksi(0);
    $("pn").style.display = "none";
    tampilKet(0);
    return;
  }

  const xm = (n - 1) / 2;
  const ym = y.reduce((s, v) => s + v, 0) / n;

  let sxy = 0;
  let sxx = 0;
  y.forEach((v, i) => {
    sxy += (i - xm) * (v - ym);
    sxx += (i - xm) * (i - xm);
  });

  const lambda = 0.5; // regularisasi ridge
  const slope = n > 1 ? sxy / (sxx + lambda) : 0;
  const dariRiwayat = Math.max(0, ym + slope * (n - xm));

  // Prabayar: nominal token = rencana beli bulan depan. Prediksi jadi
  // gabungan sama besar antara tren riwayat dan rencana itu.
  const rencana = M === "Prabayar" ? parseFloat($("token").value) || 0 : 0;
  const prediksi = rencana > 0 ? (dariRiwayat + rencana) / 2 : dariRiwayat;

  gambarGrafik(y.concat([prediksi]), akhir, n);
  tampilKet(prediksi);

  isiPrediksi(prediksi);
  $("pn").style.display = "";
  const bulanDepan = BULAN[(akhir + 1) % 12];
  const tren =
    n > 1
      ? `Tren riwayat ${slope >= 0 ? "naik" : "turun"} ${rp(Math.abs(slope))}/bulan.`
      : "Baru 1 bulan riwayat, tren belum bisa dihitung.";

  // Pascabayar: bandingkan prediksi dengan batas anggaran (angka prediksi tidak berubah)
  const anggaran = M === "Pascabayar" ? parseFloat($("budget").value) || 0 : 0;
  const lebih = anggaran > 0 && prediksi > anggaran;
  const banding =
    anggaran > 0
      ? lebih
        ? ` Prediksi ±${rp(prediksi)} melebihi anggaran ${rp(anggaran)} sebesar ${rp(prediksi - anggaran)}.`
        : ` Prediksi masih di bawah anggaran ${rp(anggaran)}, sisa ${rp(anggaran - prediksi)}.`
      : "";

  $("pn").classList.remove("r", "k", "h");
  $("pn").classList.add(anggaran > 0 ? (lebih ? "r" : "h") : "k");

  $("pn").innerHTML = rencana > 0
    ? `<b>Saran anggaran</b>Riwayat memperkirakan ±${rp(dariRiwayat)}, rencana beli token ${rp(rencana)}, ` +
      `jadi diperkirakan ±${rp(prediksi)}. Siapkan ±${rp(prediksi * 1.05)} untuk ${bulanDepan} (+5% cadangan). ${tren}`
    : `<b>Saran anggaran</b>Siapkan ±${rp(prediksi * 1.05)} untuk ${bulanDepan} (+5% cadangan). ${tren}${banding}`;
}

// Tambahkan tagihan dari kalkulator ke riwayat, lalu buka tab prediksi
function kirimKeRiwayat() {
  const nilai = Math.round(parseFloat($("aktual").value) || TOTAL);
  if (!nilai) return;

  const lama = $("riw").value.trim();
  $("riw").value = lama ? lama + ", " + nilai : String(nilai);
  $("bulan").value = new Date().getMonth();

  tab(2);
  pred();
}

/* ===== Inisialisasi ===== */
["tarif", "aktual", "token", "budget"].forEach((id) => $(id).addEventListener("input", calc));
$("riw").addEventListener("input", pred);
$("bulan").addEventListener("change", () => { pred(); animGrafik(); });
$("riw").addEventListener("change", animGrafik); // setelah selesai mengetik, grafik tumbuh lagi

isiBulan();
isiKatalog();
isiKode();

// Dropdown katalog: buka/tutup, pilih item, klik di luar, keyboard
$("ddBtn").addEventListener("click", () => ($("ddList").hidden ? ddBuka(false) : ddTutup(false)));
$("ddList").addEventListener("click", (e) => {
  const it = e.target.closest(".dd-item");
  if (it) ddPilih(it.dataset.v);
});
$("dd").addEventListener("keydown", ddKunci);
document.addEventListener("click", (e) => {
  if (!$("dd").contains(e.target)) ddTutup(false);
});

// Kalau tarif diketik manual, lepas pilihan kode
$("tarif").addEventListener("input", () => {
  if (KODE_ON >= 0) {
    KODE_ON = -1;
    isiKode();
  }
});

// Header logo mengambang: beri bayangan saat halaman digulir ke bawah
const barLogo = document.querySelector(".logo");
const cekGulir = () => barLogo.classList.toggle("gulir", window.scrollY > 8);
window.addEventListener("scroll", cekGulir, { passive: true });
cekGulir();

pick("Pascabayar", true);
draw();
