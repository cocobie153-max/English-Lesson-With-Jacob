import { useEffect, useState } from "react";

export type AvatarRole = "friend" | "interviewer";
export type AvatarGender = "male" | "female";
export type AvatarExpression =
  | "neutral"
  | "smile"
  | "listening"
  | "confused"
  | "greeting"
  | "thinking";

interface AvatarFaceProps {
  role: AvatarRole;
  gender: AvatarGender;
  expression: AvatarExpression;
  mouthOpen: number; // 0 to 1 from real-time AnalyserNode
  isSpeaking: boolean;
  isUserSpeaking: boolean;
  compact?: boolean;
}

export function AvatarFace({
  role,
  gender,
  expression,
  mouthOpen,
  isSpeaking,
  isUserSpeaking,
  compact = false,
}: AvatarFaceProps) {
  const [blink, setBlink] = useState(false);
  const [nodTick, setNodTick] = useState(false);
  const [gesturePhase, setGesturePhase] = useState(0);

  // Natural blinking every 2.8–4.8 seconds
  useEffect(() => {
    let timeoutId: number;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2400;
      timeoutId = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => {
          setBlink(false);
          scheduleBlink();
        }, 145);
      }, delay);
    };
    scheduleBlink();
    return () => window.clearTimeout(timeoutId);
  }, []);

  // Gentle attentive nodding while user speaks or greeting
  useEffect(() => {
    if (!isUserSpeaking && expression !== "listening" && expression !== "greeting") {
      setNodTick(false);
      return;
    }
    const interval = window.setInterval(() => {
      setNodTick((v) => !v);
    }, isUserSpeaking ? 950 : 1800);
    return () => window.clearInterval(interval);
  }, [isUserSpeaking, expression]);

  // Subtle hand gesture rhythm when speaking
  useEffect(() => {
    if (!isSpeaking && expression !== "greeting") {
      setGesturePhase(0);
      return;
    }
    const interval = window.setInterval(() => {
      setGesturePhase((p) => (p + 1) % 4);
    }, 520);
    return () => window.clearInterval(interval);
  }, [isSpeaking, expression]);

  const isFormal = role === "interviewer";
  const isFemale = gender === "female";

  // Skin / hair / outfit palette tailored for warm realistic Northeast Indian / Mizo-friendly look
  const skinBase = isFemale ? "#EBC1A1" : "#DFB18E";
  const skinShadow = isFemale ? "#D29F7B" : "#C48E68";
  const skinHighlight = isFemale ? "#F6D7BC" : "#ECC7A9";
  const hairMain = "#1D1B1A";
  const hairHighlight = "#35312F";
  const blushOpacity = expression === "smile" || expression === "greeting" ? 0.32 : 0.16;

  // Head transform (nod, tilt on confused)
  const headTransform =
    expression === "confused"
      ? "rotate(-4deg) translateY(1px)"
      : nodTick
      ? "translateY(4px) scale(1.005)"
      : isSpeaking
      ? `translateY(${mouthOpen > 0.35 ? -1.5 : 0.5}px)`
      : "translateY(0px)";

  // Eye gaze offset (eye contact center when listening/speaking; slight upward on thinking)
  const pupilX = expression === "thinking" ? 2.2 : 0;
  const pupilY = expression === "thinking" ? -2.2 : 0;

  // Eyebrow posture
  const leftBrowY =
    expression === "confused" ? -3.5 : expression === "greeting" || expression === "smile" ? -2 : 0;
  const rightBrowY =
    expression === "confused" ? 2 : expression === "greeting" || expression === "smile" ? -2 : 0;
  const leftBrowTilt = expression === "confused" ? -6 : isFormal && expression === "neutral" ? 2 : -1;
  const rightBrowTilt = expression === "confused" ? 9 : isFormal && expression === "neutral" ? -2 : 1;

  // Real-time lip-sync mouth math
  const clampedMouth = Math.max(0, Math.min(1, isSpeaking ? mouthOpen : 0));
  const openH = 1.5 + clampedMouth * 16.5;
  const mouthW =
    expression === "smile" || expression === "greeting"
      ? 22 - clampedMouth * 2
      : expression === "confused"
      ? 13
      : 18 - clampedMouth * 3;
  const smileCurve =
    expression === "smile" || expression === "greeting"
      ? 9
      : expression === "listening"
      ? 5
      : expression === "confused"
      ? -3.5
      : isFormal
      ? 2.2
      : 4.5;

  // Hand gesture position (greeting wave or calm natural speaking gesture)
  const showHand = expression === "greeting" || (isSpeaking && gesturePhase % 2 === 1);
  const handTransform =
    expression === "greeting"
      ? gesturePhase % 2 === 0
        ? "translate(0px, 0px) rotate(-6deg)"
        : "translate(3px, -5px) rotate(8deg)"
      : isSpeaking
      ? gesturePhase === 1
        ? "translate(0px, -10px) rotate(-4deg)"
        : "translate(0px, 16px) rotate(2deg)"
      : "translate(0px, 55px)";

  const bgGradId = `bg-${role}-${gender}-${compact ? "sm" : "lg"}`;
  const skinGradId = `skin-${role}-${gender}-${compact ? "sm" : "lg"}`;
  const shirtColor = isFormal
    ? isFemale
      ? "#1F2937"
      : "#1E293B"
    : isFemale
    ? "#3E6B5C"
    : "#335C67";
  const innerShirt = isFormal ? "#F8FAFC" : isFemale ? "#E8F2EE" : "#F3EDE4";

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        compact ? "rounded-2xl" : "rounded-3xl"
      }`}
    >
      <svg
        viewBox="0 0 320 340"
        className="w-full h-full object-cover"
        role="img"
        aria-label={`${role} ${gender} avatar face`}
      >
        <defs>
          <linearGradient id={bgGradId} x1="0" y1="0" x2="0" y2="1">
            {isFormal ? (
              <>
                <stop offset="0%" stopColor="#1E2D32" />
                <stop offset="100%" stopColor="#11191C" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#C9DDD5" />
                <stop offset="100%" stopColor="#92B5A7" />
              </>
            )}
          </linearGradient>

          <radialGradient id={skinGradId} cx="46%" cy="38%" r="60%">
            <stop offset="0%" stopColor={skinHighlight} />
            <stop offset="68%" stopColor={skinBase} />
            <stop offset="100%" stopColor={skinShadow} />
          </radialGradient>

          <linearGradient id="blazerShade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={shirtColor} />
            <stop offset="100%" stopColor={isFormal ? "#0F172A" : "#1F4237"} />
          </linearGradient>
        </defs>

        {/* Studio / Office Video-Call Backdrop */}
        <rect width="320" height="340" fill={`url(#${bgGradId})`} />
        {isFormal ? (
          <g opacity="0.16">
            <rect x="24" y="34" width="76" height="118" rx="4" fill="#94A3B8" />
            <rect x="220" y="54" width="76" height="90" rx="4" fill="#94A3B8" />
            <rect x="0" y="218" width="320" height="6" fill="#CBD5E1" />
          </g>
        ) : (
          <g opacity="0.28">
            <circle cx="52" cy="64" r="56" fill="#FFFFFF" />
            <circle cx="272" cy="240" r="78" fill="#E8F2EE" />
          </g>
        )}

        {/* Shoulders & Outfit */}
        <g>
          <path
            d="M40 340 C44 268, 92 238, 160 238 C228 238, 276 268, 280 340 Z"
            fill="url(#blazerShade)"
          />
          {/* Inner collar / shirt */}
          <path
            d="M126 240 L160 296 L194 240 Z"
            fill={innerShirt}
          />
          {isFormal && !isFemale && (
            <>
              {/* Tie */}
              <polygon points="154,244 166,244 164,256 156,256" fill="#7F1D1D" />
              <polygon points="156,256 164,256 169,322 160,340 151,322" fill="#991B1B" />
              {/* Shirt lapels */}
              <path d="M126 240 L152 268 L142 296 L112 246 Z" fill="#FFFFFF" opacity="0.92" />
              <path d="M194 240 L168 268 L178 296 L208 246 Z" fill="#FFFFFF" opacity="0.92" />
            </>
          )}
          {isFormal && isFemale && (
            <>
              <path d="M120 242 L152 298 L138 308 L106 248 Z" fill="#334155" />
              <path d="M200 242 L168 298 L182 308 L214 248 Z" fill="#334155" />
              <circle cx="160" cy="280" r="3" fill="#CBD5E1" />
            </>
          )}
          {!isFormal && (
            <path
              d="M126 240 Q160 272 194 240"
              fill="none"
              stroke={innerShirt}
              strokeWidth="6"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Neck */}
        <path
          d="M137 204 L183 204 L186 246 Q160 264 134 246 Z"
          fill={skinShadow}
        />
        <ellipse cx="160" cy="212" rx="22" ry="9" fill="#9F6D4D" opacity="0.3" />

        {/* Articulated Head Group */}
        <g
          style={{
            transform: headTransform,
            transformOrigin: "160px 190px",
            transition: "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {/* Back hair for female */}
          {isFemale && (
            <path
              d="M92 126 C88 64, 122 36, 160 36 C198 36, 232 64, 228 126 C234 186, 228 242, 212 260 C196 246, 124 246, 108 260 C92 242, 86 186, 92 126 Z"
              fill={hairMain}
            />
          )}

          {/* Ears */}
          <ellipse cx="96" cy="144" rx="10" ry="16" fill={skinShadow} />
          <ellipse cx="224" cy="144" rx="10" ry="16" fill={skinShadow} />

          {/* Subtle earring for female */}
          {isFemale && (
            <>
              <circle cx="96" cy="159" r="3" fill="#FDE68A" />
              <circle cx="224" cy="159" r="3" fill="#FDE68A" />
            </>
          )}

          {/* Face shape */}
          <path
            d="M101 124 C101 76, 128 54, 160 54 C192 54, 219 76, 219 124 C219 178, 194 218, 160 218 C126 218, 101 178, 101 124 Z"
            fill={`url(#${skinGradId})`}
          />

          {/* Soft cheek warmth */}
          <ellipse cx="123" cy="158" rx="15" ry="9" fill="#D97777" opacity={blushOpacity} />
          <ellipse cx="197" cy="158" rx="15" ry="9" fill="#D97777" opacity={blushOpacity} />

          {/* Hair Top / Fringe */}
          {isFemale ? (
            <>
              <path
                d="M96 128 C98 72, 128 46, 164 46 C198 46, 224 72, 224 128 C210 92, 184 78, 152 84 C124 88, 108 104, 96 128 Z"
                fill={hairMain}
              />
              <path
                d="M128 60 Q164 52 198 70"
                stroke={hairHighlight}
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                opacity="0.55"
              />
            </>
          ) : (
            <>
              <path
                d="M95 130 C92 70, 124 40, 162 40 C200 40, 228 70, 225 130 C216 102, 204 82, 174 78 C142 74, 114 84, 104 124 Z"
                fill={hairMain}
              />
              <path
                d="M122 58 Q162 48 198 64"
                stroke={hairHighlight}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                opacity="0.6"
              />
            </>
          )}

          {/* Eyebrows */}
          <g
            stroke="#1F1B18"
            strokeWidth={isFemale ? "4.2" : "5.2"}
            strokeLinecap="round"
            fill="none"
          >
            <g
              style={{
                transform: `translateY(${leftBrowY}px) rotate(${leftBrowTilt}deg)`,
                transformOrigin: "132px 117px",
                transition: "transform 180ms ease",
              }}
            >
              <path d="M115 119 Q132 112 148 118" />
            </g>
            <g
              style={{
                transform: `translateY(${rightBrowY}px) rotate(${rightBrowTilt}deg)`,
                transformOrigin: "188px 117px",
                transition: "transform 180ms ease",
              }}
            >
              <path d="M172 118 Q188 112 205 119" />
            </g>
          </g>

          {/* Eyes (direct eye contact + natural blinking) */}
          {[132, 188].map((cx) => (
            <g key={cx}>
              {blink ? (
                <path
                  d={`M${cx - 12} 135 Q${cx} 139 ${cx + 12} 135`}
                  stroke="#1F1B18"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : (
                <>
                  <ellipse cx={cx} cy="134" rx="12.5" ry="7.8" fill="#FFFFFF" />
                  <g
                    style={{
                      transform: `translate(${pupilX}px, ${pupilY}px)`,
                      transition: "transform 220ms ease",
                    }}
                  >
                    <circle cx={cx} cy="134.5" r="5.4" fill="#2A1E17" />
                    <circle cx={cx} cy="134.5" r="2.6" fill="#0E0B0A" />
                    <circle cx={cx - 1.9} cy="132.4" r="1.6" fill="#FFFFFF" />
                  </g>
                  <path
                    d={`M${cx - 12.5} 132.5 Q${cx} 125 ${cx + 12.5} 132.5`}
                    stroke="#1D1917"
                    strokeWidth={isFemale ? "2.8" : "2.3"}
                    strokeLinecap="round"
                    fill="none"
                  />
                </>
              )}
            </g>
          ))}

          {/* Nose with soft natural shading */}
          <path
            d="M160 132 Q158 150 154 160 Q160 165 166 160"
            fill="none"
            stroke="#AE7855"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Lip-Synced Mouth */}
          <g transform="translate(160, 184)">
            {clampedMouth > 0.08 ? (
              <>
                <path
                  d={`M${-mouthW} 0 Q0 ${smileCurve * 0.4} ${mouthW} 0 Q0 ${openH + smileCurve * 0.5} ${-mouthW} 0 Z`}
                  fill="#6E2424"
                />
                {/* Upper teeth hint */}
                <path
                  d={`M${-mouthW * 0.68} 1 Q0 ${smileCurve * 0.3 + 1} ${mouthW * 0.68} 1 L${mouthW * 0.58} ${Math.min(5, openH * 0.35)} Q0 ${Math.min(6, openH * 0.4)} ${-mouthW * 0.58} ${Math.min(5, openH * 0.35)} Z`}
                  fill="#FFFDF9"
                />
                {/* Lip contour */}
                <path
                  d={`M${-mouthW} 0 Q0 ${smileCurve * 0.45} ${mouthW} 0 Q0 ${openH + smileCurve * 0.55} ${-mouthW} 0 Z`}
                  fill="none"
                  stroke={isFemale ? "#B85C5C" : "#9E5C4E"}
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <path
                d={`M${-mouthW} 0 Q0 ${smileCurve} ${mouthW} 0`}
                fill="none"
                stroke={isFemale ? "#B65356" : "#8F4E42"}
                strokeWidth={isFemale ? "4.2" : "3.6"}
                strokeLinecap="round"
              />
            )}
          </g>
        </g>

        {/* Natural Hand Gesture (Wave on greeting or gentle hand raise while speaking) */}
        {!compact && (
          <g
            style={{
              transform: handTransform,
              transformOrigin: "260px 280px",
              opacity: showHand ? 1 : 0,
              transition: "transform 360ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease",
            }}
          >
            <path
              d="M244 268 C242 252, 248 242, 253 242 C257 242, 258 250, 258 258 L259 240 C260 234, 267 234, 268 241 L267 256 L271 243 C272 238, 279 239, 278 246 L275 260 L281 251 C283 247, 289 250, 287 256 L278 278 C274 288, 260 294, 249 286 Z"
              fill={skinBase}
              stroke={skinShadow}
              strokeWidth="1.5"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
