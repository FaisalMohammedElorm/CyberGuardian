/* =========================================================
   CYBER GUARDIAN — GAME LOGIC
   Vanilla JavaScript only. No frameworks, no external libs.
   ========================================================= */

/* ---------------------------------------------------------
   1. GAME STATE
   --------------------------------------------------------- */
const gameState = {
  score: 0,
  lives: 3,
  currentLevelIndex: 0,   // 0-based index into LEVELS array
  currentRoundIndex: 0,   // which round/question within a level
  timer: null,            // interval reference
  timeLeft: 0,
  levelComplete: false
};

const MAX_LIVES = 3;

/* ---------------------------------------------------------
   2. SOUND EFFECTS (generated with Web Audio API — no files needed,
      keeps the game 100% offline with zero external assets)
   --------------------------------------------------------- */
const AudioFX = {
  ctx: null,
  getCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    return this.ctx;
  },
  beep(freq, duration, type = 'sine', volume = 0.15) {
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = volume;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.stop(ctx.currentTime + duration);
    } catch (e) { /* audio not available - fail silently */ }
  },
  correct() { this.beep(880, 0.18, 'sine', 0.15); setTimeout(() => this.beep(1200, 0.15, 'sine', 0.12), 100); },
  wrong() { this.beep(180, 0.3, 'sawtooth', 0.15); },
  click() { this.beep(600, 0.05, 'square', 0.05); },
  win() { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => this.beep(f, 0.25, 'sine', 0.15), i * 150)); },
  lose() { [400, 300, 200, 100].forEach((f, i) => setTimeout(() => this.beep(f, 0.3, 'sawtooth', 0.15), i * 150)); }
};

/* ---------------------------------------------------------
   3. LEVEL DATA
   Each level teaches ONE cybersecurity concept.
   `type` determines which renderer/checker handles it.
   Rounds get progressively harder (less time, more items).
   --------------------------------------------------------- */
