// =========================================================
// IntelliAssist AI — Application Logic
// =========================================================

// ─── State ───
let currentUser   = null;
let currentChatId = null;
let uploadedFile  = null;

// ─── Page References ───
const pages = {
  landing:   document.getElementById('landing-page'),
  auth:      document.getElementById('auth-page'),
  dashboard: document.getElementById('dashboard-page')
};

// ─── Bootstrap ───
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  checkAuth();
});

// =========================================================
// THEME
// =========================================================
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

// =========================================================
// GREETING
// =========================================================
function getTimeBasedGreeting(username) {
  const hour = new Date().getHours();
  let greeting, emoji;
  
  if (hour >= 5 && hour < 12) {
    greeting = 'Good Morning';
    emoji = '☀️';
  } else if (hour >= 12 && hour < 17) {
    greeting = 'Good Afternoon';
    emoji = '🌤️';
  } else if (hour >= 17 && hour < 21) {
    greeting = 'Good Evening';
    emoji = '🌆';
  } else {
    greeting = 'Good Night';
    emoji = '🌙';
  }
  
  return `${greeting}, ${username} ${emoji}`;
}

function updateGreeting() {
  const greetingEl = document.getElementById('greeting-text');
  if (greetingEl && currentUser) {
    greetingEl.textContent = getTimeBasedGreeting(currentUser.username);
  }
}

// =========================================================
// NAVIGATION
// =========================================================
function showPage(name) {
  Object.values(pages).forEach(p => p.classList.remove('active'));
  pages[name].classList.add('active');
}

// =========================================================
// AUTH
// =========================================================
function checkAuth() {
  const raw = localStorage.getItem('currentUser');
  if (raw) {
    currentUser = JSON.parse(raw);
    showPage('dashboard');
    renderChatHistory();
    startNewChat();
    updateGreeting();
  } else {
    showPage('landing');
  }
}

function getUsers() {
  const raw = localStorage.getItem('users');
  return raw ? JSON.parse(raw) : {};
}

function login(username, password) {
  const users = getUsers();
  return users[username] && users[username].password === password;
}

function signup(username, password) {
  if (username.length < 3) return { ok: false, msg: 'Username must be at least 3 characters.' };
  if (password.length < 4) return { ok: false, msg: 'Password must be at least 4 characters.' };
  const users = getUsers();
  if (users[username])     return { ok: false, msg: 'Username already taken.' };
  users[username] = { password };
  localStorage.setItem('users', JSON.stringify(users));
  return { ok: true };
}

function setCurrentUser(username) {
  currentUser = { username };
  localStorage.setItem('currentUser', JSON.stringify(currentUser));
  showPage('dashboard');
  renderChatHistory();
  startNewChat();
  updateGreeting();
}

function logout() {
  currentUser   = null;
  currentChatId = null;
  uploadedFile  = null;
  localStorage.removeItem('currentUser');
  showPage('landing');
}

// =========================================================
// CHAT STORAGE
// =========================================================
function getChats() {
  const key = 'chats_' + currentUser.username;
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}

function saveChats(chats) {
  localStorage.setItem('chats_' + currentUser.username, JSON.stringify(chats));
}

// =========================================================
// CHAT MANAGEMENT
// =========================================================
function startNewChat() {
  const id = 'chat_' + Date.now();
  currentChatId = id;
  uploadedFile  = null;

  const chats = getChats();
  chats.unshift({ id, title: 'New Conversation', messages: [], createdAt: new Date().toISOString() });
  saveChats(chats);

  renderChatHistory();
  renderMessages([]);
  hideFilePill();
  updateGreeting();
}

function loadChat(id) {
  currentChatId = id;
  uploadedFile  = null;
  hideFilePill();

  const chat = getChats().find(c => c.id === id);
  if (chat) renderMessages(chat.messages);
  renderChatHistory();
  updateGreeting();
}

function deleteChat(id) {
  let chats = getChats().filter(c => c.id !== id);
  saveChats(chats);

  if (id === currentChatId) {
    chats.length ? loadChat(chats[0].id) : startNewChat();
  } else {
    renderChatHistory();
  }
}

