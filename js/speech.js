// Web Speech API wrapper for SpeechRecognition + SpeechSynthesis

const SpeechRecognitionCtor =
  window.SpeechRecognition || window.webkitSpeechRecognition || null;

export function isSpeechRecognitionSupported() {
  return Boolean(SpeechRecognitionCtor);
}

/**
 * Start a single-utterance speech recognition session.
 * Checks audio confidence and triggers onLowConfidence if < 0.55.
 */
export function startListening({
  langMode = 'hinglish',
  onResult,
  onLowConfidence,
  onError,
  onEnd
}) {
  if (!SpeechRecognitionCtor) {
    onError?.('Speech recognition not supported in this browser. Use Demo Scenarios or Type below.');
    return null;
  }

  const recognition = new SpeechRecognitionCtor();
  recognition.lang = langMode === 'hindi' ? 'hi-IN' : 'en-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finalTranscript = '';
  let finalConfidence = 1;

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalTranscript += res[0].transcript;
        finalConfidence = res[0].confidence ?? 0.9;
      } else {
        interim += res[0].transcript;
      }
    }

    if (interim) {
      onResult?.({ transcript: interim, isFinal: false, confidence: 1 });
    }

    if (finalTranscript.trim()) {
      if (finalConfidence > 0 && finalConfidence < 0.55) {
        onLowConfidence?.(finalTranscript.trim(), finalConfidence);
      } else {
        onResult?.({
          transcript: finalTranscript.trim(),
          isFinal: true,
          confidence: finalConfidence
        });
      }
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'no-speech' || event.error === 'audio-capture') {
      onLowConfidence?.('', 0.2);
    } else {
      onError?.(event.error);
    }
  };

  recognition.onend = () => {
    onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    onError?.('Could not start microphone.');
  }

  return recognition;
}

/**
 * Speak text back in Hindi/Indian-English accent using SpeechSynthesis.
 */
export function speakText(text, langMode = 'hinglish', onEnd) {
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang === 'hi-IN') ||
    voices.find((v) => v.lang === 'en-IN') ||
    voices.find((v) => v.lang.startsWith('hi')) ||
    null;

  if (preferredVoice) {
    utter.voice = preferredVoice;
    utter.lang = preferredVoice.lang;
  } else {
    utter.lang = langMode === 'hindi' ? 'hi-IN' : 'en-IN';
  }

  utter.rate = 0.98;
  utter.pitch = 1.0;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utter);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