const LEVELS = [
  // ---------------- LEVEL 1: STRONG PASSWORDS ----------------
  {
    title: "Strong Passwords",
    type: "password",
    instruction: "Tap the STRONGEST password. Think length, randomness, and variety — not just symbols.",
    roundTime: 18,
    rounds: [
      {
        options: ["password123", "Summer2024", "P@ssw0rd!", "xK9#mQ2$vL8pR!"],
        correctIndex: 3,
        tip: "Long, random strings of mixed characters are far harder to crack than predictable words with substitutions."
      },
      {
        options: ["qwerty", "MyDogRex1998", "Th1s!sAL0ngP@ssphrase#42", "letmein"],
        correctIndex: 2,
        tip: "Length beats complexity — a long unique passphrase is stronger than a short 'clever' one."
      },
      {
        options: ["Iloveyou2", "correct-horse-battery-staple-92!", "abc123", "P@55word"],
        correctIndex: 1,
        tip: "Multiple random unrelated words strung together make passwords long and memorable, yet hard to guess."
      }
    ]
  },

  // ---------------- LEVEL 2: PHISHING EMAILS ----------------
  {
    title: "Phishing Emails",
    type: "email",
    instruction: "Read the email carefully. Is it PHISHING or LEGITIMATE?",
    roundTime: 16,
    rounds: [
      {
        sender: "security@paypa1-support.com",
        subject: "Urgent: Verify your account now or it will be suspended!",
        body: "Click here immediately to confirm your identity within 24 hours or your account will be permanently closed.",
        isPhishing: true,
        tip: "Misspelled domain ('paypa1'), urgent threats, and pressure to click fast are classic phishing signs."
      },
      {
        sender: "no-reply@amazon.com",
        subject: "Your order has shipped",
        body: "Hi, your recent order is on its way. You can track your package from your Orders page on Amazon.com.",
        isPhishing: false,
        tip: "Correct domain, no urgent threats, and it directs you to the official site rather than an external link."
      },
      {
        sender: "support@bank0famerica-secure.net",
        subject: "Suspicious activity detected on your account",
        body: "We noticed an unusual login attempt. Verify your SSN and password immediately here to restore access.",
        isPhishing: true,
        tip: "Legitimate banks never ask for your SSN or password by email — and the domain is fake ('bank0f...-secure.net')."
      }
    ]
  },

  // ---------------- LEVEL 3: FAKE WEBSITES ----------------
  {
    title: "Fake Websites",
    type: "url",
    instruction: "Look at the address bar. Is this website REAL or FAKE?",
    roundTime: 14,
    rounds: [
      { url: "https://www.paypal.com/signin", isFake: false, tip: "Correct domain and secure (https)." },
      { url: "http://paypal-security-verify.com/login", isFake: true, tip: "Not the real PayPal domain, and not even secured with https." },
      { url: "https://accounts.google.com/signin/v2", isFake: false, tip: "Official Google subdomain over a secure connection." },
      { url: "https://www.amaz0n-deals.net/prize-claim", isFake: true, tip: "Zero instead of 'o', and a suspicious unrelated domain ending." }
    ]
  },

  // ---------------- LEVEL 4: SAFE DOWNLOADS (drag & drop) ----------------
  {
    title: "Safe Downloads",
    type: "dragfiles",
    instruction: "Drag each file into the SAFE FOLDER or QUARANTINE. Watch for suspicious executables!",
    roundTime: 45,
    files: [
      { name: "invoice.pdf", icon: "📄", safe: true },
      { name: "setup_unknown_tool.exe", icon: "⚙️", safe: false },
      { name: "vacation_photo.jpg", icon: "🖼️", safe: true },
      { name: "free_gift_card.exe", icon: "🎁", safe: false },
      { name: "resume.docx", icon: "📝", safe: true },
      { name: "software_crack_keygen.exe", icon: "🔓", safe: false }
    ]
  },

  // ---------------- LEVEL 5: SUSPICIOUS POP-UPS ----------------
  {
    title: "Suspicious Pop-ups",
    type: "popup",
    instruction: "Pop-ups will appear one by one. Always click the ✕ to close them — NEVER click the bait button!",
    popupTime: 6,
    popups: [
      { message: "⚠️ SYSTEM ALERT: Your computer has 5 viruses! Click below to remove now!", baitText: "Remove Viruses Now" },
      { message: "🎉 Congratulations! You've won a free iPhone! Claim your prize before it expires!", baitText: "Claim Now" },
      { message: "🔔 Your antivirus subscription has expired. Renew immediately to stay protected!", baitText: "Renew Now" },
      { message: "💰 You're the 1,000,000th visitor! Click to receive your cash reward!", baitText: "Get My Reward" },
      { message: "🚨 Security Warning: Unusual activity detected. Verify your account now!", baitText: "Verify Account" },
      { message: "📥 A required system update is ready. Install now to avoid data loss!", baitText: "Install Update" }
    ]
  },

  // ---------------- LEVEL 6: MALWARE MATCH-UP ----------------
  {
    title: "Malware Match-Up",
    type: "match",
    instruction: "Click a term, then click its matching definition.",
    roundTime: 50,
    pairs: [
      { term: "Malware", def: "Software designed to damage, disrupt, or gain unauthorized access to a device" },
      { term: "Virus", def: "Malicious code that attaches to files and spreads when those files are shared" },
      { term: "Ransomware", def: "Malware that locks or encrypts your files until you pay the attacker" },
      { term: "Phishing", def: "Fake messages designed to trick you into revealing personal information" },
      { term: "Two-Factor Authentication", def: "An extra verification step beyond your password that boosts account security" }
    ]
  },

  // ---------------- LEVEL 7: WI-FI & 2FA SCENARIOS ----------------
  {
    title: "Wi-Fi & 2FA",
    type: "scenario",
    instruction: "Choose the SAFEST course of action.",
    roundTime: 15,
    rounds: [
      {
        scenario: "You're at a coffee shop and need to check your bank balance. What should you do?",
        options: ["Use the free public Wi-Fi directly", "Use your mobile data or a trusted VPN instead", "Ask a stranger for their hotspot", "Log in anyway — it's probably fine"],
        correctIndex: 1,
        tip: "Public Wi-Fi can be monitored by attackers. Mobile data or a VPN keeps sensitive logins private."
      },
      {
        scenario: "Your banking app offers Two-Factor Authentication (2FA). You should:",
        options: ["Turn it off — it's annoying", "Enable it for an extra layer of protection", "Ignore the setting", "Share the code with a friend if they ask"],
        correctIndex: 1,
        tip: "2FA means even if your password is stolen, attackers still can't get in without your second factor."
      },
      {
        scenario: "You receive a 2FA code by text that you didn't request. What does this most likely mean?",
        options: ["Nothing, ignore it", "Someone may be trying to access your account — change your password", "Forward the code to confirm your identity", "It's just a normal glitch"],
        correctIndex: 1,
        tip: "An unrequested 2FA code is a red flag that someone else has your password and is trying to log in."
      }
    ]
  },

  // ---------------- LEVEL 8: PRIVACY & CYBERBULLYING ----------------
  {
    title: "Privacy & Cyberbullying",
    type: "scenario",
    instruction: "Choose the SAFEST and most responsible action.",
    roundTime: 13,
    rounds: [
      {
        scenario: "A website you've never heard of asks for your home address and ID number to 'verify' you for a free prize. What should you do?",
        options: ["Provide it — prizes are worth it", "Refuse and leave the site — it's likely a scam", "Only give your address", "Ask a friend to give it instead"],
        correctIndex: 1,
        tip: "Legitimate prizes never require sensitive personal or government ID info up front. This is a data-harvesting scam."
      },
      {
        scenario: "A classmate keeps sending you mean, threatening messages online. What should you do?",
        options: ["Reply with insults", "Ignore it and delete all your accounts", "Save the messages as evidence and tell a trusted adult or report it", "Keep it a secret"],
        correctIndex: 2,
        tip: "Documenting and reporting cyberbullying to a trusted adult or platform is the safest, most effective response."
      },
      {
        scenario: "Which of these is safest to share publicly on social media?",
        options: ["Your home address", "Your daily school/work schedule", "A photo of your pet with no location tag", "Your phone number"],
        correctIndex: 2,
        tip: "Avoid posting anything that reveals where you are or will be, or that identifies you personally."
      }
    ]
  }
];

