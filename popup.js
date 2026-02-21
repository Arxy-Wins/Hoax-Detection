document.addEventListener('DOMContentLoaded', async () => {
  
  // =================================================================
  // 1. SETUP URL SERVER (PENTING!)
  // =================================================================
  // Ganti dengan link Space Docker kamu yang sudah HIJAU
  // Contoh: "https://budi-deteksi-hoax.hf.space" (Tanpa garis miring di belakang)
  const API_BASE_URL = "https://arxywins-hoax-detection.hf.space"; 

  // =================================================================
  // 2. AMBIL ELEMENT HTML
  // =================================================================
  // View Utama & Report
  const mainView = document.getElementById('main-view');
  const reportView = document.getElementById('report-view');
  
  // Tombol Toggle & Status
  const btnToggle = document.getElementById('btn-toggle');
  const statusText = document.getElementById('status-text');
  
  // Ikon Status
  const iconCross = document.getElementById('icon-cross');
  const iconCheck = document.getElementById('icon-check');
  const iconLoad = document.getElementById('icon-load');

  // Navigasi Laporan
  const goToReportLink = document.getElementById('go-to-report'); // Link "Laporkan Kesalahan?"
  const btnBack = document.getElementById('btn-back'); // Tombol "Kembali"
  const inputLink = document.getElementById('input-link'); // Input link otomatis

  // =================================================================
  // 3. CEK STATUS SAAT PERTAMA DIBUKA
  // =================================================================
  const data = await chrome.storage.local.get("isAppOn");
  let isAppOn = data.isAppOn || false; 
  updateUI(isAppOn);

  // =================================================================
  // 4. LOGIKA TOMBOL ON/OFF
  // =================================================================
  btnToggle.addEventListener('click', async () => {
    isAppOn = !isAppOn; 
    await chrome.storage.local.set({ isAppOn: isAppOn });
    updateUI(isAppOn);

    if (isAppOn) {
      turnAppOn(); // Jalankan Scan
    } else {
        // Matikan: Reload tab biar banner hilang
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if(tab) chrome.tabs.reload(tab.id);
    }
  });

  // =================================================================
  // 5. FUNGSI SCANNING (PREDIKSI)
  // =================================================================
  async function turnAppOn() {
    // Ubah UI ke State ON (Loading...)
    mainView.className = "container state-on";
    statusText.innerText = "Sedang memindai...";
    iconCross.classList.add('hidden');
    iconCheck.classList.add('hidden');
    iconLoad.classList.remove('hidden');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if(tab.url && inputLink) inputLink.value = tab.url; // Isi link otomatis buat jaga-jaga kalau mau lapor

      // Suntik Script Content.js (biar bisa baca teks web)
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      }).catch(() => {});

      // Minta Teks dari Website
      setTimeout(() => {
        chrome.tabs.sendMessage(tab.id, { action: "ambil_teks" }, async (response) => {
          
          // UI jadi Hijau (Standby)
          iconLoad.classList.add('hidden');
          iconCheck.classList.remove('hidden');
          statusText.innerText = "Aplikasi Aktif";

          if (!response || !response.data_teks) return; 

          // Kirim ke Backend Hugging Face
          try {
            const res = await fetch(`${API_BASE_URL}/predict`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ 
                  text: response.data_teks,
                  url: tab.url 
              })
            });
            
            const data = await res.json();
            
            // Perintahkan content.js munculin banner hasil
            chrome.tabs.sendMessage(tab.id, {
              action: "tampilkan_banner",
              label: data.prediction,
              confidence: data.confidence,
              original_link: data.highlight_text // atau logic link asli kamu
            });

          } catch (err) { console.error("Backend Error", err); }
        });
      }, 500); // Delay dikit biar script siap

    } catch (err) {
      console.error(err);
      // Balikin ke status aman kalau error
      iconLoad.classList.add('hidden');
      iconCheck.classList.remove('hidden');
    }
  }

  // =================================================================
  // 6. FUNGSI UPDATE TAMPILAN (UI)
  // =================================================================
  function updateUI(isOn) {
    if (isOn) {
      mainView.className = "container state-on";
      statusText.innerText = "Aplikasi Aktif";
      iconCross.classList.add('hidden');
      iconCheck.classList.remove('hidden');
      
      // Auto-fill link saat UI update
      chrome.tabs.query({active:true, currentWindow:true}, tabs => {
          if(tabs[0] && inputLink) inputLink.value = tabs[0].url;
      });
    } else {
      mainView.className = "container state-off";
      statusText.innerText = "Aplikasi Mati";
      iconCheck.classList.add('hidden');
      iconCross.classList.remove('hidden');
    }
    iconLoad.classList.add('hidden'); 
  }

  // =================================================================
  // 7. FITUR LAPOR (REPORT)
  // =================================================================
  
  // A. Pindah Halaman (Main -> Report)
  if (goToReportLink) {
      goToReportLink.addEventListener('click', (e) => { 
          e.preventDefault(); 
          mainView.classList.add('hidden'); 
          reportView.classList.remove('hidden'); 
      });
  }

  // B. Tombol Kembali (Report -> Main)
  if (btnBack) {
      btnBack.addEventListener('click', () => { 
          reportView.classList.add('hidden'); 
          mainView.classList.remove('hidden'); 
      });
  }

  // C. Submit Form Laporan
  const reportForm = document.querySelector('.report-form');
  if (reportForm) {
    reportForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const btnKirim = reportForm.querySelector('button'); // Ambil tombol submit
      const originalText = btnKirim.innerText;
      btnKirim.innerText = "Mengirim..."; 
      btnKirim.disabled = true;

      // Ambil data dari input form (Pastikan urutan input di HTML sesuai)
      // Urutan biasanya: [0]Nama, [1]Email, [2]Link, [3]Pesan/Masalah
      const inputs = reportForm.querySelectorAll('input, textarea'); 
      
      const dataLaporan = { 
          nama: inputs[0].value, 
          email: inputs[1].value, 
          link: inputs[2].value, 
          masalah: inputs[3].value 
      };

      try {
        // Kirim ke Endpoint /report di Flask
        const res = await fetch(`${API_BASE_URL}/report`, {
          method: "POST", 
          headers: { "Content-Type": "application/json" }, 
          body: JSON.stringify(dataLaporan)
        });

        if (res.ok) { 
            alert("✅ Laporan berhasil dikirim! Terima kasih."); 
            reportForm.reset(); 
            reportView.classList.add('hidden'); 
            mainView.classList.remove('hidden'); 
        } else {
            alert("Gagal mengirim laporan. Server error.");
        }
      } catch (err) { 
          console.error(err);
          alert("Gagal koneksi ke server. Pastikan internet lancar."); 
      }
      
      // Balikin tombol seperti semula
      btnKirim.innerText = originalText; 
      btnKirim.disabled = false;
    });
  }

});