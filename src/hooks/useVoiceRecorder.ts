import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [errorMz, setErrorMz] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const lastUrlRef = useRef<string | null>(null);

  const cleanupUrl = () => {
    if (lastUrlRef.current) {
      URL.revokeObjectURL(lastUrlRef.current);
      lastUrlRef.current = null;
    }
  };

  const stop = useCallback(() => {
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    cleanupUrl();
    setAudioUrl(null);
    setTranscript("");
    setErrorMz(null);
  }, [stop]);

  const start = useCallback(async () => {
    setErrorMz(null);
    setTranscript("");
    cleanupUrl();
    setAudioUrl(null);

    let hasMedia = false;
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          if (chunksRef.current.length > 0) {
            const blob = new Blob(chunksRef.current, { type: "audio/webm" });
            const url = URL.createObjectURL(blob);
            lastUrlRef.current = url;
            setAudioUrl(url);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        hasMedia = true;
      } catch {
        setErrorMz("Microphone hawn phalna pe hmasa rawh (browser settings-ah allow rawh).");
        return;
      }
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor) {
      try {
        const recog = new SpeechCtor();
        recog.lang = "en-US";
        recog.interimResults = true;
        recog.maxAlternatives = 1;
        recog.continuous = true;
        recog.onresult = (e) => {
          let full = "";
          for (let i = 0; i < e.results.length; i += 1) {
            full += e.results[i][0].transcript + " ";
          }
          setTranscript(full.trim());
        };
        recog.onerror = () => {
          // Do not break audio recording playback if speech recognition isn't available offline
        };
        recog.onend = () => {
          if (!hasMedia) setIsRecording(false);
        };
        recognitionRef.current = recog;
        recog.start();
      } catch {
        // Fallback: audio recording alone still works
      }
    } else if (!hasMedia) {
      setErrorMz("I browser hian voice record a support lo. Chrome hman chhin rawh.");
      return;
    }

    setIsRecording(true);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      cleanupUrl();
    };
  }, [stop]);

  return {
    isRecording,
    audioUrl,
    transcript,
    errorMz,
    hasSpeechCheck: !!getSpeechRecognitionCtor(),
    start,
    stop,
    reset,
  };
}
