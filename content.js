// content.js
if (!window.factScrapperLoaded) {
  window.factScrapperLoaded = true;

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    
    // --- TUGAS 1: AMBIL TEKS ---
    if (request.action === "ambil_teks") {
       try {
        let title = document.querySelector('h1') ? document.querySelector('h1').innerText : document.title;
        let paragraphs = Array.from(document.querySelectorAll('p')).map(p => p.innerText).join("\n");
        if(!paragraphs || paragraphs.length < 50) paragraphs = document.body.innerText.substring(0, 1500);
        sendResponse({ data_teks: title + "\n\n" + paragraphs });
       } catch(e) { sendResponse({ data_teks: "" }); }
       return true;
    }

    // --- TUGAS 2: TAMPILKAN HASIL ---
    if (request.action === "tampilkan_banner") {
      // Banner
      buatBannerFloating(request.label, request.confidence, request.original_link);
      
      // Stabilo
      if (request.highlights && request.highlights.length > 0) {
        stabiloTeks(request.highlights);
      }
    }
  });
}

function buatBannerFloating(label, confidence, originalLink) {
  const oldBanner = document.getElementById('factscrapper-banner');
  if (oldBanner) oldBanner.remove();

  const banner = document.createElement('div');
  banner.id = 'factscrapper-banner';

  const isHoax = label.toLowerCase().includes("hoax");
  const bgColor = isHoax ? '#FF0000' : '#d4fc79'; 
  const textColor = isHoax ? '#FFFFFF' : '#2d3436'; 
  
  let htmlContent = `<span>${isHoax ? 'Diduga HOAX' : 'Kemungkinan VALID'} (${parseInt(confidence)}%)</span>`;

  if (originalLink) {
      htmlContent += `
        <a href="${originalLink}" target="_blank" style="
            display: inline-block; padding: 6px 15px; margin-top: 5px;
            background: white; color: #333; text-decoration: none;
            font-size: 13px; border-radius: 20px; font-weight: bold;">
            🔍 Cek Sumber Asli
        </a>`;
  }

  banner.innerHTML = htmlContent;
  banner.style.cssText = `
    position: fixed !important; top: 20px !important; left: 50% !important;
    transform: translateX(-50%) !important; z-index: 2147483647 !important;
    padding: 15px 30px !important; background-color: ${bgColor} !important;
    color: ${textColor} !important; font-family: sans-serif !important;
    font-size: 18px !important; font-weight: bold !important;
    border-radius: 50px !important; display: flex !important; 
    flex-direction: column !important; align-items: center !important;
    min-width: 300px !important; animation: slideDown 0.5s ease-out !important;`;

  const styleSheet = document.createElement("style");
  styleSheet.innerText = `@keyframes slideDown { from { top: -100px; opacity: 0; } to { top: 20px; opacity: 1; } }`;
  document.head.appendChild(styleSheet);

  banner.addEventListener('click', (e) => {
    if(e.target.tagName !== 'A') { banner.remove(); }
  });
  document.body.appendChild(banner);
}

function stabiloTeks(kalimatList) {
    const paragraphs = document.querySelectorAll('p, h1, h2, h3, h4, li');
    
    kalimatList.forEach(kalimat => {
        let searchStr = kalimat.trim();
        if (searchStr.length < 5) return;
        
        // Bersihkan enter dari search string biar cocok sama HTML
        searchStr = searchStr.replace(/(\r\n|\n|\r)/gm, " ");

        paragraphs.forEach(p => {
            if (p.innerText.toLowerCase().includes(searchStr.toLowerCase())) {
                const regex = new RegExp(`(${escapeRegExp(searchStr)})`, "gi");
                p.innerHTML = p.innerHTML.replace(regex, 
                    `<mark style="background-color: #ffeaa7; color: #000; border-bottom: 3px solid red;">$1</mark>`
                );
            }
        });
    });
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); 
}