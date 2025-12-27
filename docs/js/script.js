// =============================
// CLEAN SCRIPT.JS (final)
// =============================

// ------- ELEMENTS -------
const buttons      = document.querySelectorAll(".btn");
const micButton    = document.querySelector('.btn[aria-label="Chat"]');  // маленькая микрофон-кнопка в ряду
const settingsBtn  = document.querySelector('.btn[aria-label="Close"]');
const settingsMenu = document.getElementById("settingsMenu");
const mainCircle   = document.getElementById("mainCircle"); // БОЛЬШОЙ микрофон (реальная запись в ai.js)
const statusText   = document.getElementById("status-text");
const titleEl      = document.querySelector(".header h1");
const aiChatItem   = document.querySelector('[data-action="ai-chat"]');
const chatbar      = document.getElementById("chatbar");
const chatInput    = document.getElementById("chatInput");
const mic2         = document.getElementById("mic2"); // микрофон в chatbar (управляется в ai.js)


// ------- TEXT -------
const TEXT_LISTEN = "Go ahead. I'm listening...";

// ------- HELPERS -------
const wait = (ms) => new Promise(res => setTimeout(res, ms));

async function typeReplace(el, newText, stepDel = 25, stepAdd = 30) {
  if (!el) return;
  const current = el.textContent || "";
  for (let i = current.length; i >= 0; i--) { el.textContent = current.slice(0, i); await wait(stepDel); }
  for (let i = 1; i <= newText.length; i++) { el.textContent = newText.slice(0, i); await wait(stepAdd); }
}

// ------- PRESS FEEDBACK -------
buttons.forEach(btn => {
  btn.addEventListener("click", () => {
    btn.classList.add("pressed");
    setTimeout(() => btn.classList.remove("pressed"), 180);
  });
});

// ------- SPLASH (ONE-SHOT) -------
(function splashOnce() {
  const splash = document.getElementById('splash');
  if (!splash) return;

  const HOLD_MS = 2500;
  const finish = () => {
    splash.style.transition = 'opacity 600ms ease';
    splash.style.opacity = '0';
    setTimeout(() => { splash.remove(); document.body.classList.add('reveal'); }, 620);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(finish, HOLD_MS), { once: true });
  } else {
    setTimeout(finish, HOLD_MS);
  }
  setTimeout(finish, HOLD_MS + 3000); // fallback
})();

// ------- LOGIN UNLOCK -------
document.body.classList.add('locked'); // скрываем UI до логина
document.addEventListener('DOMContentLoaded', () => {
  const enterBtn  = document.querySelector('.enter-btn');
  const loginCard = document.querySelector('.login-card');
  if (!enterBtn || !loginCard) return;

  enterBtn.addEventListener('click', () => {
    loginCard.classList.add('success');
    setTimeout(() => {
      loginCard.classList.add('hide'); // fadeOut
      setTimeout(() => {
        document.body.classList.remove('reveal');
        document.body.classList.add('reveal');
        loginCard.remove();
        if (statusText) statusText.textContent = TEXT_LISTEN;
      }, 360);
    }, 500);
  });
});

// ------- SETTINGS MENU -------
if (settingsBtn && settingsMenu) {
  settingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    settingsMenu.style.display = (settingsMenu.style.display === "flex") ? "none" : "flex";
  });
  document.addEventListener("click", () => { settingsMenu.style.display = "none"; });
  settingsMenu.addEventListener("click", (e) => e.stopPropagation());
}

// ------- TRANSITION: SPEAKING <-> CHATTING -------
const toSlide = [
  document.getElementById('mainCircle'),
  document.getElementById('status-text'),
  document.querySelector('.buttons')
];
const circle = document.getElementById("mainCircle");

function startSpeakingAnimation() {
  circle.classList.remove("thinking", "recording");
  circle.classList.add("speaking");
}

function stopSpeakingAnimation() {
  circle.classList.remove("speaking");
}

async function goToChat() {
  window.__VOICE_MODE__ = false;
  if (window.__STOP_VOICE__) window.__STOP_VOICE__();

  await typeReplace(titleEl, 'Chatting With AI Bot', 18, 22);
  toSlide.forEach(el => { if (el) { el.style.display = ''; el.classList.remove('slide-up-in'); el.classList.add('slide-down-out'); } });
  await wait(600);
  toSlide.forEach(el => { if (el) el.style.display = 'none'; });
  chatbar?.classList.add('show');
}


async function playAudio(buffer) {
  startSpeakingAnimation();

  const audio = new Audio(URL.createObjectURL(buffer));
  audio.play();

  audio.onended = () => {
    stopSpeakingAnimation();
  };
}

async function goToSpeaking() {
  window.__VOICE_MODE__ = true;
  if (window.__STOP_VOICE__) window.__STOP_VOICE__(); // clean start

  await typeReplace(titleEl, 'Speaking To AI Bot', 18, 22);
  chatbar?.classList.remove('show');
  await wait(300);

  toSlide.forEach(el => {
    if (el) {
      el.style.display = '';
      el.classList.remove('slide-down-out');
      el.classList.add('slide-up-in');
    }
  });
}


// кнопка «Ai Chat» внутри меню
aiChatItem?.addEventListener('click', (e) => { e.stopPropagation(); goToChat(); });

