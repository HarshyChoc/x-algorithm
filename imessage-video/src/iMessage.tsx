import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const FPS = 30;
export const MESSAGE_INTERVAL = 45; // frames between messages
export const TYPING_DURATION = 22; // how long typing dots show before message
export const TAIL_FRAMES = 90; // pause at end

type Sender = "bf" | "her";

type Msg = {
  sender: Sender;
  text: string;
};

export const messages: Msg[] = [
  { sender: "bf", text: "where are you" },
  { sender: "bf", text: "hello??" },
  { sender: "bf", text: "i can literally see you typing" },
  { sender: "her", text: "im at sarahs chill" },
  { sender: "bf", text: "oh NOW you respond" },
  { sender: "bf", text: "ive been calling for an hour" },
  { sender: "her", text: "i was driving????" },
  { sender: "bf", text: "you always have an excuse" },
  { sender: "her", text: "what do you want me to say" },
  { sender: "bf", text: "the truth would be nice for once" },
  { sender: "her", text: "the truth about WHAT" },
  { sender: "bf", text: "you know what" },
  { sender: "her", text: "no i actually dont" },
  { sender: "bf", text: "forget it" },
  { sender: "her", text: "no tell me" },
  { sender: "bf", text: "im done" },
  { sender: "her", text: "youre being so dramatic rn" },
  { sender: "bf", text: "wow ok 👍" },
  { sender: "her", text: "..." },
  { sender: "bf", text: "have fun at sarahs" },
];

const COLORS = {
  bg: "#000000",
  headerBg: "#1c1c1e",
  headerBorder: "#2c2c2e",
  bubbleBf: "#26252a",
  bubbleHer: "#0a84ff",
  textBf: "#ffffff",
  textHer: "#ffffff",
  metaText: "#8e8e93",
  inputBg: "#1c1c1e",
};

const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';

export const iMessage: React.FC = () => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();

  // Determine which messages are visible and how
  const visibleMessages = messages
    .map((m, i) => {
      const messageStart = i * MESSAGE_INTERVAL;
      const typingStart = messageStart - TYPING_DURATION;
      const showMessage = frame >= messageStart;
      const showTyping = frame >= typingStart && frame < messageStart;
      return { ...m, index: i, messageStart, showMessage, showTyping };
    })
    .filter((m) => m.showMessage || m.showTyping);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, fontFamily: FONT_FAMILY }}>
      <Header />
      <ChatArea visibleMessages={visibleMessages} frame={frame} height={height} />
      <InputBar />
    </AbsoluteFill>
  );
};

const Header: React.FC = () => {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 220,
        backgroundColor: COLORS.headerBg,
        borderBottom: `2px solid ${COLORS.headerBorder}`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: 24,
        zIndex: 10,
      }}
    >
      {/* status bar fake */}
      <div
        style={{
          position: "absolute",
          top: 24,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "space-between",
          padding: "0 48px",
          color: "white",
          fontSize: 32,
          fontWeight: 600,
        }}
      >
        <span>9:41</span>
        <span style={{ fontSize: 28 }}>● ● ● ●  ▮▮</span>
      </div>

      {/* avatar */}
      <div
        style={{
          width: 110,
          height: 110,
          borderRadius: 55,
          background: "linear-gradient(135deg, #3a3a3c 0%, #1c1c1e 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "white",
          fontSize: 46,
          fontWeight: 500,
          marginBottom: 10,
        }}
      >
        J
      </div>
      <div style={{ color: "white", fontSize: 28, fontWeight: 500, display: "flex", alignItems: "center", gap: 10 }}>
        Jake <span style={{ color: COLORS.metaText, fontSize: 24 }}>›</span>
      </div>
    </div>
  );
};

type VisibleMsg = ReturnType<typeof getVisibleType>;
const getVisibleType = () => ({} as { sender: Sender; text: string; index: number; messageStart: number; showMessage: boolean; showTyping: boolean });

