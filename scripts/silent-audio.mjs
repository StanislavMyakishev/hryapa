// Headless Chromium mutes its output. WebKit on macOS can still play through
// the speakers. Keep the real audio clock, decoding and source lifecycle
// available to the tests, with a silent final gain in each test page.
export function silenceOutput() {
  const connect = AudioNode.prototype.connect;
  const outputs = new WeakMap();
  AudioNode.prototype.connect = function (target, ...ports) {
    if (
      !(target instanceof AudioDestinationNode) ||
      !(this.context instanceof AudioContext)
    )
      return connect.call(this, target, ...ports);
    let muted = outputs.get(target);
    if (!muted) {
      muted = this.context.createGain();
      muted.gain.value = 0;
      connect.call(muted, target);
      outputs.set(target, muted);
    }
    connect.call(this, muted, ...ports);
    return target;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.muted = true;
    return play.call(this);
  };
}
