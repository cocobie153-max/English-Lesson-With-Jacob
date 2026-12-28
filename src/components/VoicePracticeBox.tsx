import { Mic, Square, RotateCcw, CheckCircle2, AlertCircle } from "lucide-react";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { computeWordMatch } from "../utils/speech";

interface VoicePracticeBoxProps {
  targetText: string;
  onSuccess?: () => void;
  titleMz?: string;
}

export function VoicePracticeBox({
  targetText,
  onSuccess,
  titleMz = "Record your voice to check pronunciation",
}: VoicePracticeBoxProps) {
  const { isRecording, audioUrl, transcript, errorMz, hasSpeechCheck, start, stop, reset } =
    useVoiceRecorder();

  const matchResult = transcript ? computeWordMatch(targetText, transcript) : null;

  const handleStop = () => {
    stop();
    if (onSuccess) onSuccess();
  };

  return (
    <div className="mt-4 pt-4 border-t border-[#E6EBE5]">
      <p className="text-xs font-medium text-[#4E5D57] mb-2.5">{titleMz}</p>

      <div className="flex flex-wrap items-center gap-2.5">
        {!isRecording ? (
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#1B5E4B] text-white text-sm font-medium hover:bg-[#14493A] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Mic className="w-4 h-4" />
            <span>Speak Now</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#B42318] text-white text-sm font-medium hover:bg-[#912018] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Stop</span>
          </button>
        )}

        {(audioUrl || transcript || errorMz) && !isRecording && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium hover:bg-[#E1E6DF] transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        )}
      </div>

      {isRecording && (
        <p className="mt-2.5 text-sm text-[#B42318] font-medium">
          Recording... Speak clearly.
        </p>
      )}

      {errorMz && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#FEE4E2] px-3.5 py-2.5 text-sm text-[#7A271A]">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMz}</span>
        </div>
      )}

      {audioUrl && (
        <div className="mt-3">
          <p className="text-xs text-[#6C7B75] mb-1">Your recording (play back):</p>
          <audio controls src={audioUrl} className="w-full h-10" />
        </div>
      )}

      {matchResult && (
        <div className="mt-3 rounded-xl bg-[#F6F7F5] border border-[#DFE4DE] p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[#4E5D57]">
              You said: &ldquo;{transcript}&rdquo;
            </span>
            <span
              className={`text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                matchResult.score >= 70 ? "text-[#1B5E4B]" : "text-[#B45309]"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {matchResult.score}%
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-sm">
            {matchResult.matched.map((item, idx) => (
              <span
                key={`${item.word}-${idx}`}
                className={
                  item.ok
                    ? "text-[#1B5E4B] font-semibold"
                    : "text-[#B42318] underline decoration-dotted"
                }
              >
                {item.word}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-[#4E5D57]">
            {matchResult.score >= 80
              ? "Excellent! You spoke very clearly."
              : matchResult.score >= 50
              ? "Good job! Try repeating the underlined red words once more."
              : "Keep going! Listen slowly and try again."}
          </p>
        </div>
      )}

      {!hasSpeechCheck && audioUrl && !transcript && (
        <p className="mt-2 text-xs text-[#6C7B75]">
          You can play back your voice above. Automatic pronunciation check works best in Chrome.
        </p>
      )}
    </div>
  );
}