// ------- SMALL MIC BUTTON (ряд кнопок) → перейти в ЧАТ + STT один раз -------
micButton?.addEventListener('click', async () => {
  await goToChat();
  setTimeout(() => { if (typeof window.__AI_MIC__ === 'function') window.__AI_MIC__(); }, 120);
});
micButton?.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    await goToChat();
    setTimeout(() => { if (window.__AI_MIC__) window.__AI_MIC__(); }, 120);
  }
});
// ===== SIDEBAR TOGGLER =====
document.addEventListener('DOMContentLoaded', () => {
  const burgerBtn = document.getElementById('burgerBtn');
  const scrim = document.getElementById('scrim');

  function toggleSidebar(force){
    document.body.classList.toggle(
      'sidebar-open',
      force ?? !document.body.classList.contains('sidebar-open')
    );
  }

  burgerBtn?.addEventListener('click', () => toggleSidebar());
  scrim?.addEventListener('click', () => toggleSidebar(false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggleSidebar(false);
  });
});
function spawnComet() {
  const comet = document.createElement("div");
  comet.className = "comet";

  // starting point (random)
  const startX = Math.random() * window.innerWidth;
  const startY = Math.random() * window.innerHeight;

  comet.style.left = `${startX}px`;
  comet.style.top = `${startY}px`;

  // ending point (random direction + distance)
  const angle = Math.random() * Math.PI * 2;
  const distance = Math.random() * 1000 + 500; // 300–800px
  const endX = Math.cos(angle) * distance;
  const endY = Math.sin(angle) * distance;

  comet.style.setProperty('--comet-translate', `translate(${endX}px, ${endY}px)`);

  // animation
  comet.style.animation = `cometFly 1.8s ease-out forwards`;

  document.body.appendChild(comet);

  // remove after animation is done
  setTimeout(() => comet.remove(), 2000);
}

// launch a comet every 10 seconds
setInterval(() => {
  
  setTimeout(spawnComet, 300);
}, 5000);
setInterval(() => {
  
  setTimeout(spawnComet, 300);
}, 5500);

// spawn one at start
setTimeout(spawnComet, 1000);

(function createRightStars() {
  const container = document.getElementById("right-starfield");
  const STAR_COUNT = 35;   // match the left side

  for (let i = 0; i < STAR_COUNT; i++) {
    const star = document.createElement("div");
    star.className = "right-star";

    const x = Math.random() * 240;
    const y = Math.random() * window.innerHeight;

    const twinkleTime = (2 + Math.random() * 4).toFixed(2) + "s";
    const driftX = (Math.random() * 20 - 10).toFixed(1) + "px";
    const driftY = (Math.random() * 20 - 10).toFixed(1) + "px";

    star.style.right = `${x}px`;
    star.style.top = `${y}px`;

    star.style.setProperty("--twinkle-time", twinkleTime);
    star.style.setProperty("--dx", driftX);
    star.style.setProperty("--dy", driftY);

    star.style.animation = `
      rightStarTwinkle var(--twinkle-time) infinite ease-in-out,
      rightStarDrift 6s infinite alternate ease-in-out
    `;

    container.appendChild(star);
  }
})();

(function createLeftStars() {
  const container = document.getElementById("left-starfield");
  const STAR_COUNT = 35;   // number of stars (change as needed)

  for (let i = 0; i < STAR_COUNT; i++) {
    const star = document.createElement("div");
    star.className = "left-star";

    const x = Math.random() * 240;   // area width
    const y = Math.random() * window.innerHeight;

    // random flicker speed
    const twinkleTime = (2 + Math.random() * 4).toFixed(2) + "s";

    // slight drift
    const driftX = (Math.random() * 20 - 10).toFixed(1) + "px";
    const driftY = (Math.random() * 20 - 10).toFixed(1) + "px";

    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    star.style.setProperty("--twinkle-time", twinkleTime);
    star.style.setProperty("--dx", driftX);
    star.style.setProperty("--dy", driftY);

    // combine twinkle + drift
    star.style.animation = `
      leftStarTwinkle var(--twinkle-time) infinite ease-in-out,
      leftStarDrift 6s infinite alternate ease-in-out
    `;

    container.appendChild(star);
  }
})();
// Chatbar settings menu toggle
// Chatbar settings menu toggle
const chatSettingsBtn = document.getElementById("chatSettingsBtn");
const chatSettingsMenu = document.getElementById("chatSettingsMenu");

chatSettingsBtn.addEventListener("click", (e) => {
  
  chatSettingsMenu.style.display =
    chatSettingsMenu.style.display = (chatSettingsMenu.style.display === "flex") ? "none" : "flex";
});

// prevent automatic closing when clicking inside menu
// close when clicking outside
document.addEventListener("click", () => {
  chatSettingsMenu.style.display = "none";
});

// Make both menus functional
// ---------------------------
// SHARED MENU ACTIONS (both menus)
// ---------------------------

// AI CHAT button (in BOTH menus)
document.querySelectorAll('[data-action="ai-chat"]').forEach(btn => {
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    console.log("AI Chat clicked");
    await goToChat();
  });
});

// ENABLE VOICE button (both menus)
document.querySelectorAll('[id="enable-voice"]').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    console.log("Enable Voice clicked");
    if (window.__ENABLE_VOICE__) window.__ENABLE_VOICE__();
  });
});

// Language button (both menus)
document.querySelectorAll('[data-action="language"]').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    console.log("Language clicked");
    // TODO: open language selector
  });
});



// NOTE:
// Главный круг #mainCircle НЕ обрабатываем здесь кликом — он управляется в js/ai.js:
//  - start/stop записи (SpeechRecognition)
//  - классы .recording / .thinking (см. voicechat.css)

// ------- EXPORT for ai.js / others -------
window.goToChat     = goToChat;
window.goToSpeaking = goToSpeaking;
