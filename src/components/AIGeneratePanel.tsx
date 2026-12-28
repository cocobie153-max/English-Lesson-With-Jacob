import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import type { GenerateLevel } from "../utils/aiGenerate";

interface AIGeneratePanelProps {
  title: string;
  description?: string;
  placeholder: string;
  suggestions?: string[];
  defaultLevel?: GenerateLevel;
  quantityOptions?: number[];
  defaultQuantity?: number;
  quantityLabel?: string;
  loading: boolean;
  error: string | null;
  hasGenerated: boolean;
  defaultOpen?: boolean;
  onGenerate: (params: {
    topic: string;
    level: GenerateLevel;
    quantity: number;
    mode: "fresh" | "more" | "different";
  }) => void;
  onClear?: () => void;
}

export function AIGeneratePanel({
  title,
  description,
  placeholder,
  suggestions = [],
  defaultLevel = "Easy",
  quantityOptions = [3, 5, 8, 10],
  defaultQuantity,
  quantityLabel = "Qty",
  loading,
  error,
  hasGenerated,
  defaultOpen = false,
  onGenerate,
  onClear,
}: AIGeneratePanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<GenerateLevel>(defaultLevel);
  const [quantity, setQuantity] = useState<number>(
    defaultQuantity ?? quantityOptions[1] ?? quantityOptions[0] ?? 5
  );

  const run = (mode: "fresh" | "more" | "different") => {
    onGenerate({ topic: topic.trim(), level, quantity, mode });
  };

  return (
    <section className="rounded-3xl bg-[#F4F8F5] border border-[#CFE1D9] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#E8F2EE] transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#14211D] truncate">{title}</p>
            {description && (
              <p className="text-xs text-[#4E5D57] truncate">{description}</p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E4B] shrink-0">
          <span>{open ? "Hide" : hasGenerated ? "More / New" : "AI Generate"}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 pt-3 border-t border-[#CFE1D9] space-y-3.5 bg-white">
          <div>
            <label className="block text-xs font-semibold text-[#35443E] mb-1.5">
              Topic or custom request
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) {
                  e.preventDefault();
                  run(hasGenerated ? "different" : "fresh");
                }
              }}
              placeholder={placeholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTopic(s)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      topic === s
                        ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                        : "bg-[#F6F7F5] border-[#DFE4DE] text-[#4E5D57] hover:bg-[#E8F2EE]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#4E5D57]">Level:</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#EEF1EC] rounded-xl">
                {(["Easy", "Medium", "Advanced"] as GenerateLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`px-2.5 min-h-[32px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                      level === lvl
                        ? "bg-white text-[#14211D] shadow-xs"
                        : "text-[#4E5D57] hover:text-[#14211D]"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {quantityOptions.length > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#4E5D57]">{quantityLabel}:</span>
                <div className="flex items-center gap-1 p-0.5 bg-[#EEF1EC] rounded-xl">
                  {quantityOptions.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuantity(qty)}
                      className={`px-2.5 min-h-[32px] rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer ${
                        quantity === qty
                          ? "bg-white text-[#14211D] shadow-xs"
                          : "text-[#4E5D57] hover:text-[#14211D]"
                      }`}
                    >
                      {qty}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!hasGenerated ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => run("fresh")}
                className="min-h-[42px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] disabled:opacity-55 inline-flex items-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{loading ? "Generating..." : "Generate with AI"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => run("more")}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] disabled:opacity-55 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>Generate More</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => run("different")}
                  className="min-h-[42px] px-4 rounded-xl bg-[#E8F2EE] border border-[#CFE1D9] text-[#14493A] text-sm font-semibold hover:bg-[#D8EAE2] disabled:opacity-55 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Generate Different</span>
                </button>
                {onClear && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={onClear}
                    className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-[#6C7B75] hover:text-[#B42318] hover:bg-[#FEE4E2]/60 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-[#FEE4E2] px-3.5 py-2.5 text-xs text-[#7A271A]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
