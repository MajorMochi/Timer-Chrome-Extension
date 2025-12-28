chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'PLAY_SOUND' && msg.target === 'offscreen') {
      const audio = document.getElementById('audio');
      if (audio) {
        audio.play();
      }
    }
  });