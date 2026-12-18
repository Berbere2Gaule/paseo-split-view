import { Composition } from "remotion";
import { Demo, DURATION, FPS, HEIGHT } from "./Demo";
import { W } from "./ui";

export function RemotionRoot() {
  return (
    <>
      <Composition id="SplitView-en" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={HEIGHT} defaultProps={{ lang: "en" as const }} />
      <Composition id="SplitView-fr" component={Demo} durationInFrames={DURATION} fps={FPS} width={W} height={HEIGHT} defaultProps={{ lang: "fr" as const }} />
    </>
  );
}