// =========================================================
// RENDER HELPERS
// =========================================================
function renderChatHistory() {
  const container = document.getElementById('chat-history');
  const chats     = getChats();

  if (!chats.length) {
    container.innerHTML = '<p class="text-xs text-gray-500 dark:text-gray-600 px-2">No chats yet</p>';
    return;
  }

  container.innerHTML = chats.map(c => `
    <div class="chat-hist-item ${c.id === currentChatId ? 'active' : ''} group flex items-center justify-between rounded-lg px-3 py-2 cursor-pointer"
         onclick="loadChat('${c.id}')">
      <span class="truncate text-sm text-gray-800 dark:text-gray-200" style="max-width:170px;">${escHtml(c.title)}</span>
      <button class="opacity-0 group-hover:opacity-100 transition-opacity ml-2 flex-shrink-0 text-gray-500 hover:text-red-500"
              onclick="event.stopPropagation();deleteChat('${c.id}')" title="Delete">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
      </button>
    </div>
  `).join('');
}

function renderMessages(messages) {
  const container  = document.getElementById('chat-messages');
  const emptyState = document.getElementById('empty-state');

  if (!messages.length) {
    container.innerHTML = '';
    container.appendChild(emptyState);
    emptyState.classList.remove('hidden');
    updateGreeting();
    return;
  }

  emptyState.classList.add('hidden');

  container.innerHTML = messages.map((msg, i) => {
    const isUser  = msg.role === 'user';
    const fileTag = msg.fileInfo ? `
      <div class="flex items-center gap-1.5 mb-2 pb-1.5 border-b ${isUser ? 'border-white/25' : 'border-gray-200 dark:border-gray-600'}">
        <svg class="w-3.5 h-3.5 ${msg.fileInfo.type === 'pdf' ? 'text-emerald-300' : 'text-emerald-300'}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          ${msg.fileInfo.type === 'pdf'
            ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>'
            : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>'}
        </svg>
        <span class="text-xs opacity-75">${escHtml(msg.fileInfo.name)}</span>
      </div>` : '';

    return `
      <div class="anim-fadeup flex ${isUser ? 'justify-end' : 'justify-start'}" style="animation-delay:${Math.min(i * 0.06, 0.4)}s">
        <div class="max-w-[75%] ${isUser ? 'bubble-user' : 'bubble-ai'} px-4 py-3 shadow-sm">
          ${fileTag}
          <p class="text-sm whitespace-pre-wrap leading-relaxed">${escHtml(msg.content)}</p>
        </div>
      </div>`;
  }).join('');

  // Re-append hidden empty state so it stays in DOM for future use
  container.appendChild(emptyState);
  emptyState.classList.add('hidden');

  container.scrollTop = container.scrollHeight;
}

function showTypingIndicator() {
  const container  = document.getElementById('chat-messages');
  const emptyState = document.getElementById('empty-state');
  emptyState.classList.add('hidden');

  const indicator = document.createElement('div');
  indicator.id        = 'typing-indicator';
  indicator.className = 'flex justify-start';
  indicator.innerHTML = `
    <div class="bubble-ai px-4 py-3 shadow-sm flex items-center gap-0.5">
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    </div>`;
  container.insertBefore(indicator, emptyState);
  container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typing-indicator');
  if (el) el.remove();
}

// ─── File Pill ───
function showFilePill(name, type) {
  document.getElementById('file-info').classList.remove('hidden');
  document.getElementById('file-name').textContent = name;
  document.getElementById('pill-pdf-icon').classList.toggle('hidden', type !== 'pdf');
  document.getElementById('pill-img-icon').classList.toggle('hidden', type !== 'image');
}

function hideFilePill() {
  document.getElementById('file-info').classList.add('hidden');
  document.getElementById('pdf-upload').value   = '';
  document.getElementById('image-upload').value = '';
}

// ─── Escape HTML ───
function escHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str));
  return d.innerHTML;
}

