// input.js - Wispr Flow + Android native mic + Web Speech fallback

export class InputHandler {
  constructor(options = {}) {
    this.textBox = options.textBox;
    this.statusEl = options.statusEl || null;
    this.onProcess = options.onProcess || (() => {});
    this.language = 'auto';
    this.debounceMs = 700;
    this.timer = null;
    this.isListening = false;
    this.speechRecognizer = null;  // Web Speech API instance
    this.audioContext = null;
    this.onMicStateChange = null;

    this._setupInput();
    this._setupAndroidBridge();
    this._setupWebSpeechFallback();
  }

  // ── Visible mic status line — alert() can be suppressed by some WebViews
  // and browsers (confirmed in testing), so every error also shows here,
  // not just in a dialog that might silently never appear. ──
  _setStatus(text, type) {
    if (!this.statusEl) return;
    this.statusEl.textContent = text || '';
    this.statusEl.classList.toggle('listening', type === 'listening');
    this.statusEl.classList.toggle('error', type === 'error');
  }

  // ── Android Native Bridge Callbacks (called by MainActivity via evaluateJavascript) ──
  _setupAndroidBridge() {
    // These are called from Kotlin via webView.evaluateJavascript(...)
    window.onAndroidSpeechReady = () => {
      this.isListening = true;
      if (this.onMicStateChange) this.onMicStateChange(true);
      this._setStatus('Listening... speak now', 'listening');
    };

    window.onAndroidSpeechPartial = (text) => {
      if (this.textBox && text) {
        this.textBox.value = text;
      }
    };

    window.onAndroidSpeechResult = (text) => {
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
      if (text && text.trim()) {
        if (this.textBox) this.textBox.value = text;
        clearTimeout(this.timer);
        this._setStatus('');
        this._triggerProcess();
      } else {
        this._setStatus("Didn't catch that — try again", 'error');
      }
    };

    window.onAndroidSpeechError = (err) => {
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
      console.warn('Android Speech error:', err);
      if (err === 'no_match' || err === 'timeout') {
        this._setStatus("Didn't catch that — try again", 'error');
      } else if (err === 'no_permission') {
        this._setStatus('Microphone permission denied — check Settings', 'error');
        alert('Microphone permission denied. Please allow microphone access in Settings.');
      } else {
        this._setStatus('Voice input error: ' + err, 'error');
      }
    };

    window.onAndroidPermissionResult = (granted) => {
      if (!granted) {
        this._setStatus('Microphone permission denied', 'error');
        alert('Microphone permission denied. Voice input will not work.');
      }
    };
  }

  _hasAndroidBridge() {
    return typeof window.AndroidSpeech !== 'undefined' && window.AndroidSpeech !== null;
  }

  _getLangCode() {
    if (this.language === 'hi') return 'hi-IN';
    if (this.language === 'en') return 'en-IN';
    // Hinglish/auto: the en-IN acoustic model transcribes mixed Hindi-English
    // speech phonetically in Roman letters ("doodh", "cheeni", "kilo"...),
    // which matches our Romanized dictionary directly. hi-IN instead renders
    // everything in Devanagari and badly mangles English loanwords — that
    // mismatch, not the mic itself, was the main cause of missed words.
    return 'en-IN';
  }

