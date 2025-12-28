const TIMER_MINUTES = 5;

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "focusTimer") {
    handleTimerComplete();
  }
});

async function handleTimerComplete() {
  // 1. Play Sound (Requires offscreen.html, see note below)
  try {
    await playSound(); 
  } catch (err) {
    console.log("Sound failed or offscreen file missing:", err);
  }

  // 2. Send Notification
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon48.png', // Ensure this file exists!
    title: 'Focus Complete!',
    message: '5 minutes are up. Starting next round!',
    priority: 2
  });

  // 3. Update Storage & RESTART LOOP
  chrome.storage.local.get(['sessionCount', 'history'], (result) => {
    let count = result.sessionCount || 0;
    let history = result.history || [];
    
    // Increment Count
    count++;

    // Update History
    const now = new Date();
    const dateString = now.toLocaleDateString(); 
    let todayEntry = history.find(h => h.date === dateString);
    if (todayEntry) {
      todayEntry.count++;
    } else {
      history.push({ date: dateString, count: 1 });
    }

    // --- CRITICAL LOOP LOGIC STARTS HERE ---
    
    // A. Calculate the NEW start time (Right Now)
    const newStartTime = Date.now();

    // B. Save with isRunning: TRUE
    chrome.storage.local.set({
      sessionCount: count,
      history: history,
      isRunning: true,         // Keep it running
      startTime: newStartTime  // Set the new time
    });

    // C. Schedule the NEXT Alarm
    chrome.alarms.create("focusTimer", { delayInMinutes: TIMER_MINUTES });
    
    // --- CRITICAL LOOP LOGIC ENDS HERE ---
  });
}

// --- Sound Logic (Offscreen API) ---
// Note: This requires offscreen.html and offscreen.js to exist in your folder.
async function playSound() {
  const existingContexts = await chrome.runtime.getContexts({});
  const offscreenDocument = existingContexts.find(
    (c) => c.contextType === 'OFFSCREEN_DOCUMENT'
  );

  if (!offscreenDocument) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play timer notification sound',
    });
  }

  chrome.runtime.sendMessage({ type: 'PLAY_SOUND', target: 'offscreen' });
}