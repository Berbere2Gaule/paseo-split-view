import { Composition } from "remotion";
import { Demo, DURATION, FPS, HEIGHT } from "./Demo";
import { H, W } from "./ui";

export function RemotionRoot() {
  return (
    <>
      <Composition id="SplitView-en" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={HEIGHT} defaultProps={{ lang: "en" as const }} />
      <Composition id="SplitView-fr" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={HEIGHT} defaultProps={{ lang: "fr" as const }} />
      {/* Store screenshots: the app alone, no cursor or captions. */}
      <Composition id="Still-en" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ lang: "en" as const, still: true }} />
      <Composition id="Still-fr" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ lang: "fr" as const, still: true }} />
    </>
  );
}