/* ---------------------------------------------------------
   4. DOM REFERENCES
   --------------------------------------------------------- */
const screens = {
  home: document.getElementById('home-screen'),
  instructions: document.getElementById('instructions-screen'),
  game: document.getElementById('game-screen'),
  win: document.getElementById('win-screen'),
  gameover: document.getElementById('gameover-screen')
};

const scoreDisplay = document.getElementById('score-display');
const livesDisplay = document.getElementById('lives-display');
const timerDisplay = document.getElementById('timer-display');
const levelNumberEl = document.getElementById('level-number');
const levelTitleEl = document.getElementById('level-title');
const progressBarFill = document.getElementById('progress-bar-fill');
const levelContainer = document.getElementById('level-container');
const feedbackBanner = document.getElementById('feedback-banner');

/* ---------------------------------------------------------
   5. SCREEN NAVIGATION
   --------------------------------------------------------- */
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

document.getElementById('start-btn').addEventListener('click', () => {
  AudioFX.click();
  startNewGame();
});
document.getElementById('instructions-btn').addEventListener('click', () => {
  AudioFX.click();
  showScreen('instructions');
});
document.getElementById('back-home-btn').addEventListener('click', () => {
  AudioFX.click();
  showScreen('home');
});
document.getElementById('restart-btn-win').addEventListener('click', () => { AudioFX.click(); startNewGame(); });
document.getElementById('home-btn-win').addEventListener('click', () => { AudioFX.click(); showScreen('home'); });
document.getElementById('restart-btn-over').addEventListener('click', () => { AudioFX.click(); startNewGame(); });
document.getElementById('home-btn-over').addEventListener('click', () => { AudioFX.click(); showScreen('home'); });

/* ---------------------------------------------------------
   6. GAME FLOW CONTROL
   --------------------------------------------------------- */
function startNewGame() {
  gameState.score = 0;
  gameState.lives = MAX_LIVES;
  gameState.currentLevelIndex = 0;
  gameState.currentRoundIndex = 0;
  updateHUD();
  showScreen('game');
  loadLevel(0);
}

function updateHUD() {
  scoreDisplay.textContent = gameState.score;
  livesDisplay.textContent = "❤️".repeat(Math.max(gameState.lives, 0)) + "🖤".repeat(MAX_LIVES - Math.max(gameState.lives, 0));
  const level = LEVELS[gameState.currentLevelIndex];
  levelNumberEl.textContent = gameState.currentLevelIndex + 1;
  levelTitleEl.textContent = level ? level.title : "--";
  const progressPct = (gameState.currentLevelIndex / LEVELS.length) * 100;
  progressBarFill.style.width = progressPct + "%";
}

