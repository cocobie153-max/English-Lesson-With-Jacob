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
    "Hello Jacob, I have sent ₹50 for Jacob English Lifetime Full App Unlock. Here is my payment screenshot. Please send my Activation Code."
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
      // Fallback copy for older mobile browsers
      const input = document.createElement("textarea");
      input.value = GPAY_COPY_VALUE;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // ignore
      }
      document.body.removeChild(input);
    }
  };

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setCodeError("Please enter your Activation Code.");
      return;
    }
    if (cleaned === VALID_ACTIVATION_CODE) {
      setCodeError(null);
      setJustUnlocked(true);
      onUnlock();
    } else {
      setCodeError(
        "Invalid code. Please check your WhatsApp message from Jacob and try again."
      );
    }
  };

  const unlockedState = isUnlocked || justUnlocked;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F1B17]/60 backdrop-blur-xs p-0 sm:p-4"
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
                className="text-lg font-bold text-[#14211D] leading-tight"
              >
                ₹50 Lifetime Full App Unlock
              </h2>
              <p className="text-xs text-[#4E5D57] truncate">
                One-time payment · Permanent access to Jacob English
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close unlock modal"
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
                Lifetime Access Unlocked
              </h3>
              <p className="text-sm text-[#2D5A4C] leading-relaxed">
                Thank you for supporting Jacob English. The entire app is now
                permanently unlocked on this device.
              </p>
              <a
                href={OWNER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE1D9] text-[#14493A] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[#1B5E4B] transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Support ({OWNER_WHATSAPP_DISPLAY})</span>
              </a>
              <div>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-1 min-h-[46px] w-full rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm font-semibold cursor-pointer transition"
                >
                  Continue Learning
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 1. GPay / UPI Payment (Sister's Account) */}
              <section className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-4 space-y-3.5">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#1B5E4B] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-[#14211D]">
                      1. GPay / UPI Payment (Sister&apos;s Account)
                    </h3>
                    <p className="text-xs text-[#4E5D57] mt-0.5">
                      Send ₹50 to the number below or scan the QR code.
                    </p>
                  </div>
                </div>

                {/* Number + One-Click Copy */}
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
                        <span>Copy Number</span>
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
                    <div className="py-3 space-y-1.5">
                      <div className="w-16 h-16 rounded-2xl bg-[#E8F2EE] text-[#1B5E4B] flex items-center justify-center mx-auto">
                        <QrCode className="w-9 h-9" />
                      </div>
                      <p className="text-xs font-semibold text-[#14211D]">
                        QR Code Slot (GPay / UPI)
                      </p>
                      <p className="text-[11px] text-[#6C7B75]">
                        You can pay directly using {GPAY_DISPLAY_NUMBER}
                      </p>
                    </div>
                  )}
                </div>

                {/* Exact Mizo Note for GPay */}
                <p className="text-xs sm:text-[13px] text-[#14493A] bg-[#E8F2EE] border border-[#CFE1D9] rounded-xl p-3 leading-relaxed">
                  Pawisa pekna GPay (+91 70854 86973) hi ka u (Sister) account a
                  ni a, ₹50 i thawn zawhah screenshot WhatsApp-ah min lo thawn
                  la, Activation Code ka lo pe ang che.
                </p>
              </section>

              {/* 2. Cash Option (On the spot) */}
              <section className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Banknote className="w-5 h-5 text-[#B45309] shrink-0" />
                  <h3 className="text-sm font-bold text-[#78350F]">
                    2. Cash Option (On the spot)
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] text-[#92400E] leading-relaxed">
                  GPay nei lo tan ₹50 Cash-in Jacob-a hnenah direct-in a pek
                  theih bawk a, pawisa pek rualin ka unlock sak nghal ang che.
                </p>
              </section>

              {/* 3. Owner WhatsApp Support & Receipt Button */}
              <a
                href={OWNER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[50px] px-4 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition shadow-xs"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>Send Screenshot / WhatsApp Support (9362931153)</span>
              </a>

              {/* 4. Activation Code Entry */}
              <form
                onSubmit={handleActivate}
                className="rounded-2xl bg-white border border-[#DFE4DE] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4.5 h-4.5 text-[#1B5E4B]" />
                  <label
                    htmlFor="activation-code-input"
                    className="text-sm font-bold text-[#14211D]"
                  >
                    Enter Activation Code
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    id="activation-code-input"
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      if (codeError) setCodeError(null);
                    }}
                    placeholder="Enter code (e.g. JACOB50)"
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
