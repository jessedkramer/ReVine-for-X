// Runs in the page itself (world: MAIN), because only there can we stop X's own
// writes to the caption cues. X keeps resetting the cue position (often to the
// top); inside ReVine we ignore that and put the caption on the bottom line of
// the actual picture.
(() => {
  if (typeof VTTCue === 'undefined') return;
  const on = () => document.documentElement.classList.contains('xloops-on');
  const orig = {};
  for (const key of ['line', 'snapToLines', 'position', 'align', 'size']) {
    const d = Object.getOwnPropertyDescriptor(VTTCue.prototype, key);
    if (!d || !d.set) continue;
    orig[key] = d;
    Object.defineProperty(VTTCue.prototype, key, {
      configurable: true,
      enumerable: d.enumerable,
      get: d.get,
      set(value) {
        if (!on()) d.set.call(this, value);
      },
    });
  }
  const set = (cue, key, value) => {
    const d = orig[key];
    if (d && d.get.call(cue) !== value) d.set.call(cue, value);
  };

  // Count lines from the bottom; for a landscape video with black bars, a few lines
  // higher, so the text sits in the picture and not in the bar.
  function place(video) {
    const w = video.clientWidth, h = video.clientHeight;
    if (!w || !h || !video.videoWidth) return;
    const contentH = Math.min(h, (w * video.videoHeight) / video.videoWidth);
    const bars = (h - contentH) / 2;
    const line = -(1 + Math.ceil(bars / 30));
    for (const track of video.textTracks) {
      for (const cue of track.cues || []) {
        set(cue, 'snapToLines', true);
        set(cue, 'line', line);
        set(cue, 'position', 'auto');
        set(cue, 'align', 'center');
        set(cue, 'size', 90);
      }
    }
  }

  setInterval(() => {
    if (on()) document.querySelectorAll('main video').forEach(place);
  }, 300);
})();