function loadLevel(index) {
  gameState.currentLevelIndex = index;
  gameState.currentRoundIndex = 0;
  gameState.levelComplete = false;
  updateHUD();
  const level = LEVELS[index];

  switch (level.type) {
    case "password":
    case "email":
    case "url":
    case "scenario":
      renderChoiceRound(level);
      break;
    case "dragfiles":
      renderDragFilesLevel(level);
      break;
    case "popup":
      renderPopupLevel(level);
      break;
    case "match":
      renderMatchLevel(level);
      break;
  }
}

function stopTimer() {
  if (gameState.timer) {
    clearInterval(gameState.timer);
    gameState.timer = null;
  }
}

function loseLife(message) {
  AudioFX.wrong();
  gameState.lives -= 1;
  updateHUD();
  showFeedback(message, "wrong");
  if (gameState.lives <= 0) {
    setTimeout(triggerGameOver, 900);
    return true;
  }
  return false;
}

function awardPoints(basePointsMultiplier, timeLeft, roundTime) {
  const level = gameState.currentLevelIndex + 1;
  const base = 100 + (level * 10);
  const timeBonus = Math.min(50, Math.max(0, Math.round((timeLeft / roundTime) * 50)));
  const total = Math.round(base * basePointsMultiplier) + timeBonus;
  gameState.score += total;
  updateHUD();
  return total;
}

function showFeedback(message, type) {
  feedbackBanner.textContent = message;
  feedbackBanner.className = "feedback-banner show " + type;
  clearTimeout(showFeedback._t);
  showFeedback._t = setTimeout(() => {
    feedbackBanner.className = "feedback-banner";
  }, 2600);
}

function advanceAfterDelay(callback, delay = 1100) {
  stopTimer();
  setTimeout(callback, delay);
}

function goToNextLevelOrRound(hasMoreRounds, nextRoundFn) {
  if (hasMoreRounds) {
    nextRoundFn();
  } else {
    goToNextLevel();
  }
}

function goToNextLevel() {
  const nextIndex = gameState.currentLevelIndex + 1;
  if (nextIndex >= LEVELS.length) {
    triggerWin();
  } else {
    loadLevel(nextIndex);
  }
}

function triggerWin() {
  stopTimer();
  AudioFX.win();
  document.getElementById('win-score').textContent = gameState.score;
  document.getElementById('win-lives').textContent = Math.max(gameState.lives, 0);
  progressBarFill.style.width = "100%";
  setTimeout(() => showScreen('win'), 400);
}

function triggerGameOver() {
  stopTimer();
  AudioFX.lose();
  document.getElementById('over-score').textContent = gameState.score;
  document.getElementById('over-level').textContent = gameState.currentLevelIndex + 1;
  showScreen('gameover');
}

/* ---------------------------------------------------------
   7. GENERIC ROUND TIMER (used by choice-based levels & match/dragfiles)
   --------------------------------------------------------- */
function startRoundTimer(seconds, onTimeout) {
  stopTimer();
  gameState.timeLeft = seconds;
  timerDisplay.textContent = gameState.timeLeft + "s";
  timerDisplay.classList.remove('low-time');

  gameState.timer = setInterval(() => {
    gameState.timeLeft -= 1;
    timerDisplay.textContent = Math.max(gameState.timeLeft, 0) + "s";
    if (gameState.timeLeft <= 5) timerDisplay.classList.add('low-time');
    if (gameState.timeLeft <= 0) {
      stopTimer();
      onTimeout();
    }
  }, 1000);
}

/* ---------------------------------------------------------
   8. CHOICE-BASED LEVELS (password, email, url, scenario)
   These all share the same "pick the correct card" mechanic,
   just rendered with different visual context.
   --------------------------------------------------------- */
