const TIMER_DURATION_MS = 5 * 60 * 1000; 
const bellSound = new Audio('bell.mp3'); 

// --- UI Elements ---
const timeText = document.getElementById('time-text');
const startBtn = document.getElementById('start-btn');
const activeBtnGroup = document.getElementById('active-btn-group');
const stopBtn = document.getElementById('stop-btn');
const pauseBtn = document.getElementById('pause-btn');
const resumeBtn = document.getElementById('resume-btn');
const resetBtn = document.getElementById('reset-session-btn');
const sessionCountSpan = document.getElementById('session-count');

// --- +/- Button Elements ---
const minusBtn = document.getElementById('minus-btn');
const plusBtn = document.getElementById('plus-btn');

// --- History Elements ---
const toHistoryBtn = document.getElementById('to-history-btn');
const historyView = document.getElementById('history-view');
const timerView = document.getElementById('timer-view');
const backArrow = document.getElementById('back-arrow');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');

let timerInterval;

// 1. LISTEN FOR BACKGROUND CHANGES (Crucial for Loop)
chrome.storage.onChanged.addListener((changes) => {
  if (changes.startTime && changes.startTime.newValue) {
    startVisualTimer(changes.startTime.newValue);
    
    // Play sound if it was a loop
    const now = Date.now();
    if (Math.abs(now - changes.startTime.newValue) < 1000) {
       bellSound.play().catch(e => console.log("Sound blocked", e));
    }
  }
  
  if (changes.sessionCount) {
    updateSessionCount(changes.sessionCount.newValue);
  }
});

function init() {
  chrome.storage.local.get(['isRunning', 'isPaused', 'startTime', 'pausedTimeLeft', 'sessionCount'], (res) => {
    updateSessionCount(res.sessionCount || 0);
    
    if (res.isRunning && res.startTime) {
      startVisualTimer(res.startTime);
      showActiveButtons(false);
    } else if (res.isPaused) {
      renderTime(res.pausedTimeLeft);
      showActiveButtons(true);
    } else {
      showStartButton();
    }
  });
}

function updateSessionCount(count) {
  if (sessionCountSpan) {
    sessionCountSpan.textContent = count;
  }
}

// --- MAIN BUTTONS ---

startBtn.addEventListener('click', () => {
  const startTime = Date.now();
  chrome.storage.local.set({ isRunning: true, isPaused: false, startTime: startTime });
  chrome.alarms.create("focusTimer", { delayInMinutes: 5 });
  startVisualTimer(startTime);
  showActiveButtons(false);
});

stopBtn.addEventListener('click', () => {
  clearInterval(timerInterval);
  chrome.alarms.clear("focusTimer");
  chrome.storage.local.set({ isRunning: false, isPaused: false, startTime: null });
  timeText.textContent = "05:00";
  showStartButton();
});

pauseBtn.addEventListener('click', () => {
  chrome.storage.local.get(['startTime'], (res) => {
    if (res.startTime) {
      const now = Date.now();
      const targetTime = res.startTime + TIMER_DURATION_MS;
      const timeLeft = targetTime - now;

      clearInterval(timerInterval);
      chrome.alarms.clear("focusTimer");
      
      chrome.storage.local.set({ isRunning: false, isPaused: true, pausedTimeLeft: timeLeft });
      renderTime(timeLeft);
      showActiveButtons(true);
    }
  });
});

resumeBtn.addEventListener('click', () => {
  chrome.storage.local.get(['pausedTimeLeft'], (res) => {
    const timeLeft = res.pausedTimeLeft || TIMER_DURATION_MS;
    const newStartTime = Date.now() - (TIMER_DURATION_MS - timeLeft);
    const minutesLeft = timeLeft / 1000 / 60;
    
    chrome.alarms.create("focusTimer", { delayInMinutes: minutesLeft });
    chrome.storage.local.set({ isRunning: true, isPaused: false, startTime: newStartTime });
    
    startVisualTimer(newStartTime);
    showActiveButtons(false);
  });
});

// --- +/- 10 SECONDS LOGIC ---

minusBtn.addEventListener('click', () => adjustTime(-10000));
plusBtn.addEventListener('click', () => adjustTime(10000));

function adjustTime(amountMS) {
  chrome.storage.local.get(['isRunning', 'isPaused', 'startTime', 'pausedTimeLeft'], (res) => {
    if (res.isRunning && res.startTime) {
      const newStartTime = res.startTime + amountMS;
      const now = Date.now();
      const newTargetTime = newStartTime + TIMER_DURATION_MS;
      
      if (newTargetTime <= now) return; 

      const newMinutesLeft = (newTargetTime - now) / 1000 / 60;
      chrome.alarms.create("focusTimer", { delayInMinutes: newMinutesLeft });
      chrome.storage.local.set({ startTime: newStartTime });
    } 
    else if (res.isPaused && res.pausedTimeLeft) {
      let newTimeLeft = res.pausedTimeLeft + amountMS;
      if (newTimeLeft <= 0) newTimeLeft = 0;
      chrome.storage.local.set({ pausedTimeLeft: newTimeLeft });
      renderTime(newTimeLeft);
    }
  });
}

function startVisualTimer(startTime) {
  clearInterval(timerInterval);
  updateDisplay(startTime);
  timerInterval = setInterval(() => {
    updateDisplay(startTime);
  }, 1000);
}

function updateDisplay(startTime) {
  const now = Date.now();
  const targetTime = startTime + TIMER_DURATION_MS;
  const diff = targetTime - now;

  if (diff <= 0) {
    timeText.textContent = "00:00";
    return true; 
  }
  renderTime(diff);
  return false;
}

function renderTime(ms) {
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);
  timeText.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function showActiveButtons(isPaused) {
  startBtn.classList.add('hidden');
  activeBtnGroup.classList.remove('hidden');
  if (isPaused) {
    pauseBtn.classList.add('hidden');
    resumeBtn.classList.remove('hidden');
  } else {
    pauseBtn.classList.remove('hidden');
    resumeBtn.classList.add('hidden');
  }
}

function showStartButton() {
  startBtn.classList.remove('hidden');
  activeBtnGroup.classList.add('hidden');
}

// --- HISTORY LOGIC ---

resetBtn.addEventListener('click', () => {
  if(confirm("Reset counter?")) {
    chrome.storage.local.set({ sessionCount: 0 }); 
    updateSessionCount(0);
  }
});

toHistoryBtn.addEventListener('click', () => {
  chrome.storage.local.get(['history'], (res) => {
    renderHistory(res.history || []);
    timerView.classList.add('hidden');
    historyView.classList.remove('hidden');
  });
});

backArrow.addEventListener('click', () => {
  historyView.classList.add('hidden');
  timerView.classList.remove('hidden');
});

function renderHistory(historyArray) {
  historyList.innerHTML = '';
  if (!historyArray || historyArray.length === 0) {
    historyList.innerHTML = '<li style="justify-content:center; opacity:0.5;">No history yet.</li>';
    return;
  }
  historyArray.slice().reverse().forEach(item => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${item.date}</span> <span>${item.count} x 5m</span>`;
    historyList.appendChild(li);
  });
}

clearHistoryBtn.addEventListener('click', () => {
  if(confirm("Clear history?")) {
    chrome.storage.local.set({ history: [] }, () => renderHistory([]));
  }
});

init();