import { useState } from "react";
import { ArrowRight, Loader2, Phone, User } from "lucide-react";

const USER_STORAGE_KEY = "jacob_english_user_v1";
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzlATyhbnTBmOI21H3oYpwJ3XV-RKZhQHLG6exS5z4AOgaRC69ssOFvI38Dp4tbUHc2mA/exec";

export interface RegisteredUser {
  name: string;
  phone: string;
  device: string;
  registeredAt: number;
}

export function loadRegisteredUser(): RegisteredUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RegisteredUser>;
    if (parsed.name && parsed.phone) {
      return {
        name: parsed.name,
        phone: parsed.phone,
        device: parsed.device || "",
        registeredAt: parsed.registeredAt || Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getDeviceInfo(): string {
  if (typeof navigator === "undefined") return "Unknown Device";
  const ua = navigator.userAgent || "Unknown";
  const size =
    typeof window !== "undefined" ? ` (${window.screen.width}x${window.screen.height})` : "";
  return `${ua.slice(0, 180)}${size}`;
}

interface WelcomeLoginScreenProps {
  onComplete: (user: RegisteredUser) => void;
}

export function WelcomeLoginScreen({ onComplete }: WelcomeLoginScreenProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const digitsOnly = cleanPhone.replace(/\D/g, "");

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (digitsOnly.length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }

    setError(null);
    setSubmitting(true);

    const device = getDeviceInfo();
    const user: RegisteredUser = {
      name: cleanName,
      phone: cleanPhone,
      device,
      registeredAt: Date.now(),
    };

    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Proceed even if storage quota is restricted
    }

    try {
      await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          device,
        }),
      });
    } catch {
      // Continue seamlessly even if offline or blocked
    } finally {
      setSubmitting(false);
      onComplete(user);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#14211D] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#DFE4DE] p-6 sm:p-8 shadow-sm space-y-6 animate-soft-enter">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#1B5E4B] text-white font-display font-bold text-xl mx-auto">
            JE
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#14211D]">
            Welcome to Jacob English
          </h1>
          <p className="text-sm text-[#4E5D57] leading-relaxed">
            Learn English in 15 minutes a day with Mizo support. Enter your
            name and phone number to get started.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="welcome-name"
              className="text-xs font-semibold text-[#35443E] uppercase tracking-wide"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="welcome-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your full name"
                autoComplete="name"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#F6F7F5] border border-[#DFE4DE] text-sm text-[#14211D] placeholder:text-[#7A8882] focus:outline-none focus:border-[#1B5E4B] focus:bg-white transition"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="welcome-phone"
              className="text-xs font-semibold text-[#35443E] uppercase tracking-wide"
            >
              Phone Number
            </label>
            <div className="relative">
              <Phone className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="welcome-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. 9876543210"
                autoComplete="tel"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#F6F7F5] border border-[#DFE4DE] text-sm text-[#14211D] placeholder:text-[#7A8882] tabular-nums focus:outline-none focus:border-[#1B5E4B] focus:bg-white transition"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#B42318] bg-[#FEE4E2] rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] px-5 rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                <span>Starting...</span>
              </>
            ) : (
              <>
                <span>Start Learning</span>
                <ArrowRight className="w-4.5 h-4.5" />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-[#6C7B75]">
          Saved on this device · I hming leh phone number hi vawikhat chauh
          ziak a ngai.
        </p>
      </div>
    </div>
  );
}