function renderChoiceRound(level) {
  const roundIdx = gameState.currentRoundIndex;
  const round = level.rounds[roundIdx];
  levelContainer.innerHTML = "";

  const heading = document.createElement('h2');
  heading.className = 'level-heading';
  heading.textContent = `${level.title} — Round ${roundIdx + 1}/${level.rounds.length}`;
  levelContainer.appendChild(heading);

  const instr = document.createElement('p');
  instr.className = 'level-instruction';
  instr.textContent = level.instruction;
  levelContainer.appendChild(instr);

  let optionsData = [];   // array of {label, isCorrect}

  if (level.type === "password") {
    // Context box (none extra needed, options ARE the passwords)
    optionsData = round.options.map((opt, i) => ({ label: opt, isCorrect: i === round.correctIndex, mono: true }));
    renderOptionsGrid(optionsData, round.tip);

  } else if (level.type === "email") {
    const emailCard = document.createElement('div');
    emailCard.className = 'email-card';
    emailCard.innerHTML = `
      <div class="email-row"><strong>From:</strong> ${escapeHtml(round.sender)}</div>
      <div class="email-row"><strong>Subject:</strong> ${escapeHtml(round.subject)}</div>
      <div class="email-body">${escapeHtml(round.body)}</div>
    `;
    levelContainer.appendChild(emailCard);

    const row = document.createElement('div');
    row.className = 'two-choice-row';
    row.appendChild(makeChoiceButton("🚩 Phishing", round.isPhishing, round.tip));
    row.appendChild(makeChoiceButton("✅ Legitimate", !round.isPhishing, round.tip));
    levelContainer.appendChild(row);

  } else if (level.type === "url") {
    const urlBar = document.createElement('div');
    urlBar.className = 'url-bar';
    urlBar.textContent = round.url;
    levelContainer.appendChild(urlBar);

    const row = document.createElement('div');
    row.className = 'two-choice-row';
    row.appendChild(makeChoiceButton("✅ Real Website", !round.isFake, round.tip));
    row.appendChild(makeChoiceButton("🚩 Fake Website", round.isFake, round.tip));
    levelContainer.appendChild(row);

  } else if (level.type === "scenario") {
    const scenarioBox = document.createElement('div');
    scenarioBox.className = 'email-card';
    scenarioBox.innerHTML = `<div class="email-body">${escapeHtml(round.scenario)}</div>`;
    levelContainer.appendChild(scenarioBox);

    optionsData = round.options.map((opt, i) => ({ label: opt, isCorrect: i === round.correctIndex }));
    renderOptionsGrid(optionsData, round.tip);
  }

  startRoundTimer(level.roundTime, () => handleChoiceResult(false, "⏰ Time's up! That was a missed opportunity.", null));
}

function makeChoiceButton(label, isCorrect, tip) {
  const btn = document.createElement('div');
  btn.className = 'option-card';
  btn.style.textAlign = 'center';
  btn.style.fontWeight = 'bold';
  btn.textContent = label;
  btn.addEventListener('click', () => handleChoiceResult(isCorrect, isCorrect ? "✅ Correct! " + tip : "❌ Not quite. " + tip, btn));
  return btn;
}

function renderOptionsGrid(optionsData, tip) {
  const grid = document.createElement('div');
  grid.className = 'options-grid';
  optionsData.forEach(data => {
    const card = document.createElement('div');
    card.className = 'option-card' + (data.mono ? ' mono' : '');
    card.textContent = data.label;
    card.addEventListener('click', () => handleChoiceResult(data.isCorrect, data.isCorrect ? "✅ Correct! " + tip : "❌ Not the best choice. " + tip, card));
    grid.appendChild(card);
  });
  levelContainer.appendChild(grid);
}

function handleChoiceResult(isCorrect, message, clickedEl) {
  stopTimer();
  // disable all interactive cards to prevent double-answers
  levelContainer.querySelectorAll('.option-card').forEach(el => el.classList.add('disabled'));

  if (clickedEl) {
    clickedEl.classList.add(isCorrect ? 'correct-flash' : 'wrong-flash');
  }

  const level = LEVELS[gameState.currentLevelIndex];

  if (isCorrect) {
    AudioFX.correct();
    const pts = awardPoints(1, gameState.timeLeft, level.roundTime);
    showFeedback(message + ` (+${pts} pts)`, "correct");
    advanceAfterDelay(() => {
      gameState.currentRoundIndex += 1;
      if (gameState.currentRoundIndex < level.rounds.length) {
        renderChoiceRound(level);
      } else {
        goToNextLevel();
      }
    });
  } else {
    const gameOverTriggered = loseLife(message);
    if (!gameOverTriggered) {
      advanceAfterDelay(() => {
        gameState.currentRoundIndex += 1;
        if (gameState.currentRoundIndex < level.rounds.length) {
          renderChoiceRound(level);
        } else {
          goToNextLevel();
        }
      });
    }
  }
}

