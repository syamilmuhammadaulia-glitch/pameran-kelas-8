// ==========================================
// 1. DEKLARASI VARIABEL (Menghubungkan JS dengan HTML)
// ==========================================
const folderInput = document.getElementById("folderInput");
const statusContainer = document.getElementById("statusContainer");
const statusBox = document.getElementById("statusBox");
const loadingSpinner = document.getElementById("loadingSpinner");
const btnRetry = document.getElementById("btnRetry");
const canvasFrame = document.getElementById("canvasFrame");
const canvas = document.getElementById("photoCanvas");
const ctx = canvas.getContext("2d");

const inputFolderName = document.getElementById("inputFolderName");
const waSection = document.getElementById("waSection");
const waNumber = document.getElementById("waNumber");
const driveLink = document.getElementById("driveLink");
const btnSendWA = document.getElementById("btnSendWA");

// TODO: PASTE URL DEPLOYMENT GAS YANG BARU DI SINI
const GAS_URL =
  "https://script.google.com/macros/s/AKfycbz97DZLyCeyM39ER6KNKeC2Di0O2VgK5ILgplMY-UxouObvKJKU7QLdHnc6IX9uvxQ/exec";

// Variabel penyimpan state untuk fitur "Coba Lagi"
let savedBase64Image = null;
let savedFolderName = null;

// Util functions for UI state
function setStatus(message, type = "info", isLoading = false) {
  statusContainer.classList.remove("hidden", "error", "success");
  
  if (type === "error") statusContainer.classList.add("error");
  if (type === "success") statusContainer.classList.add("success");
  
  statusBox.innerHTML = message;
  
  if (isLoading) {
    loadingSpinner.classList.remove("hidden");
  } else {
    loadingSpinner.classList.add("hidden");
  }
}

function resetUI() {
  waSection.classList.add("hidden");
  canvasFrame.classList.add("hidden");
  statusContainer.classList.add("hidden");
  btnRetry.classList.add("hidden");
}

// ==========================================
// 2. LOGIKA SAAT FOLDER FOTO DIPILIH
// ==========================================
folderInput.addEventListener("change", async (event) => {
  const folderName = inputFolderName.value.trim();
  resetUI();

  // Validasi: Pastikan nama pengunjung/folder sudah diisi duluan
  if (!folderName) {
    setStatus('<i class="fa-solid fa-circle-exclamation"></i> Harap isi Nama Pengunjung terlebih dahulu!', "error");
    folderInput.value = ""; // Reset pilihan file agar bisa diklik lagi nanti
    
    // Focus and highlight the input field for better UX
    inputFolderName.focus();
    inputFolderName.style.borderColor = "var(--error)";
    inputFolderName.style.boxShadow = "0 0 15px rgba(255, 77, 77, 0.4)";
    setTimeout(() => { 
        inputFolderName.style.borderColor = "";
        inputFolderName.style.boxShadow = ""; 
    }, 2000);
    return;
  }

  setStatus("Memeriksa isi folder...", "info", true);

  // Saring file, pastikan hanya mengambil gambar
  const files = Array.from(event.target.files).filter((file) =>
    file.type.startsWith("image/")
  );

  if (files.length < 3) {
    setStatus('<i class="fa-solid fa-triangle-exclamation"></i> Gagal: Folder harus berisi minimal 3 pas foto!', "error");
    folderInput.value = "";
    return;
  }

  const top3Files = files.slice(0, 3);

  // Setup ukuran Canvas menyesuaikan frame
  canvas.width = 600;
  canvas.height = 1400;

  // Background putih dasar
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  try {
    setStatus("Mencetak fotomu ke dalam strip...", "info", true);

    // Load 3 gambar secara bersamaan
    const img1 = await loadImage(top3Files[0]);
    const img2 = await loadImage(top3Files[1]);
    const img3 = await loadImage(top3Files[2]);

    // Gambar 3 foto ke canvas (Koordinat: X, Y, Lebar, Tinggi) menggunakan crop object-fit cover
    drawCoverImage(ctx, img1, 55, 125, 490, 310);
    drawCoverImage(ctx, img2, 55, 465, 490, 310);
    drawCoverImage(ctx, img3, 55, 805, 490, 310);

    // Load Frame Photobooth Transparan
    const frameImg = new Image();
    frameImg.src = "frame-photobooth.png";

    frameImg.onload = () => {
      // Tumpuk frame di paling atas
      ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);

      // Show canvas with animation
      canvasFrame.classList.remove("hidden");

      // Konversi canvas jadi data gambar (Base64)
      const base64Image = canvas.toDataURL("image/png");

      setStatus("Strip berhasil dibuat! Mengirim ke server...", "info", true);

      // Jalankan fungsi kirim ke Drive
      uploadToDrive(base64Image, folderName);
    };

    frameImg.onerror = () => {
      setStatus('<i class="fa-solid fa-bug"></i> Error: File \'frame-photobooth.png\' tidak ditemukan.', "error");
    };
  } catch (error) {
    setStatus('<i class="fa-solid fa-triangle-exclamation"></i> Error: Gagal membaca file gambar.', "error");
    console.error(error);
  }
});

