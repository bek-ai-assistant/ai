// js/chats.js — динамические чаты с localStorage
(() => {
  const LS_KEY = 'ai_chats_v1';
  const chatListEl = document.getElementById('chatList');
  const newChatBtn = document.getElementById('newChatBtn');
  const input = document.getElementById('chatInput');

  // ---------- STORAGE ----------
  const load = () => {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }
    catch { return {}; }
  };
  const save = (d) => localStorage.setItem(LS_KEY, JSON.stringify(d));

  // ---------- MODEL ----------
  let state = load();
  if (!state.chats) state.chats = {};
  if (!state.order) state.order = [];

  // если нет активного — создаём
  if (!state.activeId) setActive(createChat('New Chat'));

  function createChat(title = 'New Chat') {
    const id = 'c_' + Math.random().toString(36).slice(2, 9);
    state.chats[id] = { id, title, messages: [] };
    state.order.unshift(id);
    save(state);
    renderList();
    return id;
  }

  function setActive(id) {
    state.activeId = id;
    save(state);
    renderList();
    renderHistory();
  }

  const current = () => state.chats[state.activeId];

  function renameChat(id, title) {
    if (!state.chats[id]) return;
    state.chats[id].title = title || 'New Chat';
    save(state); renderList();
  }

  function addMessage(role, content) {
    const chat = current();
    if (!chat) return;
    chat.messages.push({ role, content, ts: Date.now() });
    if (role === 'user' && chat.title === 'New Chat') {
      renameChat(chat.id, content.slice(0, 32));
    }
    save(state);
  }

  // ---------- UI ----------
  function renderList() {
    if (!chatListEl) return;
    chatListEl.innerHTML = '';
  
    state.order.forEach(id => {
      const chat = state.chats[id];
      if (!chat) return;
  
      // container row
      const row = document.createElement('div');
      row.className = 'chat-row';
  
      // clickable title
      const a = document.createElement('a');
      a.href = '#';
      a.textContent = chat.title || 'New Chat';
      a.className = 'item' + (id === state.activeId ? '' : ' muted');
  
      // left-click → activate chat
      a.addEventListener('click', e => {
        e.preventDefault();
        setActive(id);
      });
  
      // right-click → still allow deleting
      a.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (!confirm('Удалить этот чат?')) return;
        deleteChat(id);
      });
  
      // X delete button
      const del = document.createElement('button');
      del.className = 'delete-chat';
      del.innerHTML = '×';
      del.title = 'Delete chat';
  
      del.addEventListener('click', e => {
        e.stopPropagation();  // prevents activating the chat
        e.preventDefault();
        deleteChat(id);
      });
  
      // add to row
      row.appendChild(a);
      row.appendChild(del);
  
      chatListEl.appendChild(row);
    });
  }
  
  function deleteChat(id) {
    delete state.chats[id];
    state.order = state.order.filter(x => x !== id);
  
    state.activeId = state.order[0] || createChat('New Chat');
  
    save(state);
    renderList();
    renderHistory();
  }
  

  function getLog() {
    let log = document.querySelector('[data-ai-log]');
    if (!log) { setTimeout(renderHistory, 60); return null; }
    return log;
  }

  function renderHistory() {
    const log = getLog(); if (!log) return;
    log.innerHTML = '';
    const chat = current(); if (!chat) return;

    chat.messages.forEach(m => {
      const wrap = document.createElement('div');
      wrap.style.display = 'flex';
      wrap.style.justifyContent = m.role === 'user' ? 'flex-end' : 'flex-start';

      const el = document.createElement('div');
      el.textContent = m.content;
      el.className = 'bubble ' + m.role;

      wrap.appendChild(el);
      log.appendChild(wrap);
    });

    log.scrollTop = log.scrollHeight;
  }

  // ---------- EVENTS ----------
  newChatBtn?.addEventListener('click', () => {
    const id = createChat('New Chat');
    setActive(id);
    if (input) input.value = '';
  });

  input?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const text = (input.value || '').trim(); if (!text) return;
    input.value = '';

    addMessage('user', text);
    renderHistory();

    if (typeof window.__AI_SEND__ === 'function') {
      window.__AI_SEND__(text);
    }
  });
// =======================================
//      TYPING ANIMATION (FINAL VERSION)
// =======================================

async function typeText(target, text, speed = 18) {
  if (!target) return;

  target.classList.add("typing");
  target.textContent = "";

  for (let i = 0; i < text.length; i++) {
    target.textContent += text[i];

    const log = getLog();
    if (log) log.scrollTop = log.scrollHeight;

    await new Promise(res => setTimeout(res, speed));
  }

  target.classList.remove("typing");
}


// =======================================
//         AI MESSAGE HOOK (FIXED)
// =======================================

const hookAI = () => {
  if (typeof window.__AI_SEND__ !== "function") {
    return setTimeout(hookAI, 50);
  }

  const original = window.__AI_SEND__;

  window.__AI_SEND__ = async (userText) => {
    const beforeCount = (getLog()?.childElementCount) || 0;

    // send message to backend
    await original(userText);

    // wait for ai.js to draw its bubble
    setTimeout(async () => {
      const log = getLog();
      if (!log) return;

      const chat = current();
      if (!chat) return;

      const rows = Array.from(log.children);
      if (rows.length <= beforeCount) return;

      const lastRow = rows[rows.length - 1];
      const backendBubble = lastRow.querySelector('.bubble');

      if (!backendBubble) return;

      const assistantText = backendBubble.textContent.trim();
      if (!assistantText) return;

      // save to localStorage
      addMessage("assistant", assistantText);

      // rerender all messages
      renderHistory();

      // after rerender, animate typing on the last bubble
      const log2 = getLog();
      const newRows = Array.from(log2.children);
      const last = newRows[newRows.length - 1];
      const bubble = last.querySelector('.bubble');

      if (!bubble) return;

      bubble.textContent = "";      // clear for animation
      await typeText(bubble, assistantText);
      
      
    }, 120); // slight delay to ensure bubble exists
  };
};

hookAI();



  // первый рендер
  renderList();
  renderHistory();
})();