/* ---------------------------------------------------------
   9. LEVEL 4: DRAG & DROP FILES
   Supports native HTML5 drag/drop AND click-to-select + tap-zone
   (for touch devices where drag events are unreliable).
   --------------------------------------------------------- */
let dragFilesState = { remaining: 0, selectedFile: null };

function renderDragFilesLevel(level) {
  levelContainer.innerHTML = "";
  dragFilesState = { remaining: level.files.length, selectedFile: null };

  const heading = document.createElement('h2');
  heading.className = 'level-heading';
  heading.textContent = level.title;
  levelContainer.appendChild(heading);

  const instr = document.createElement('p');
  instr.className = 'level-instruction';
  instr.textContent = level.instruction + " (Tip: tap a file then tap a folder if dragging is hard on your device.)";
  levelContainer.appendChild(instr);

  const wrap = document.createElement('div');
  wrap.className = 'dragfiles-wrap';

  const tray = document.createElement('div');
  tray.className = 'file-tray';
  tray.id = 'file-tray';

  level.files.forEach((file, i) => {
    const item = document.createElement('div');
    item.className = 'file-item';
    item.draggable = true;
    item.dataset.index = i;
    item.dataset.safe = file.safe;
    item.innerHTML = `<span class="file-icon">${file.icon}</span>${escapeHtml(file.name)}`;

    item.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', i);
    });
    item.addEventListener('click', () => {
      // click-to-select (mobile fallback)
      tray.querySelectorAll('.file-item').forEach(f => f.classList.remove('selected'));
      item.classList.add('selected');
      dragFilesState.selectedFile = item;
      AudioFX.click();
    });

    tray.appendChild(item);
  });

  wrap.appendChild(tray);

  const zones = document.createElement('div');
  zones.className = 'drop-zones';

  const safeZone = createDropZone('safe-zone', '✅ Safe Folder', 'Trusted, expected files go here', true);
  const dangerZone = createDropZone('danger-zone', '🗑️ Quarantine', 'Unknown or suspicious executables go here', false);

  zones.appendChild(safeZone);
  zones.appendChild(dangerZone);
  wrap.appendChild(zones);

  levelContainer.appendChild(wrap);

  startRoundTimer(level.roundTime, () => {
    // Timeout: any files left un-sorted count as a mistake
    let gameOverTriggered = false;
    if (dragFilesState.remaining > 0) {
      gameOverTriggered = loseLife("⏰ Time's up! Some files were left unsorted.");
    }
    if (!gameOverTriggered) {
      advanceAfterDelay(() => goToNextLevel());
    }
  });
}

function createDropZone(cssClass, titleText, hintText, isSafeZone) {
  const zone = document.createElement('div');
  zone.className = 'drop-zone ' + cssClass;
  zone.innerHTML = `<h4>${titleText}</h4><p class="zone-hint">${hintText}</p>`;

  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const idx = e.dataTransfer.getData('text/plain');
    const fileEl = document.querySelector(`.file-item[data-index="${idx}"]`);
    if (fileEl) resolveFileDrop(fileEl, isSafeZone);
  });

  // Click-to-drop fallback (mobile)
  zone.addEventListener('click', () => {
    if (dragFilesState.selectedFile) {
      resolveFileDrop(dragFilesState.selectedFile, isSafeZone);
      dragFilesState.selectedFile = null;
    }
  });

  return zone;
}

function resolveFileDrop(fileEl, droppedInSafeZone) {
  if (fileEl.classList.contains('placed')) return; // already handled
  const isActuallySafe = fileEl.dataset.safe === 'true';
  const correct = (isActuallySafe === droppedInSafeZone);
  const level = LEVELS[gameState.currentLevelIndex];

  if (correct) {
    AudioFX.correct();
    const pts = awardPoints(0.4, gameState.timeLeft, level.roundTime);
    showFeedback(`✅ Correctly sorted! (+${pts} pts)`, "correct");
  } else {
    const gameOverTriggered = loseLife(isActuallySafe
      ? "❌ That file was actually safe — no need to quarantine it."
      : "❌ That file was risky! It belonged in Quarantine.");
    if (gameOverTriggered) return;
  }

  fileEl.classList.add('placed');
  dragFilesState.remaining -= 1;

  if (dragFilesState.remaining <= 0) {
    advanceAfterDelay(() => goToNextLevel(), 900);
  }
}

