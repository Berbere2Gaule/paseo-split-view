// Renders the store demo in English and French, then a lighter GIF for the README.
// Uses the installed Chrome when REMOTION_BROWSER is not set (Remotion's own download is optional).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const browser =
  process.env.REMOTION_BROWSER ??
  (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
const browserArgs = browser && existsSync(browser) ? [`--browser-executable=${browser}`] : [];
// No shell: arguments (like a Chrome path with spaces) reach the programs unchanged.
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
const remotion = (args) => run(process.execPath, ["node_modules/@remotion/cli/remotion-cli.js", ...args]);

mkdirSync("out", { recursive: true });
mkdirSync("../docs", { recursive: true });
for (const lang of ["en", "fr"]) {
  const out = `out/demo-${lang}.mp4`;
  remotion(["render", "src/index.ts", `SplitView-${lang}`, out, "--codec=h264", "--crf=20", "--log=error", ...browserArgs]);
  copyFileSync(out, `../assets/demo-${lang}.mp4`);
}

// README GIF (kept out of the npm package): 10 fps, 880 px wide, one palette for the whole clip.
run("ffmpeg", [
  "-y", "-v", "error", "-i", "out/demo-en.mp4",
  "-vf", "fps=10,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
  "../docs/demo.gif",
]);
console.log("Done: assets/demo-en.mp4, assets/demo-fr.mp4, docs/demo.gif");
