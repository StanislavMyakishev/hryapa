import { chromium } from "playwright";

// Use the same headless shell everywhere. A local Mac can run WebGL on
// Metal. CI and software comparisons keep the original SwiftShader path.
export const metal =
  process.platform === "darwin" &&
  !process.env.CI &&
  process.env.HRYAPA_SOFTWARE !== "1";

export const launchOptions = {
  args: [
    // A muted hardware sink can freeze the Web Audio clock on a headless Mac.
    // Use Chromium's silent sink so playback and ended events still advance.
    "--disable-audio-output",
    "--mute-audio",
    ...(metal
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"]),
  ],
};

export function launchChromium() {
  return chromium.launch(launchOptions);
}