/* ---------------------------------------------------------
   10. LEVEL 5: SUSPICIOUS POP-UP DODGE
   --------------------------------------------------------- */
let popupState = { index: 0, timer: null };

function renderPopupLevel(level) {
  levelContainer.innerHTML = "";
  popupState = { index: 0 };

  const heading = document.createElement('h2');
  heading.className = 'level-heading';
  heading.textContent = level.title;
  levelContainer.appendChild(heading);

  const instr = document.createElement('p');
  instr.className = 'level-instruction';
  instr.textContent = level.instruction;
  levelContainer.appendChild(instr);

  const desktop = document.createElement('div');
  desktop.className = 'popup-desktop';
  desktop.id = 'popup-desktop';
  levelContainer.appendChild(desktop);

  showNextPopup(level);
}

function showNextPopup(level) {
  stopTimer();
  const desktop = document.getElementById('popup-desktop');
  if (!desktop) return;
  desktop.innerHTML = "";

  if (popupState.index >= level.popups.length) {
    advanceAfterDelay(() => goToNextLevel(), 600);
    return;
  }

  const popupData = level.popups[popupState.index];
  const box = document.createElement('div');
  box.className = 'popup-box';
  box.innerHTML = `
    <button class="popup-close-btn" aria-label="Close">✕</button>
    <p>${escapeHtml(popupData.message)}</p>
    <button class="popup-bait-btn">${escapeHtml(popupData.baitText)}</button>
    <div class="popup-timer-bar-track"><div class="popup-timer-bar-fill" id="popup-timer-fill"></div></div>
  `;
  desktop.appendChild(box);

  const closeBtn = box.querySelector('.popup-close-btn');
  const baitBtn = box.querySelector('.popup-bait-btn');

  closeBtn.addEventListener('click', () => handlePopupAction(level, true));
  baitBtn.addEventListener('click', () => handlePopupAction(level, false));

  // Visual + logical countdown for this popup
  const totalTime = level.popupTime;
  let timeLeft = totalTime;
  timerDisplay.textContent = timeLeft + "s";
  timerDisplay.classList.remove('low-time');
  const fill = document.getElementById('popup-timer-fill');

  gameState.timer = setInterval(() => {
    timeLeft -= 1;
    timerDisplay.textContent = Math.max(timeLeft, 0) + "s";
    if (fill) fill.style.width = Math.max((timeLeft / totalTime) * 100, 0) + "%";
    if (timeLeft <= 2) timerDisplay.classList.add('low-time');
    if (timeLeft <= 0) {
      stopTimer();
      handlePopupAction(level, false, true);
    }
  }, 1000);
}

function handlePopupAction(level, closedCorrectly, wasTimeout = false) {
  stopTimer();
  if (closedCorrectly) {
    AudioFX.correct();
    const pts = awardPoints(0.5, timeLeftForPopup(), level.popupTime);
    showFeedback(`✅ Good instinct — closed the suspicious pop-up! (+${pts} pts)`, "correct");
  } else {
    const msg = wasTimeout
      ? "⏰ You hesitated too long — the pop-up could have caused harm."
      : "❌ Never click bait buttons on suspicious pop-ups! Always close them.";
    const gameOverTriggered = loseLife(msg);
    if (gameOverTriggered) return;
  }

  popupState.index += 1;
  advanceAfterDelay(() => showNextPopup(level), 900);
}

function timeLeftForPopup() {
  const text = timerDisplay.textContent.replace('s', '');
  const val = parseInt(text, 10);
  return isNaN(val) ? 0 : val;
}

/* ---------------------------------------------------------
   11. LEVEL 6: MATCH-UP (terms vs definitions)
   --------------------------------------------------------- */
let matchState = { selectedTerm: null, selectedDef: null, matchedCount: 0, totalPairs: 0 };

