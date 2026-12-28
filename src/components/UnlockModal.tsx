import { useState } from "react";
import {
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";

interface UnlockModalProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onClose: () => void;
}

const GPAY_DISPLAY_NUMBER = "+91 70854 86973";
const GPAY_COPY_VALUE = "+917085486973";
const OWNER_WHATSAPP_DISPLAY = "9362931153";
const OWNER_WHATSAPP_URL =
  "https://wa.me/919362931153?text=" +
  encodeURIComponent(
    "Hello Jacob, I have paid ₹50 for Unlock Full App (Lifetime) on Jacob English. Here is my screenshot. Please send my Activation Code."
  );
const VALID_ACTIVATION_CODE = "JACOB50";

export function UnlockModal({ isUnlocked, onUnlock, onClose }: UnlockModalProps) {
  const [copied, setCopied] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(GPAY_COPY_VALUE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = GPAY_COPY_VALUE;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // ignore
      }
      document.body.removeChild(textarea);
    }
  };

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setCodeError("Please enter your Activation Code. / Activation Code ziak hmasa rawh.");
      return;
    }
    if (cleaned === VALID_ACTIVATION_CODE) {
      setCodeError(null);
      setJustUnlocked(true);
      onUnlock();
    } else {
      setCodeError(
        "Invalid code. Check your WhatsApp message from Jacob. / Code a dik lo, Jacob WhatsApp message en nawn rawh."
      );
    }
  };

  const unlockedState = isUnlocked || justUnlocked;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F1B17]/65 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#DFE4DE] shadow-xl">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm px-5 py-4 border-b border-[#E6EBE5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center shrink-0">
              {unlockedState ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="unlock-modal-title"
                className="text-base sm:text-lg font-bold text-[#14211D] leading-tight"
              >
                Unlock Full App (Lifetime) – Only ₹50
              </h2>
              <p className="text-xs text-[#4E5D57] mt-0.5">
                All 30 lessons, 1000+ words, AI Live Interview &amp; Writing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl bg-[#F6F7F5] hover:bg-[#E8F2EE] text-[#35443E] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {unlockedState ? (
            <div className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] p-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#1B5E4B] mx-auto" />
              <h3 className="text-xl font-bold text-[#14211D]">
                Full App Unlocked! / App pum hawn a ni ta!
              </h3>
              <p className="text-sm text-[#2D5A4C] leading-relaxed">
                Thank you for supporting Jacob English. Every feature is now permanently unlocked on this device.
              </p>
              <a
                href={OWNER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE1D9] text-[#14493A] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[#1B5E4B] transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Support ({OWNER_WHATSAPP_DISPLAY})</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] w-full rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm font-semibold cursor-pointer transition"
              >
                Continue Learning / Zir chhunzawm rawh
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#E8F2EE]/70 border border-[#CFE1D9] px-4 py-3 text-xs sm:text-[13px] text-[#14493A] leading-relaxed">
                <span className="font-semibold">Free Preview:</span> Home, Grammar Lesson 1 &amp; first 5 Daily Words. Unlock everything forever for a one-time payment of <span className="font-bold">₹50</span>.
              </div>

              {/* 1. GPay / UPI Option */}
              <section className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#1B5E4B] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-[#14211D]">
                      1. GPay / UPI Payment (Sister&apos;s Account)
                    </h3>
                    <p className="text-xs text-[#4E5D57] mt-0.5">
                      Copy the number or scan the QR code to pay ₹50.
                    </p>
                  </div>
                </div>

                {/* Number + Copy */}
                <div className="rounded-xl bg-white border border-[#DFE4DE] p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-[#6C7B75]">
                      GPay / UPI Number
                    </p>
                    <p className="text-lg font-bold text-[#14211D] tabular-nums tracking-tight">
                      {GPAY_DISPLAY_NUMBER}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      copied
                        ? "bg-[#1B5E4B] text-white"
                        : "bg-[#E8F2EE] text-[#14493A] hover:bg-[#CFE1D9]"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {/* QR Code Slot */}
                <div className="rounded-xl bg-white border border-dashed border-[#B7CCC4] p-4 flex flex-col items-center justify-center text-center">
                  {!qrFailed ? (
                    <img
                      src="/gpay-qr.png"
                      alt="GPay QR Code for +91 70854 86973"
                      onError={() => setQrFailed(true)}
                      className="w-40 h-40 object-contain rounded-lg"
                    />
                  ) : (
                    <div className="py-2 space-y-1.5">
                      <div className="w-16 h-16 rounded-2xl bg-[#E8F2EE] text-[#1B5E4B] flex items-center justify-center mx-auto">
                        <QrCode className="w-9 h-9" />
                      </div>
                      <p className="text-xs font-semibold text-[#14211D]">
                        QR Code Slot (GPay / UPI)
                      </p>
                      <p className="text-[11px] text-[#6C7B75]">
                        Pay ₹50 directly to {GPAY_DISPLAY_NUMBER}
                      </p>
                    </div>
                  )}
                </div>

                {/* Exact Bilingual Note for GPay */}
                <div className="rounded-xl bg-[#E8F2EE] border border-[#CFE1D9] p-3 text-xs sm:text-[13px] text-[#14493A] leading-relaxed">
                  Pay ₹50 via GPay to +91 70854 86973 (Sister&apos;s account) and send the payment screenshot on WhatsApp to receive your Activation Code. / Pawisa pekna GPay (+91 70854 86973) hi ka u (Sister) account a ni a, ₹50 i thawn zawhah screenshot WhatsApp-ah min lo thawn la, Activation Code ka lo pe ang che.
                </div>
              </section>

              {/* 2. Cash / On the spot Option */}
              <section className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Banknote className="w-5 h-5 text-[#B45309] shrink-0" />
                  <h3 className="text-sm font-bold text-[#78350F]">
                    2. Cash / On the spot
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] text-[#92400E] leading-relaxed">
                  No GPay? Pay ₹50 Cash directly to Jacob on the spot for instant unlock. / GPay nei lo tan ₹50 Cash-in Jacob-a hnenah direct-in a pek theih bawk a, pawisa pek rualin ka unlock sak nghal ang che.
                </p>
              </section>

              {/* Direct WhatsApp Button */}
              <a
                href={OWNER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[50px] px-4 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>WhatsApp Screenshot / Support ({OWNER_WHATSAPP_DISPLAY})</span>
              </a>

              {/* Activation Code Input */}
              <form
                onSubmit={handleActivate}
                className="rounded-2xl bg-white border border-[#DFE4DE] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4.5 h-4.5 text-[#1B5E4B]" />
                  <label
                    htmlFor="unlock-code-input"
                    className="text-sm font-bold text-[#14211D]"
                  >
                    Activation Code / Hawngna Code
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    id="unlock-code-input"
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      if (codeError) setCodeError(null);
                    }}
                    placeholder="Enter code (JACOB50)"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[#F6F7F5] border border-[#DFE4DE] text-sm font-semibold tracking-wider text-[#14211D] placeholder:font-normal placeholder:tracking-normal uppercase focus:outline-none focus:border-[#1B5E4B]"
                  />
                  <button
                    type="submit"
                    className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm font-semibold cursor-pointer transition shrink-0"
                  >
                    Unlock
                  </button>
                </div>
                {codeError && (
                  <p className="text-xs text-[#B42318] font-medium">{codeError}</p>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
