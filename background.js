// background.js

// =================================================================
// 1. KONFIGURASI SERVER
// =================================================================
// GANTI BAGIAN INI DENGAN LINK SPACE DOCKER KAMU
// Pastikan formatnya benar: https://[nama-space].hf.space/predict
const API_URL = "https://arxywins-hoax-detection.hf.space/predict"; 


// =================================================================
// 2. DENGARKAN PERUBAHAN TAB (FITUR OTOMATIS)
// =================================================================
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    // Jalankan hanya jika loading "complete" DAN URL-nya http/https (bukan setting chrome)
    if (changeInfo.status === 'complete' && /^http/.test(tab.url)) {
        
        // Cek status Saklar (ON/OFF) dari memori
        const data = await chrome.storage.local.get("isAppOn");
        
        if (data.isAppOn) {
            console.log("⏳ Loading selesai. Menunggu halaman stabil...");
            
            // --- FIX: DELAY 1.5 DETIK ---
            // Memberi waktu agar HTML halaman 100% siap sebelum kita scan
            setTimeout(() => {
                console.log("🚀 Memulai Scan Otomatis di:", tab.url);
                jalankanScan(tabId, tab);
            }, 1500); 
        }
    }
});

// =================================================================
// 3. FUNGSI INTI SCANNING
// =================================================================
async function jalankanScan(tabId, tab) {
    try {
        // A. Suntikkan content.js (Pastikan script ada di halaman)
        await chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content.js']
        }).catch(() => {}); // Abaikan error jika script sudah ada

        // B. Minta Teks dari Halaman
        chrome.tabs.sendMessage(tabId, { action: "ambil_teks" }, async (response) => {
            
            // Cek error koneksi (misal tab keburu ditutup)
            if (chrome.runtime.lastError || !response || !response.data_teks) {
                // console.log("Gagal ambil teks atau halaman kosong.");
                return;
            }

            // C. Kirim ke Server Hugging Face (Backend)
            try {
                // PANGGIL VARIABEL API_URL DI ATAS
                const res = await fetch(API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ 
                        text: response.data_teks,
                        url: tab.url // Kirim URL untuk fitur Cek Domain/Link Asli
                    })
                });
                
                const data = await res.json();

                // D. Kirim Balik Hasil ke Layar User (Banner)
                chrome.tabs.sendMessage(tabId, {
                    action: "tampilkan_banner",
                    label: data.prediction,
                    display_label: data.display_label, // Pakai label user-friendly (Terindikasi HOAX/Valid)
                    confidence: data.confidence,
                    original_link: data.original_link, // Link Asli
                    highlights: data.highlight_text    // Kalimat Stabilo
                });

            } catch (err) {
                console.error("Gagal koneksi ke Server:", err);
            }
        });

    } catch (err) {
        console.error("Error Scripting:", err);
    }
}