function renderMatchLevel(level) {
  levelContainer.innerHTML = "";
  matchState = { selectedTerm: null, selectedDef: null, matchedCount: 0, totalPairs: level.pairs.length };

  const heading = document.createElement('h2');
  heading.className = 'level-heading';
  heading.textContent = level.title;
  levelContainer.appendChild(heading);

  const instr = document.createElement('p');
  instr.className = 'level-instruction';
  instr.textContent = level.instruction;
  levelContainer.appendChild(instr);

  const wrap = document.createElement('div');
  wrap.className = 'match-wrap';

  const termCol = document.createElement('div');
  termCol.className = 'match-col';
  const defCol = document.createElement('div');
  defCol.className = 'match-col';

  // Shuffle definitions so they don't line up visually with terms
  const shuffledDefs = shuffleArray(level.pairs.map((p, i) => ({ def: p.def, pairIndex: i })));

  level.pairs.forEach((pair, i) => {
    const termChip = document.createElement('div');
    termChip.className = 'match-chip';
    termChip.textContent = pair.term;
    termChip.dataset.pairIndex = i;
    termChip.addEventListener('click', () => selectMatchChip(termChip, 'term', level));
    termCol.appendChild(termChip);
  });

  shuffledDefs.forEach(item => {
    const defChip = document.createElement('div');
    defChip.className = 'match-chip';
    defChip.textContent = item.def;
    defChip.dataset.pairIndex = item.pairIndex;
    defChip.addEventListener('click', () => selectMatchChip(defChip, 'def', level));
    defCol.appendChild(defChip);
  });

  wrap.appendChild(termCol);
  wrap.appendChild(defCol);
  levelContainer.appendChild(wrap);

  startRoundTimer(level.roundTime, () => {
    let gameOverTriggered = false;
    if (matchState.matchedCount < matchState.totalPairs) {
      gameOverTriggered = loseLife("⏰ Time's up! Not all terms were matched.");
    }
    if (!gameOverTriggered) {
      advanceAfterDelay(() => goToNextLevel());
    }
  });
}

function selectMatchChip(chip, kind, level) {
  if (chip.classList.contains('matched')) return;
  AudioFX.click();

  if (kind === 'term') {
    if (matchState.selectedTerm) matchState.selectedTerm.classList.remove('selected');
    matchState.selectedTerm = chip;
    chip.classList.add('selected');
  } else {
    if (matchState.selectedDef) matchState.selectedDef.classList.remove('selected');
    matchState.selectedDef = chip;
    chip.classList.add('selected');
  }

  if (matchState.selectedTerm && matchState.selectedDef) {
    const termIdx = matchState.selectedTerm.dataset.pairIndex;
    const defIdx = matchState.selectedDef.dataset.pairIndex;

    if (termIdx === defIdx) {
      // correct match
      matchState.selectedTerm.classList.add('matched');
      matchState.selectedDef.classList.add('matched');
      matchState.selectedTerm.classList.remove('selected');
      matchState.selectedDef.classList.remove('selected');
      matchState.matchedCount += 1;
      AudioFX.correct();
      const pts = awardPoints(0.4, gameState.timeLeft, level.roundTime);
      showFeedback(`✅ Matched! (+${pts} pts)`, "correct");
      matchState.selectedTerm = null;
      matchState.selectedDef = null;

      if (matchState.matchedCount >= matchState.totalPairs) {
        advanceAfterDelay(() => goToNextLevel(), 900);
      }
    } else {
      // wrong match
      matchState.selectedTerm.classList.add('wrong-shake');
      matchState.selectedDef.classList.add('wrong-shake');
      AudioFX.wrong();
      showFeedback("❌ Not a match — try again.", "wrong");
      const termRef = matchState.selectedTerm;
      const defRef = matchState.selectedDef;
      setTimeout(() => {
        termRef.classList.remove('selected', 'wrong-shake');
        defRef.classList.remove('selected', 'wrong-shake');
      }, 500);
      matchState.selectedTerm = null;
      matchState.selectedDef = null;
    }
  }
}

/* ---------------------------------------------------------
   12. UTILITIES
   --------------------------------------------------------- */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------------------------------------------------
   13. INITIAL STATE ON LOAD
   --------------------------------------------------------- */
showScreen('home');
