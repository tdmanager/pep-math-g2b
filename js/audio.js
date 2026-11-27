/**
 * 二年级下册数学 · 智能数学算式口语化朗读与童趣合成音效引擎
 * - 自动将数学符号（÷ × + - = < > ……）转换为自然童趣中文口语（除以、乘、等于、余……）
 * - 优先使用有道 HTTPS 中文语音流解锁移动端/微信外放，离线自动无缝降级到修复版 Web Speech API
 * - Web Audio API 零延迟合成清脆戳泡泡、连击加分与闯关胜利音效
 */
(function (root) {
  'use strict';

  /**
   * 将包含数学算式符号的文本转为标准自然中文朗读词句
   * @param {string} text 原始文本
   * @returns {string}
   */
  function normalizeMathSpeech(text) {
    return String(text || '')
      .replace(/……|\.{3,}/g, ' 余 ')
      .replace(/÷/g, ' 除以 ')
      .replace(/×/g, ' 乘 ')
      .replace(/\+/g, ' 加 ')
      .replace(/=/g, ' 等于 ')
      .replace(/</g, ' 小于 ')
      .replace(/>/g, ' 大于 ')
      .replace(/\b1\s*kg\b/gi, '1千克')
      .replace(/\b(\d+)\s*kg\b/gi, '$1千克')
      .replace(/\b(\d+)\s*g\b/gi, '$1克')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 构造 HTTPS 在线语音地址（兼容微信内置浏览器与安卓/iOS 移动端）
   * @param {string} cleanText 清洗后的中文文本
   * @returns {string}
   */
  function buildVoiceUrl(cleanText) {
    const t = String(cleanText || '').trim();
    if (!t) return '';
    return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(t)}&le=zh`;
  }

  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.rate = 0.94;
      this.audioCtx = null;
      this.voices = [];
      this.player = null;
      this.playToken = 0;
      this.unlocked = false;

      this._initVoices();
      this._initPlayer();
      this._bindUnlockGesture();
    }

    _initVoices() {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const load = () => {
        try {
          this.voices = window.speechSynthesis.getVoices() || [];
        } catch (e) {
          this.voices = [];
        }
      };
      load();
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = load;
      }
    }

    _initPlayer() {
      if (typeof Audio === 'undefined') return;
      try {
        this.player = new Audio();
        this.player.preload = 'auto';
      } catch (e) {
        this.player = null;
      }
    }

    _bindUnlockGesture() {
      if (typeof document === 'undefined') return;
      const unlock = () => {
        if (this.unlocked) return;
        this.unlocked = true;
        this._ensureAudioCtx();
        try {
          if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
          }
          if (this.player) {
            this.player.muted = true;
            const p = this.player.play();
            if (p && typeof p.then === 'function') {
              p.then(() => {
                this.player.pause();
                this.player.muted = false;
              }).catch(() => {
                this.player.muted = false;
              });
            } else {
              this.player.muted = false;
            }
          }
        } catch (e) {}
      };
      ['touchstart', 'pointerdown', 'click'].forEach((evt) => {
        document.addEventListener(evt, unlock, { capture: true, passive: true });
      });
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (!this.enabled) {
        this.stopSpeak();
      }
    }

    isSpeechSupported() {
      return typeof window !== 'undefined' && 'speechSynthesis' in window;
    }

    stopSpeak() {
      this.playToken++;
      if (this.player) {
        try {
          this.player.pause();
        } catch (e) {}
      }
      if (this.isSpeechSupported()) {
        try {
          window.speechSynthesis.cancel();
        } catch (e) {}
      }
    }

    _pickChineseVoice() {
      if (!this.voices.length && this.isSpeechSupported()) {
        try {
          this.voices = window.speechSynthesis.getVoices() || [];
        } catch (e) {
          this.voices = [];
        }
      }
      if (!this.voices.length) return null;

      const zhVoices = this.voices.filter(
        (v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('zh')
      );
      const preferred = ['xiaoxiao', 'yunxi', 'ting-ting', 'tingting', 'meijia', 'natural', 'google'];
      const cnMainland = zhVoices.filter((v) =>
        v.lang.toLowerCase().replace('_', '-').includes('cn')
      );
      const pool = cnMainland.length ? cnMainland : zhVoices;

      const best = pool.find((v) =>
        preferred.some((kw) => v.name.toLowerCase().includes(kw))
      );
      return best || pool[0] || null;
    }

    _speakByWebSpeech(clean, token) {
      if (!this.isSpeechSupported() || token !== this.playToken) return false;
      try {
        const synth = window.speechSynthesis;
        const run = () => {
          if (token !== this.playToken) return;
          const utter = new SpeechSynthesisUtterance(clean);
          const voice = this._pickChineseVoice();
          if (voice) {
            utter.voice = voice;
            utter.lang = voice.lang;
          } else {
            utter.lang = 'zh-CN';
          }
          utter.rate = this.rate;
          utter.pitch = 1.04;
          utter.volume = 1;
          synth.speak(utter);
        };

        if (synth.speaking || synth.pending) {
          synth.cancel();
          setTimeout(run, 55);
        } else {
          run();
        }
        return true;
      } catch (e) {
        return false;
      }
    }

    /** 朗读数学口诀、题目与解析（优先 Web Speech 自然流畅中文，失败或不支持时自动走 HTTPS MP3 兜底） */
    speak(text, { force = false } = {}) {
      if (!force && !this.enabled) return false;
      const clean = normalizeMathSpeech(text);
      if (!clean) return false;

      const token = ++this.playToken;

      if (this.isSpeechSupported()) {
        const ok = this._speakByWebSpeech(clean, token);
        if (ok) return true;
      }

      if (this.player && clean.length <= 120) {
        try {
          this.player.pause();
          this.player.src = buildVoiceUrl(clean);
          this.player.playbackRate = 1.0;
          const p = this.player.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    }

    _ensureAudioCtx() {
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!this.audioCtx) {
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }

    _tone(freq, duration, startOffset = 0, type = 'sine', gainVal = 0.12) {
      if (!this.enabled) return;
      const ctx = this._ensureAudioCtx();
      if (!ctx) return;

      const startAt = () => {
        const now = ctx.currentTime + startOffset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(startAt).catch(() => {});
      } else {
        startAt();
      }
    }

    playClick() {
      this._tone(622.25, 0.06, 0, 'triangle', 0.08);
    }

    playPop() {
      this._tone(540, 0.05, 0, 'sine', 0.11);
      this._tone(920, 0.08, 0.03, 'triangle', 0.13);
    }

    playCorrect(combo = 1) {
      const shift = Math.min(Math.max(0, combo - 1), 6) * 28;
      this._tone(523.25 + shift, 0.1, 0, 'triangle', 0.12);
      this._tone(659.25 + shift, 0.1, 0.07, 'triangle', 0.12);
      this._tone(783.99 + shift, 0.2, 0.14, 'triangle', 0.14);
    }

    playWrong() {
      this._tone(300, 0.12, 0, 'sine', 0.09);
      this._tone(245, 0.18, 0.1, 'sine', 0.09);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this._tone(f, idx === 3 ? 0.36 : 0.11, idx * 0.09, 'triangle', 0.14);
      });
    }
  }

  const AudioModule = {
    SoundEngine,
    normalizeMathSpeech,
    buildVoiceUrl
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioModule;
  } else {
    root.MathAudio = AudioModule;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
