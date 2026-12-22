/**
 * സംസാരം (Samsaram) — Strict Malayalam Speech & Recording Playback Engine
 * -----------------------------------------------------------------------
 * Rules enforced:
 *  1. Always play a caregiver's custom recorded voice blob first if one exists.
 *  2. Otherwise, ONLY use a Web Speech API voice strictly matching Malayalam
 *     (lang starts with "ml", e.g., "ml-IN").
 *  3. NEVER fall back to an English or non-Malayalam voice. If no recording
 *     and no Malayalam voice exist, report clearly to the UI.
 */

window.AAC_SPEECH = (function () {
  let cachedMlVoice = null;
  let voicesReady = false;
  let activeAudio = null;
  let activeAudioUrl = null;
  let sequenceToken = 0;
  let onVoiceChangeListeners = [];

  function findMalayalamVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const exact = voices.find((v) => String(v.lang || "").toLowerCase() === "ml-in");
    if (exact) return exact;
    const prefix = voices.find((v) => String(v.lang || "").toLowerCase().startsWith("ml"));
    if (prefix) return prefix;
    const named = voices.find((v) => /malayalam|മലയാളം/i.test(String(v.name || "")));
    return named || null;
  }

  function refreshVoices() {
    cachedMlVoice = findMalayalamVoice();
    voicesReady = true;
    for (const cb of onVoiceChangeListeners) {
      try {
        cb(getStatus());
      } catch (_err) {
        // Ignore listener errors
      }
    }
  }

  function init() {
    if ("speechSynthesis" in window) {
      refreshVoices();
      if (typeof window.speechSynthesis.addEventListener === "function") {
        window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
      // Some mobile browsers populate voices slightly after first tick
      setTimeout(refreshVoices, 400);
      setTimeout(refreshVoices, 1500);
    } else {
      voicesReady = true;
    }
  }

  function getStatus() {
    const supported = "speechSynthesis" in window;
    const voice = supported ? (cachedMlVoice || findMalayalamVoice()) : null;
    return {
      supported,
      ready: voicesReady,
      hasMalayalamVoice: Boolean(voice),
      voiceName: voice ? voice.name : null,
      voiceLang: voice ? voice.lang : null
    };
  }

  function onStatusChange(cb) {
    if (typeof cb === "function") {
      onVoiceChangeListeners.push(cb);
    }
  }

  function stopAll() {
    sequenceToken += 1;
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch (_err) {
        // Ignore
      }
      activeAudio = null;
    }
    if (activeAudioUrl) {
      URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_err) {
        // Ignore
      }
    }
  }

  function playBlob(blob, rate) {
    return new Promise((resolve, reject) => {
      if (!blob) {
        reject(new Error("Empty recording."));
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      // Allow modest speed adjustment while keeping speech natural
      const clampedRate = Math.min(1.5, Math.max(0.6, Number(rate) || 1));
      audio.playbackRate = clampedRate;
      activeAudio = audio;
      activeAudioUrl = url;

      const cleanup = () => {
        if (activeAudio === audio) activeAudio = null;
        if (activeAudioUrl === url) {
          URL.revokeObjectURL(url);
          activeAudioUrl = null;
        }
      };

      audio.onended = () => {
        cleanup();
        resolve({ method: "recording" });
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error("Could not play voice recording."));
      };
      audio.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
  }

  function speakTextMl(text, rate) {
    return new Promise((resolve, reject) => {
      if (!("speechSynthesis" in window)) {
        resolve({ method: "missing_voice", reason: "unsupported" });
        return;
      }
      const mlVoice = findMalayalamVoice();
      if (!mlVoice) {
        // STRICT RULE: Never substitute an English or non-Malayalam voice
        resolve({ method: "missing_voice", reason: "no_ml_voice" });
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(String(text || ""));
        utterance.voice = mlVoice;
        utterance.lang = mlVoice.lang || "ml-IN";
        utterance.rate = Math.min(1.4, Math.max(0.6, Number(rate) || 0.9));
        utterance.pitch = 1.0;

        let settled = false;
        const finish = (res) => {
          if (!settled) {
            settled = true;
            resolve(res);
          }
        };

        utterance.onend = () => finish({ method: "tts", voiceName: mlVoice.name });
        utterance.onerror = (event) => {
          if (event && event.error === "canceled") {
            finish({ method: "canceled" });
          } else {
            reject(new Error("Malayalam speech failed on this device."));
          }
        };

        window.speechSynthesis.speak(utterance);
        // Safety fallback in case a browser forgets to fire onend
        setTimeout(() => finish({ method: "tts", voiceName: mlVoice.name }), Math.max(2500, String(text).length * 220));
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Speak a single button item.
   * Returns { method: 'recording' | 'tts' | 'missing_voice' | 'canceled' | 'error' }
   */
  async function speakItem(item, audioBlob, rate) {
    stopAll();
    const myToken = sequenceToken;
    try {
      if (audioBlob) {
        const res = await playBlob(audioBlob, rate);
        return myToken === sequenceToken ? res : { method: "canceled" };
      }
      const res = await speakTextMl(item.label, rate);
      return myToken === sequenceToken ? res : { method: "canceled" };
    } catch (err) {
      return { method: "error", message: err && err.message ? err.message : "Playback failed." };
    }
  }

  /**
   * Speak a full sentence bar sequence item by item.
   * Uses each word's recorded voice if available, otherwise strictly ml-IN TTS.
   */
  async function speakSequence(items, getAudioBlobFn, rate, onItemStart, onDone) {
    stopAll();
    const myToken = sequenceToken;
    let missingVoiceDetected = false;

    for (let i = 0; i < items.length; i += 1) {
      if (myToken !== sequenceToken) return { method: "canceled" };
      const item = items[i];
      if (typeof onItemStart === "function") {
        onItemStart(i, item);
      }
      const blob = typeof getAudioBlobFn === "function" ? getAudioBlobFn(item.id) : null;
      let res;
      try {
        if (blob) {
          res = await playBlob(blob, rate);
        } else {
          res = await speakTextMl(item.label, rate);
          if (res.method === "missing_voice") {
            missingVoiceDetected = true;
          }
        }
      } catch (_err) {
        missingVoiceDetected = true;
      }
      if (myToken !== sequenceToken) return { method: "canceled" };
      if (i < items.length - 1 && !missingVoiceDetected) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    if (typeof onDone === "function") {
      onDone();
    }
    return {
      method: missingVoiceDetected ? "missing_voice" : "done"
    };
  }

  function pickRecorderMimeType() {
    if (typeof MediaRecorder === "undefined") return "";
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
      "audio/ogg"
    ];
    for (const mime of candidates) {
      if (typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return "";
  }

  init();

  return {
    getStatus,
    onStatusChange,
    refreshVoices,
    stopAll,
    speakItem,
    speakSequence,
    playBlob,
    pickRecorderMimeType
  };
})();