// =========================================================
// SEND & AI RESPONSE
// =========================================================
function sendMessage() {
  const input   = document.getElementById('chat-input');
  const content = input.value.trim();
  if (!content) return;

  const chats   = getChats();
  const chatIdx = chats.findIndex(c => c.id === currentChatId);
  if (chatIdx === -1) return;

  // Build user message
  const userMsg = { role: 'user', content, timestamp: new Date().toISOString() };
  if (uploadedFile) userMsg.fileInfo = { name: uploadedFile.name, type: uploadedFile.type };

  chats[chatIdx].messages.push(userMsg);

  // Auto-title on first message
  if (chats[chatIdx].messages.length === 1) {
    chats[chatIdx].title = content.substring(0, 38) + (content.length > 38 ? '…' : '');
  }

  saveChats(chats);
  renderMessages(chats[chatIdx].messages);
  input.value        = '';
  input.style.height = 'auto';

  // Clear attached file
  uploadedFile = null;
  hideFilePill();

  // Show typing → generate response after delay
  showTypingIndicator();
  const delay = 800 + Math.random() * 900;
  setTimeout(() => generateAIResponse(content, userMsg.fileInfo), delay);
}

function generateAIResponse(userText, fileInfo) {
  removeTypingIndicator();

  const chats   = getChats();
  const chatIdx = chats.findIndex(c => c.id === currentChatId);
  if (chatIdx === -1) return;

  let response;
  if (fileInfo && fileInfo.type === 'pdf')        response = mockPDF(userText, fileInfo.name);
  else if (fileInfo && fileInfo.type === 'image') response = mockImage(userText, fileInfo.name);
  else                                            response = mockChat(userText);

  chats[chatIdx].messages.push({ role: 'ai', content: response, timestamp: new Date().toISOString() });
  saveChats(chats);
  renderMessages(chats[chatIdx].messages);
  renderChatHistory();
}

