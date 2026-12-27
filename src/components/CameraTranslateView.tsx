import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, AlertCircle, Volume2 } from "lucide-react";
import type { CameraTranslateResult } from "../types";
import { speakText } from "../utils/speech";
import { AudioButtons } from "./AudioButtons";

function compressImageToJpeg(file: File): Promise<{ base64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not available"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const base64 = dataUrl.split(",")[1] || "";
        resolve({ base64, previewUrl: dataUrl });
      };
      img.onerror = () => reject(new Error("Thlalak chhiar a theih loh."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("File hawn a theih loh."));
    reader.readAsDataURL(file);
  });
}

export function CameraTranslateView() {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CameraTranslateResult | null>(null);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { base64, previewUrl: url } = await compressImageToJpeg(file);
      setPreviewUrl(url);

      const res = await fetch("/api/camera-translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: "image/jpeg" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Thlalak letlin a theih loh. Bei leh rawh.");
      } else {
        setResult(data as CameraTranslateResult);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Internet check la, bei leh rawh.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#14211D]">
            Camera Translation (Book, Signboard, Notice)
          </h2>
          <p className="text-sm text-[#4E5D57] mt-1">
            Lehkhabu, signboard, emaw notice thla la la — AI-in English thu a chhiar a, Mizo-in a letling nghal a, thu har awmzia a hrilhfiah ang che.
          </p>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={loading}
            className="min-h-[54px] px-5 rounded-2xl bg-[#1B5E4B] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] disabled:opacity-50 cursor-pointer"
          >
            <Camera className="w-5 h-5" />
            <span>Camera-in thla la rawh</span>
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={loading}
            className="min-h-[54px] px-5 rounded-2xl bg-[#EEF1EC] text-[#14211D] font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#E1E6DF] disabled:opacity-50 cursor-pointer"
          >
            <ImagePlus className="w-5 h-5" />
            <span>Gallery atangin thlang</span>
          </button>
        </div>

        {previewUrl && (
          <div className="rounded-2xl overflow-hidden border border-[#DFE4DE] bg-[#F6F7F5] max-h-72 flex items-center justify-center">
            <img
              src={previewUrl}
              alt="Captured text preview"
              className="max-h-72 w-auto object-contain"
            />
          </div>
        )}

        {loading && (
          <div className="rounded-2xl bg-[#E8F2EE] p-5 flex items-center gap-3 text-sm font-medium text-[#14493A]">
            <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            <span>Thlalak chhiar a, Mizo-in letling mek a ni...</span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-[#FEE4E2] p-4 flex items-start gap-2.5 text-sm text-[#7A271A]">
            <AlertCircle className="w-4.5 h-4.5 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {result && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-[#14211D]">
                English thu hmuhchhuah:
              </h3>
              {result.extractedText && (
                <AudioButtons text={result.extractedText} compact />
              )}
            </div>
            <p className="rounded-2xl bg-[#F6F7F5] p-4 text-sm sm:text-base text-[#14211D] whitespace-pre-wrap leading-relaxed">
              {result.extractedText || "English thu hmuh tur a awm lo."}
            </p>

            <div className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#14493A]">
                Mizo lehlin (Translation):
              </p>
              <p className="text-base sm:text-lg font-medium text-[#14211D] whitespace-pre-wrap leading-relaxed">
                {result.mizoTranslation}
              </p>
              {result.summaryNoteMz && (
                <p className="text-xs text-[#2D5A4C] pt-1">{result.summaryNoteMz}</p>
              )}
            </div>
          </section>

          {result.difficultWords.length > 0 && (
            <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-3">
              <h3 className="text-base font-bold text-[#14211D]">
                Thu har leh pawimawh hrilhfiahna ({result.difficultWords.length})
              </h3>
              <div className="divide-y divide-[#EEF1EC]">
                {result.difficultWords.map((dw, idx) => (
                  <div
                    key={`${dw.word}-${idx}`}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-base font-bold text-[#14211D]">{dw.word}</span>
                        <span className="text-xs text-[#6C7B75]">{dw.pronunciation}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#1B5E4B] mt-0.5">{dw.mizo}</p>
                      <p className="text-xs text-[#4E5D57] mt-0.5">{dw.explanationMz}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(dw.word, false)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F6F7F5] hover:bg-[#E8F2EE] text-[#1B5E4B] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label={`Listen to ${dw.word}`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
