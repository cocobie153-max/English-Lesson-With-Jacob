import { Volume2 } from "lucide-react";
import { speakText } from "../utils/speech";

interface AudioButtonsProps {
  text: string;
  compact?: boolean;
  label?: string;
}

export function AudioButtons({ text, compact = false, label = "Ngaithla" }: AudioButtonsProps) {
  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => speakText(text, false)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E8F2EE] text-[#1B5E4B] font-medium hover:bg-[#D5E9E1] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E4B] ${
          compact ? "px-3 min-h-[40px] text-xs" : "px-4 min-h-[44px] text-sm"
        }`}
        aria-label={`Listen to ${text}`}
      >
        <Volume2 className={compact ? "w-4 h-4" : "w-4.5 h-4.5"} />
        <span>{label}</span>
      </button>
      <button
        type="button"
        onClick={() => speakText(text, true)}
        className={`inline-flex items-center justify-center rounded-xl bg-[#EEF1EC] text-[#35443E] font-medium hover:bg-[#E1E6DF] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E4B] ${
          compact ? "px-3 min-h-[40px] text-xs" : "px-3.5 min-h-[44px] text-sm"
        }`}
        aria-label={`Listen slowly to ${text}`}
      >
        Muang
      </button>
    </div>
  );
}