// ─── Mock Response Pools ───
function mockChat() {
  const pool = [
    "That's a great point! Let me break this down for you. The key thing to consider here is the broader context — when you factor that in, a few patterns start to emerge that might be useful.",
    "Good question. Based on what you've shared, I'd suggest approaching this in stages. First, gather the relevant information, then evaluate your options before committing to a path.",
    "Interesting! There are actually several angles to consider here. The most important factor tends to be consistency — small, steady progress usually outperforms big, sporadic efforts.",
    "I appreciate you asking about this. Here's how I'd think about it: start by defining what success looks like for you, then work backwards to figure out the concrete steps needed.",
    "Sure! To give you the most helpful answer, it helps to consider a few things. What's your timeline, and what constraints are you working within? In the meantime, here's a general framework that often works well.",
    "Great topic. The short answer is that it depends on your specific situation, but here's a solid general approach: prioritize clarity first, then execution. Most people skip the clarity step and end up reworking things later."
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

function mockPDF(msg, name) {
  const pool = [
    `I've reviewed "${name}". Based on your question, the document contains several relevant sections. The key takeaway appears in the main body — it outlines the core framework you're asking about and provides supporting data to back it up.`,
    `After analyzing "${name}", I found that your question is addressed in detail. The document breaks this topic into clear segments. The most relevant portion highlights the methodology and expected outcomes.`,
    `Looking through "${name}", there are a few sections that directly relate to what you're asking. The document provides a structured overview, and the conclusion section summarizes the main findings concisely.`,
    `I've processed "${name}" and identified the relevant content. The document covers this topic thoroughly — particularly in the analysis section, where the data and reasoning are laid out step by step.`
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

function mockImage(msg, name) {
  const pool = [
    `I've analyzed "${name}". The image contains several distinct elements. Based on your question, the most notable features include the composition, the key subjects in focus, and the overall context — all of which point toward what you're asking about.`,
    `After examining "${name}", I can see a number of relevant details. The image captures a clear scene, and the elements you're asking about are visible in the foreground. Here's what stands out most from a closer look.`,
    `Looking at "${name}", the visual content is rich with detail. The layout and composition provide good context for your question. I'd highlight the central elements as the most informative part of this image.`,
    `I've reviewed "${name}" carefully. The image shows a well-structured scene. Regarding your question — the answer can largely be inferred from the visual cues present, particularly the arrangement and context of the main subjects.`
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =========================================================
// FILE HANDLING
// =========================================================
function handleFileUpload(file, type) {
  uploadedFile = { name: file.name, type };
  showFilePill(file.name, type);
}

// =========================================================
// EVENT BINDINGS
// =========================================================
function bindEvents() {
  // ── Theme Toggles ──
  document.getElementById('landing-theme-toggle').addEventListener('click', toggleTheme);
  document.getElementById('sidebar-theme-toggle').addEventListener('click', toggleTheme);

  // ── Navigation ──
  document.getElementById('get-started-btn').addEventListener('click', () => showPage('auth'));
  document.getElementById('auth-back-btn').addEventListener('click', () => showPage('landing'));

  // ── Auth Tabs ──
  document.getElementById('login-tab').addEventListener('click',  () => switchAuthTab('login'));
  document.getElementById('signup-tab').addEventListener('click', () => switchAuthTab('signup'));

  // ── Login ──
  document.getElementById('login-btn').addEventListener('click', () => {
    const user = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value;
    const err  = document.getElementById('login-error');

    if (!user || !pass)        { showErr(err, 'Please fill in all fields.'); return; }
    if (!login(user, pass))    { showErr(err, 'Invalid username or password.'); return; }

    err.classList.add('hidden');
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    setCurrentUser(user);
  });

  // ── Signup ──
  document.getElementById('signup-btn').addEventListener('click', () => {
    const user    = document.getElementById('signup-username').value.trim();
    const pass    = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;
    const err     = document.getElementById('signup-error');

    if (!user || !pass || !confirm) { showErr(err, 'Please fill in all fields.'); return; }
    if (pass !== confirm)           { showErr(err, 'Passwords do not match.');     return; }

    const result = signup(user, pass);
    if (!result.ok) { showErr(err, result.msg); return; }

    err.classList.add('hidden');
    document.getElementById('signup-username').value  = '';
    document.getElementById('signup-password').value  = '';
    document.getElementById('signup-confirm').value   = '';
    setCurrentUser(user);
  });

  // ── Logout ──
  document.getElementById('sidebar-logout-btn').addEventListener('click', logout);

  // ── New Chat ──
  document.getElementById('new-chat-btn').addEventListener('click', startNewChat);

  // ── Send ──
  document.getElementById('send-btn').addEventListener('click', sendMessage);
  document.getElementById('chat-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  // ── File Uploads ──
  document.getElementById('pdf-upload').addEventListener('change', e => {
    if (e.target.files[0]) handleFileUpload(e.target.files[0], 'pdf');
  });
  document.getElementById('image-upload').addEventListener('change', e => {
    if (e.target.files[0]) handleFileUpload(e.target.files[0], 'image');
  });
  document.getElementById('remove-file-btn').addEventListener('click', () => {
    uploadedFile = null;
    hideFilePill();
  });

  // ── Textarea auto-resize ──
  document.getElementById('chat-input').addEventListener('input', function () {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 140) + 'px';
  });
}

// ─── Auth Tab Switcher ───
function switchAuthTab(tab) {
  const loginTab   = document.getElementById('login-tab');
  const signupTab  = document.getElementById('signup-tab');
  const loginForm  = document.getElementById('login-form-container');
  const signupForm = document.getElementById('signup-form-container');

  if (tab === 'login') {
    loginTab.classList.add('tab-active');
    signupTab.classList.remove('tab-active');
    loginForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
  } else {
    signupTab.classList.add('tab-active');
    loginTab.classList.remove('tab-active');
    signupForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  }
  document.getElementById('login-error').classList.add('hidden');
  document.getElementById('signup-error').classList.add('hidden');
}

// ─── Error Helper ───
function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
}