import { Composition } from "remotion";
import { iMessage, messages, FPS, MESSAGE_INTERVAL, TAIL_FRAMES } from "./iMessage";

export const Root: React.FC = () => {
  const lastMessageStart = (messages.length - 1) * MESSAGE_INTERVAL;
  const durationInFrames = lastMessageStart + TAIL_FRAMES;

  return (
    <>
      <Composition
        id="iMessage"
        component={iMessage}
        durationInFrames={durationInFrames}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