// ==========================================
// 3. FUNGSI BANTUAN UNTUK LOAD GAMBAR
// ==========================================
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => resolve(img);
    img.onerror = reject;
  });
}

function drawCoverImage(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const targetRatio = w / h;

  let sWidth = img.width;
  let sHeight = img.height;
  let sx = 0;
  let sy = 0;

  if (imgRatio > targetRatio) {
    sWidth = img.height * targetRatio;
    sx = (img.width - sWidth) / 2;
  } else {
    sHeight = img.width / targetRatio;
    sy = (img.height - sHeight) / 2;
  }

  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
}

// ==========================================
// 4. FUNGSI KIRIM GAMBAR KE GOOGLE DRIVE
// ==========================================
async function uploadToDrive(base64Image, folderName) {
  // Simpan state untuk button coba lagi
  savedBase64Image = base64Image;
  savedFolderName = folderName;
  btnRetry.classList.add("hidden");

  const payload = {
    image: base64Image,
    filename: `${folderName}_Photobooth.png`,
    folderName: folderName, // Mengirim nama folder agar dibuatkan sub-folder di Drive
  };

  try {
    const response = await fetch(GAS_URL, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (result.status === "success") {
      setStatus('<i class="fa-solid fa-circle-check"></i> <b>Selesai!</b> Fotomu sudah aman tersimpan.', "success", false);

      // Munculkan menu WhatsApp
      waSection.classList.remove("hidden");

      // Otomatis isi kolom Link Drive dari respons Apps Script
      driveLink.value = result.url;
      
      // Auto scroll to WA section for mobile
      setTimeout(() => {
        waSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 300);
    } else {
      setStatus('<i class="fa-solid fa-triangle-exclamation"></i> Gagal menyimpan ke server. Cek log Apps Script.', "error");
      btnRetry.classList.remove("hidden");
      console.error(result.message);
    }
  } catch (error) {
    setStatus('<i class="fa-solid fa-wifi"></i> Koneksi Gagal: Coba periksa koneksi internetmu.', "error");
    btnRetry.classList.remove("hidden");
    console.error(error);
  }
}

// Logika event listener untuk tombol coba lagi
btnRetry.addEventListener("click", () => {
  if (savedBase64Image && savedFolderName) {
    setStatus("Mencoba mengunggah ulang...", "info", true);
    uploadToDrive(savedBase64Image, savedFolderName);
  }
});

// ==========================================
// 5. LOGIKA KIRIM PESAN WHATSAPP
// ==========================================
btnSendWA.addEventListener("click", () => {
  let phone = waNumber.value.trim();
  const link = driveLink.value.trim();

  // Validasi apakah nomor WA sudah diisi
  if (!phone || !link) {
    const originalText = btnSendWA.innerHTML;
    btnSendWA.innerHTML = '<i class="fa-solid fa-xmark"></i> Isi Nomor WA dulu!';
    btnSendWA.style.background = "linear-gradient(135deg, #ff4d4d 0%, #cc0000 100%)";
    setTimeout(() => {
        btnSendWA.innerHTML = originalText;
        btnSendWA.style.background = "";
    }, 2000);
    waNumber.focus();
    return;
  }

  // Pembersihan & Format Nomor WA (Ubah 08 atau +62 menjadi awalan 62)
  if (phone.startsWith("0")) {
    phone = "62" + phone.substring(1);
  } else if (phone.startsWith("+62")) {
    phone = "62" + phone.substring(3);
  } else if (!phone.startsWith("62")) {
    phone = "62" + phone;
  }

  // Hapus spasi, strip, atau karakter aneh lainnya
  phone = phone.replace(/\D/g, "");

  // Template Pesan WA (Menggunakan enter \n agar rapi)
  const messageTemplate = `📸 KENANGAN PAMERAN KELAS 8 PHOTOBOOTH

Assalamu'alaikum Warahmatullahi Wabarakatuh.

Halo Ayah/bunda atau Ananda! Kami dari Tim Photobooth kelas 8! Terima kasih telah berkunjung ke pameran karya kami. Hasil foto Ayah/bunda dan ananda sudah siap! dapat diunduh melalui tautan Google Drive di bawah ini:

Link Foto: ${link}

Terimakasih banyak! sampai jumpa di pameran tahun berikutnya ~

(Ini adalah Pesan Otomatis)
--------------------------------------------
🌟 INFO SPMB TA. 2026/2027 🌟

Dapatkan pendidikan terbaik untuk buah hati Anda. Info & Registrasi:
🌐 www.ppdb.ppiabaitulmaal.sch.id

Call & WA Center SMPIP Baitul Maal:
📞 021-735-8755 (Kantor)
📱 wa.me/6281284422270 (WhatsApp)

Official Account:
📱 Instagram: @smpip_baitul_maal
▶️ YouTube: SMPIP Baitul Maal
🎵 TikTok: @smpip_baitulmaal
📘 FB: Smpip Baitul Maal

-EL VEINTE`;

  // Encode teks agar aman dipakai di URL
  const encodedMessage = encodeURIComponent(messageTemplate);

  // Buat URL API WhatsApp
  const waUrl = `https://api.whatsapp.com/send?phone=${phone}&text=${encodedMessage}`;

  // Buka WhatsApp di tab baru
  window.open(waUrl, "_blank");
});
