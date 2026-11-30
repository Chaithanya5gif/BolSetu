// input.js - Wispr Flow + Android native mic + Web Speech fallback

export class InputHandler {
  constructor(options = {}) {
    this.textBox = options.textBox;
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

  // ── Android Native Bridge Callbacks (called by MainActivity via evaluateJavascript) ──
  _setupAndroidBridge() {
    // These are called from Kotlin via webView.evaluateJavascript(...)
    window.onAndroidSpeechReady = () => {
      this.isListening = true;
      if (this.onMicStateChange) this.onMicStateChange(true);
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
        this._triggerProcess();
      }
    };

    window.onAndroidSpeechError = (err) => {
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
      console.warn('Android Speech error:', err);
      if (err === 'no_match' || err === 'timeout') {
        // Silent — user just didn't speak
      } else if (err === 'no_permission') {
        alert('Microphone permission denied. Please allow microphone access in Settings.');
      }
    };

    window.onAndroidPermissionResult = (granted) => {
      if (!granted) {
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
    return 'hi-IN'; // Hinglish → hi-IN recognizer (best for mixed Hindi/English)
  }

  // ── Web Speech API fallback (browser/desktop) ──
  _setupWebSpeechFallback() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    this.speechRecognizer = new SpeechRecognition();
    this.speechRecognizer.lang = 'hi-IN';
    this.speechRecognizer.continuous = false;
    this.speechRecognizer.interimResults = true;

    this.speechRecognizer.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          this.textBox.value = event.results[i][0].transcript;
          clearTimeout(this.timer);
          this._triggerProcess();
          return;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      if (interim && this.textBox) this.textBox.value = interim;
    };

    this.speechRecognizer.onerror = (e) => {
      console.warn('SpeechRecognition error:', e.error);
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
    };

    this.speechRecognizer.onend = () => {
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
    };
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
      } else if (this.speechRecognizer) {
        this.speechRecognizer.stop();
      }
      this.isListening = false;
      if (this.onMicStateChange) this.onMicStateChange(false);
      return;
    }

    // Start listening
    if (this._hasAndroidBridge()) {
      // Use Android native recognizer
      try {
        window.AndroidSpeech.startListening(this._getLangCode());
        // onAndroidSpeechReady callback will set isListening = true
      } catch (err) {
        console.error('Android bridge start error:', err);
      }
    } else if (this.speechRecognizer) {
      // Web Speech API (browser / desktop)
      try {
        this.speechRecognizer.lang = this._getLangCode();
        this.speechRecognizer.start();
        this.isListening = true;
        if (this.onMicStateChange) this.onMicStateChange(true);
      } catch (err) {
        console.error('Web Speech start error:', err);
      }
    } else {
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
