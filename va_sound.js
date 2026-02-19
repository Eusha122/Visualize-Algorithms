(() => {
  // Shared sound loop for all visualizations (browser gesture required to start).
  const audio = new Audio("./freesound_community-sortdemo_qb45_shell-86539.mp3");
  audio.loop = true;
  audio.volume = 0.35;

  const VA_Sound = (window.VA_Sound = window.VA_Sound || {});
  VA_Sound.enabled = true;

  VA_Sound.play = async function play() {
    if (!VA_Sound.enabled) return;
    try {
      audio.currentTime = 0;
      await audio.play();
    } catch {}
  };

  VA_Sound.pause = function pause() {
    try {
      audio.pause();
    } catch {}
  };

  VA_Sound.stop = function stop() {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {}
  };
})();