  // ── Web Speech API fallback (browser/desktop) ──
  _setupWebSpeechFallback() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (!this._hasAndroidBridge()) {
        this._setStatus('Voice recognition not supported in this browser — type instead', 'error');
      }
      return;
    }

    this.speechRecognizer = new SpeechRecognition();
    if (!this._hasAndroidBridge()) {
      this._setStatus('Voice recognition ready (' + this._getLangCode() + ')');
    }
    this.speechRecognizer.lang = this._getLangCode();
    // Continuous + a trailing-silence timer (below) instead of stopping at
    // the first brief pause: single-shot mode was cutting people off mid
    // sentence ("2 doodh" then silence while thinking of the next item
    // ended the whole recognition before "1 kilo cheeni" was ever heard).
    this.speechRecognizer.continuous = true;
    this.speechRecognizer.interimResults = true;
    this.speechRecognizer.maxAlternatives = 3;

    this.finalTranscript = '';
    this.silenceTimer = null;
    this.manualStop = false;

    this.speechRecognizer.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          this.finalTranscript += (this.finalTranscript ? ' ' : '') + result[0].transcript.trim();
        } else {
          interim += result[0].transcript;
        }
      }
      if (this.textBox) this.textBox.value = (this.finalTranscript + ' ' + interim).trim();
      this._setStatus((this.finalTranscript + ' ' + interim).trim() ? 'Hearing: "' + (this.finalTranscript + ' ' + interim).trim() + '"' : 'Listening...', 'listening');

      // Auto-process after a natural pause at the end of a sentence —
      // continuous mode otherwise never hands anything to the parser on
      // its own since it just keeps listening.
      clearTimeout(this.silenceTimer);
      if (this.finalTranscript) {
        this.silenceTimer = setTimeout(() => {
          if (this.isListening) this._stopAndProcess();
        }, 1500);
      }
    };

    this.speechRecognizer.onerror = (e) => {
      console.warn('SpeechRecognition error:', e.error);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
        this._setStatus('Microphone permission denied — allow mic access for this site', 'error');
        alert('Microphone permission denied. Please allow microphone access for this site in your browser settings.');
      } else if (e.error === 'audio-capture') {
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
        this._setStatus('No microphone found', 'error');
        alert('No microphone was found. Please check your device has a working microphone.');
      } else if (e.error === 'no-speech' || e.error === 'aborted') {
        // Silent — continuous mode keeps listening through brief silence,
        // and 'aborted' is expected when we stop it ourselves.
      } else if (e.error === 'network') {
        this._setStatus('No network — speech recognition needs internet', 'error');
      } else {
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
        this._setStatus('Voice input failed: ' + e.error, 'error');
        alert('Voice input failed (' + e.error + '). Please try again or type your entry.');
      }
    };

    this.speechRecognizer.onend = () => {
      // Chrome silently ends a "continuous" session after a stretch of
      // silence even though we never asked it to stop — restart it unless
      // the user (or our own silence timer) deliberately stopped it.
      if (this.isListening && !this.manualStop) {
        try { this.speechRecognizer.start(); return; } catch (e) {}
      }
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
    };
  }

  _stopAndProcess() {
    this.manualStop = true;
    try { this.speechRecognizer.stop(); } catch (e) {}
    clearTimeout(this.silenceTimer);
    const text = this.finalTranscript.trim();
    this.finalTranscript = '';
    this.isListening = false;
    if (this.onMicStateChange) this.onMicStateChange(false);
    if (text) {
      this._setStatus('Heard: "' + text + '"');
      this.playBeep();
      if (this.textBox) this.textBox.value = '';
      this.onProcess(text, this.language);
    } else {
      this._setStatus("Didn't catch anything — try again", 'error');
    }
  }

  // ── Input box: 700ms debounce (Wispr Flow typing) ──
  _setupInput() {
    if (!this.textBox) return;

    this.textBox.addEventListener('input', () => {
      const current = this.textBox.value.trim();
      if (!current) { clearTimeout(this.timer); return; }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this._triggerProcess(), this.debounceMs);
    });

    // Keep focus for Wispr Flow (but don't steal from other inputs)
    document.addEventListener('click', (e) => {
      const tag = e.target.tagName;
      if (tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        this.focus();
      }
    });
  }

  _triggerProcess() {
    const text = this.textBox ? this.textBox.value.trim() : '';
    if (!text) return;
    this.playBeep();
    if (this.textBox) this.textBox.value = '';
    this.focus();
    this.onProcess(text, this.language);
  }

  focus() {
    if (this.textBox && document.activeElement !== this.textBox) {
      try { this.textBox.focus(); } catch (e) {}
    }
  }

  setLanguage(lang) {
    this.language = lang;
    if (this.speechRecognizer) {
      this.speechRecognizer.lang = this._getLangCode();
    }
  }

  // ── Mic toggle: Android bridge first, Web Speech fallback ──
  toggleMic() {
    if (this.isListening) {
      // Stop listening
      if (this._hasAndroidBridge()) {
        try { window.AndroidSpeech.stopListening(); } catch (e) {}
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
      } else if (this.speechRecognizer) {
        // Process whatever was captured so far instead of discarding it.
        this._stopAndProcess();
      } else {
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
      }
      return;
    }

    // Start listening
    if (this._hasAndroidBridge()) {
      // Use Android native recognizer
      try {
        this._setStatus('Starting microphone...', 'listening');
        window.AndroidSpeech.startListening(this._getLangCode());
        // onAndroidSpeechReady callback will set isListening = true
      } catch (err) {
        console.error('Android bridge start error:', err);
        this._setStatus('Could not start microphone: ' + err, 'error');
      }
    } else if (this.speechRecognizer) {
      // Web Speech API (browser / desktop)
      try {
        this.manualStop = false;
        this.finalTranscript = '';
        this.speechRecognizer.lang = this._getLangCode();
        this.speechRecognizer.start();
        this.isListening = true;
        if (this.onMicStateChange) this.onMicStateChange(true);
        this._setStatus('Listening...', 'listening');
      } catch (err) {
        console.error('Web Speech start error:', err);
        this.isListening = false;
        if (this.onMicStateChange) this.onMicStateChange(false);
        this._setStatus('Could not start voice input: ' + err.message, 'error');
        alert('Could not start voice input. Please try again or type your entry.');
      }
    } else {
      this._setStatus('Voice input is not available on this device', 'error');
      alert('Voice input is not available. Please type your entry in the box.');
    }
  }

  // ── Audio beep feedback ──
  playBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioContext) this.audioContext = new AudioCtx();
      if (this.audioContext.state === 'suspended') this.audioContext.resume();

      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, this.audioContext.currentTime);
      gain.gain.setValueAtTime(0.12, this.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(this.audioContext.destination);
      osc.start();
      osc.stop(this.audioContext.currentTime + 0.15);
    } catch (e) {}
  }

  // ── Text-to-speech ──
  speak(text) {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const inVoice = voices.find(v => v.lang.includes('IN') || v.lang.includes('hi'));
      if (inVoice) utterance.voice = inVoice;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
    }
  }
}