const ChatArea: React.FC<{
  visibleMessages: VisibleMsg[];
  frame: number;
  height: number;
}> = ({ visibleMessages, frame }) => {
  // Build a list of rendered items (typing indicator + bubbles)
  // Layout from bottom up via flex
  return (
    <div
      style={{
        position: "absolute",
        top: 220,
        bottom: 180,
        left: 0,
        right: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        padding: "30px 40px 20px 40px",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {visibleMessages.map((m) => {
          if (m.showTyping) {
            return <TypingIndicator key={`t-${m.index}`} sender={m.sender} frame={frame} />;
          }
          const isFirstOfRun =
            m.index === 0 || messages[m.index - 1].sender !== m.sender;
          const isLastOfRun =
            m.index === messages.length - 1 ||
            messages[m.index + 1].sender !== m.sender;
          return (
            <Bubble
              key={m.index}
              sender={m.sender}
              text={m.text}
              appearFrame={m.messageStart}
              currentFrame={frame}
              showTail={isLastOfRun}
              tightTop={!isFirstOfRun}
            />
          );
        })}
      </div>
    </div>
  );
};

const Bubble: React.FC<{
  sender: Sender;
  text: string;
  appearFrame: number;
  currentFrame: number;
  showTail: boolean;
  tightTop: boolean;
}> = ({ sender, text, appearFrame, currentFrame, showTail, tightTop }) => {
  const isHer = sender === "her";
  const localFrame = currentFrame - appearFrame;

  const scale = spring({
    frame: localFrame,
    fps: FPS,
    config: { damping: 14, stiffness: 200, mass: 0.6 },
    durationInFrames: 15,
  });
  const opacity = interpolate(localFrame, [0, 6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bg = isHer ? COLORS.bubbleHer : COLORS.bubbleBf;
  const color = isHer ? COLORS.textHer : COLORS.textBf;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: isHer ? "flex-end" : "flex-start",
        transformOrigin: isHer ? "bottom right" : "bottom left",
        transform: `scale(${scale})`,
        opacity,
        marginTop: tightTop ? -8 : 0,
      }}
    >
      <div
        style={{
          maxWidth: "72%",
          backgroundColor: bg,
          color,
          padding: "18px 26px",
          borderRadius: 32,
          fontSize: 38,
          lineHeight: 1.25,
          fontWeight: 400,
          borderBottomRightRadius: isHer && showTail ? 8 : 32,
          borderBottomLeftRadius: !isHer && showTail ? 8 : 32,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {text}
      </div>
    </div>
  );
};

const TypingIndicator: React.FC<{ sender: Sender; frame: number }> = ({
  sender,
  frame,
}) => {
  const isHer = sender === "her";
  return (
    <div
      style={{
        display: "flex",
        justifyContent: isHer ? "flex-end" : "flex-start",
      }}
    >
      <div
        style={{
          backgroundColor: COLORS.bubbleBf,
          padding: "22px 28px",
          borderRadius: 32,
          borderBottomLeftRadius: !isHer ? 8 : 32,
          borderBottomRightRadius: isHer ? 8 : 32,
          display: "flex",
          gap: 10,
          alignItems: "center",
        }}
      >
        {[0, 1, 2].map((i) => {
          const phase = (frame + i * 6) % 30;
          const dotOpacity = interpolate(phase, [0, 10, 20, 30], [0.3, 1, 0.3, 0.3], {
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={i}
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: "#8e8e93",
                opacity: dotOpacity,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const InputBar: React.FC = () => {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 180,
        backgroundColor: COLORS.headerBg,
        borderTop: `2px solid ${COLORS.headerBorder}`,
        display: "flex",
        alignItems: "center",
        padding: "0 30px",
        gap: 18,
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: "#2c2c2e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: COLORS.metaText,
          fontSize: 36,
          fontWeight: 300,
        }}
      >
        +
      </div>
      <div
        style={{
          flex: 1,
          height: 70,
          borderRadius: 35,
          backgroundColor: "#1c1c1e",
          border: `2px solid #2c2c2e`,
          display: "flex",
          alignItems: "center",
          padding: "0 26px",
          color: COLORS.metaText,
          fontSize: 28,
        }}
      >
        iMessage
      </div>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: "#2c2c2e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: COLORS.metaText,
          fontSize: 30,
        }}
      >
        🎤
      </div>
    </div>
  );
};
