(() => {
  const BASE  = (window.AI_KIT && window.AI_KIT.API_BASE) || "http://localhost:3001";
  const input = document.getElementById('chatInput');
  const mic2  = document.getElementById('mic2');
  const mainCircle = document.getElementById('mainCircle');
  const statusText = document.getElementById('status-text');

  // ---------- ЧАТ-ОКНО ----------
  let log = document.querySelector('.chat-window');
  if (!log) {
    log = document.createElement('div');
    log.className = 'chat-window';
    document.body.appendChild(log);
  }

  const history = [];
  function bubble(role, text) {
    const row = document.createElement('div');
    row.className = `row ${role}`;
    const el = document.createElement('div');
    el.className = `bubble ${role}`;
    el.textContent = text;
    row.appendChild(el);
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
    return el;
  }
  // плавная печать ответа ассистента
  async function typeText(element, text, speed = 18) {
    if (!element) return;

    element.classList.add('typing');
    element.textContent = '';

    for (let i = 0; i < text.length; i++) {
      element.textContent += text[i];

      // автоскролл чата
      if (log) {
        log.scrollTop = log.scrollHeight;
      }

      await new Promise(res => setTimeout(res, speed));
    }

    element.classList.remove('typing');
  }

  async function sendText(text) {
    if (!text?.trim()) return;
  
    // user bubble
    bubble('user', text);
    history.push({ role: 'user', content: text });
    if (input) input.value = '';
  
    // assistant typing bubble
    const typingEl = bubble('assistant', '…');
    typingEl.style.opacity = '0.65';
  
    try {
      mainCircle?.classList.add('thinking');
  
      // 1) ask your backend for AI reply
      const res = await fetch(`${BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history })
      });
  
      if (!res.ok) throw new Error(await res.text());
  
      const { reply } = await res.json();
  
      // 2) animate typing  
      typingEl.style.opacity = '1';
      await typeText(typingEl, reply, 18);
  
      // 3) save to history
      history.push({ role: 'assistant', content: reply });
  
      // 4) Call ElevenLabs TTS from your REAL TTS endpoint
      if (window.__VOICE_MODE__) {
        speakElevenLabs(reply);
    }
    
  
    } catch (e) {
      typingEl.textContent = `Ошибка: ${e.message || e}`;
      typingEl.style.opacity = '1';
    } finally {
      mainCircle?.classList.remove('thinking');
    }
  }
  



  
  // Enter в input → отправка
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); sendText(input.value || ''); }
  });

  // ---------- ОДНОРАЗОВЫЙ МИКРОФОН ----------
 

  // ---------- ГЛАВНЫЙ КРУГ ----------
  const SRg = (typeof window !== 'undefined') ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  let rec = null;
  let isRecording = false;

  function mainMicStart() {
    if (!SRg) { sendText('[mic] (STT недоступен)'); return; }
    if (isRecording) return;

    rec = new SRg();
    window.__recognition = rec;   // <-- IMPORTANT
    rec.lang = 'en-GB';
    rec.lang = 'ru-RU';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      isRecording = true;
      mainCircle?.classList.add('recording');
      statusText.textContent = "🎙 Listening... (tap to stop)";
    };
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      sendText(text);
    };
    rec.onerror = (e) => { console.error('Mic error', e); mainMicStop(); };
    rec.onend   = ()  => { mainMicStop(); };

    try { rec.start(); } catch {}
  }

  function mainMicStop() {
    try { rec?.stop(); } catch {}
    rec = null;
    isRecording = false;
    mainCircle?.classList.remove('recording');
    if (statusText) statusText.textContent = "Go ahead. I'm listening...";
  }

  mainCircle?.addEventListener('click', () => {
    isRecording ? mainMicStop() : mainMicStart();
  });

  // ---------- МАЛЕНЬКИЙ MIC2 → К БОЛЬШОМУ ----------
  mic2?.addEventListener('click', async () => {
    if (typeof window.goToSpeaking === 'function') {
      await window.goToSpeaking();
    } else {
      document.getElementById('chatbar')?.classList.remove('show');
      [mainCircle, statusText, document.querySelector('.buttons')]
        .forEach(el => { if (el) el.style.display = ''; });
    }
    mainCircle?.scrollIntoView({ behavior:'smooth', block:'center' });
    setTimeout(mainMicStart, 200);
  });
  // --- Text-to-Speech (TTS) ---

  async function speakElevenLabs(text, voice = "JBFqnCBsd6RMkjVDRZzb") {
    try {
      const res = await fetch(`${BASE}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice })
      });
  
      if (!res.ok) {
        console.error("TTS error:", await res.text());
        return;
      }
  
      const audioBuffer = await res.arrayBuffer();
      const audioBlob = new Blob([audioBuffer], { type: "audio/mpeg" });
      const audioURL = URL.createObjectURL(audioBlob);
  
      const audio = new Audio(audioURL);
  
      audio.onended = () => {
        URL.revokeObjectURL(audioURL);
      };
  
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => {
          console.warn("Autoplay blocked:", err);
        });
      }
    } catch (err) {
      console.error("Failed to play TTS:", err);
    }
  }
  document.getElementById("enable-voice").addEventListener("click", () => {
    const audio = new Audio();
    audio.play().catch(() => {});
    console.log("🔊 Voice enabled");
});

(() => {
  const voiceBtn = document.getElementById("voiceSettingsBtn");
  const chatBtn  = document.getElementById("chatSettingsBtn");
  const menu     = document.getElementById("settingsMenu");

  if (!menu) return;

  function toggleMenu(e) {
    e.stopPropagation();
    const hidden =
      menu.style.display === "none" || !menu.style.display;
    menu.style.display = hidden ? "block" : "none";
  }

  // Both buttons open/close the same menu
  voiceBtn?.addEventListener("click", toggleMenu);
  chatBtn?.addEventListener("click", toggleMenu);

  // Close menu when clicking outside
  document.addEventListener("click", (e) => {
    if (
      !menu.contains(e.target) &&
      e.target !== voiceBtn &&
      e.target !== chatBtn
    ) {
      menu.style.display = "none";
    }
  });
})();
window.__STOP_VOICE__ = function () {
  try {
      console.log("🛑 Stopping all voice activity...");

      // STOP STT
      if (window.__recognition) {
          try { window.__recognition.stop(); } catch {}
          window.__recognition = null;
      }

      // STOP TTS
      if (window.__elevenStreamController) {
          window.__elevenStreamController.abort();
          window.__elevenStreamController = null;
      }

      // STOP MIC STREAM
      if (window.__micStream) {
          window.__micStream.getTracks().forEach(t => t.stop());
          window.__micStream = null;
      }

      // Remove UI states
      const mc = document.getElementById("mainCircle");
      mc?.classList.remove("recording", "thinking", "speaking");

      console.log("✔ Voice fully stopped.");
  } catch (err) {
      console.warn("Voice stop error:", err);
  }
};

})();
  // ---------- ЭКСПОРТ ----------
  window.__AI_SEND__          = sendText;
  window.__AI_MAINMIC_START__ = mainMicStart;
  window.__AI_MAINMIC_STOP__  = mainMicStop;
  window.__micStream = stream;                 // store mic stream
  window.__recognition = recognition;          // store speech recognizer
  window.__elevenStreamController = controller; // store AbortController used for TTS
  window.__VOICE_MODE__ = false;



