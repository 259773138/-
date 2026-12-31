/**
 * 极轻的氛围声与交互音效，全部由 Web Audio 实时合成，不加载任何音频文件。
 * 声音强制常开：一进页面就创建 AudioContext，不接受任何关闭请求；
 * 浏览器若拦截自动播放，则在用户第一次触碰页面的瞬间自动解锁。
 */
export type SoundName =
  | "tear"
  | "lantern"
  | "shake"
  | "stamp"
  | "bell"
  | "spark"
  | "accept"
  | "midnight"
  | "secret"
  | "launch"
  | "boom"
  | "bigboom"
  | "finale";

type ToneOptions = {
  delay?: number;
  dur?: number;
  gain?: number;
  type?: OscillatorType;
  pan?: number;
  glideTo?: number;
};

type NoiseOptions = {
  delay?: number;
  dur: number;
  freq: number;
  gain: number;
  q?: number;
  type?: BiquadFilterType;
  sweepTo?: number;
};

const MASTER_LEVEL = 0.55;
/** 0.02 秒静音 WAV：iOS/部分浏览器要靠静音 <audio>  autoplay 才肯解锁 Web Audio */
const SILENT_WAV =
  "data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private padSources: AudioScheduledSourceNode[] = [];
  private chimeTimer: number | null = null;
  private enabled = false;
  private forced = false;
  private announced = false;
  private pending: SoundName[] = [];
  private pollTimer: number | null = null;
  private silentEl: HTMLAudioElement | null = null;

  isEnabled(): boolean {
    return this.enabled;
  }

  /** 音频环境是否真的在出声（未被浏览器自动播放策略挂起） */
  isRunning(): boolean {
    return this.ctx?.state === "running";
  }

  private getContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;
      // 密集烟花齐射时用压缩器兜底，音量拉得响也不削波
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    } catch {
      this.ctx = null;
      this.master = null;
    }
    return this.ctx;
  }

  /** 强制常开：关闭请求一律忽略，只保留开启语义。 */
  async setEnabled(on: boolean): Promise<void> {
    if (!on) return;
    this.forceEnable();
  }

  /** 一进页面就调用：开启氛围声与音效，并挂好自动解锁监听 */
  forceEnable(): void {
    if (this.forced) {
      this.ensureRunning();
      return;
    }
    this.forced = true;
    this.enabled = true;

    const ctx = this.getContext();
    if (!ctx || !this.master) return;
    this.rampMaster(0.3);
    this.startPad();
    this.scheduleChimes(3200);
    this.installUnlock();
    this.startSilentAudio();
    this.ensureRunning();
    // 某些浏览器让 resume() 处于 pending，轮询直到真正 running
    this.pollTimer = window.setInterval(() => {
      if (ctx.state === "running") {
        this.announce();
        if (this.pollTimer !== null) {
          window.clearInterval(this.pollTimer);
          this.pollTimer = null;
        }
      } else {
        void ctx.resume().catch(() => undefined);
      }
    }, 600);
  }

  private rampMaster(seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(MASTER_LEVEL, t + seconds);
  }

  /** 静音 <audio> 自动播放是 iOS 上解锁音频会话的经典做法 */
  private startSilentAudio(): void {
    if (this.silentEl || typeof document === "undefined") return;
    try {
      const el = document.createElement("audio");
      el.setAttribute("playsinline", "");
      el.muted = true;
      el.autoplay = true;
      el.loop = true;
      el.src = SILENT_WAV;
      document.body.appendChild(el);
      void el
        .play()
        .then(() => this.ensureRunning())
        .catch(() => undefined);
      this.silentEl = el;
    } catch {
      /* 不支持就靠手势解锁 */
    }
  }

  /** 排队：浏览器挂起期间错过的烟花音效，解锁后补播，不让第一朵哑掉 */
  private queue(name: SoundName): void {
    if (name !== "bigboom" && name !== "boom" && name !== "midnight" && name !== "finale" && name !== "launch") return;
    if (this.announced) return;
    if (this.pending.length >= 5) this.pending.shift();
    this.pending.push(name);
  }

  private ensureRunning(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === "running") {
      this.announce();
      return;
    }
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") this.announce();
      })
      .catch(() => undefined);
  }

  /** 解锁成功后：补齐音量、补播队列，并通知页面可以重放完整演出了 */
  private announce(): void {
    if (this.announced) return;
    this.announced = true;
    this.rampMaster(0.2);
    if (this.padSources.length === 0) this.startPad();
    const queued = this.pending.filter((n) => n !== "launch").slice(0, 2);
    this.pending = [];
    queued.forEach((name, i) => {
      window.setTimeout(() => this.play(name), 80 + i * 260);
    });
    window.dispatchEvent(new Event("sound-unlocked"));
  }

  /**
   * 浏览器的自动播放策略会让 AudioContext 处于 suspended。
   * 任何一次用户交互都立刻 resume，并补齐音量、底噪与错过的音效。
   */
  private installUnlock(): void {
    if (typeof window === "undefined") return;
    const unlock = () => this.ensureRunning();
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    for (const type of ["pointerdown", "touchstart", "mousedown", "click", "keydown", "wheel", "scroll"]) {
      window.addEventListener(type, unlock, opts);
    }
    document.addEventListener("visibilitychange", unlock);
  }

  /** 一声很长的暖色底噪和弦：D 大调叠加，音量极低 */
  private startPad(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.padSources.length > 0) return;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    filter.Q.value = 0.4;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.0001;
    filter.connect(padGain);
    padGain.connect(master);

    const voices: Array<{
      freq: number;
      type: OscillatorType;
      gain: number;
      detune?: number;
    }> = [
      { freq: 73.42, type: "sine", gain: 0.5 },
      { freq: 110, type: "sine", gain: 0.3 },
      { freq: 185, type: "triangle", gain: 0.12 },
      { freq: 277.18, type: "sine", gain: 0.07, detune: 6 },
    ];

    const sources: AudioScheduledSourceNode[] = [];

    for (const voice of voices) {
      const osc = ctx.createOscillator();
      osc.type = voice.type;
      osc.frequency.value = voice.freq;
      if (voice.detune) osc.detune.value = voice.detune;
      const gain = ctx.createGain();
      gain.gain.value = voice.gain;
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      sources.push(osc);
    }

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    sources.push(lfo);

    const t = ctx.currentTime;
    padGain.gain.setValueAtTime(0.0001, t);
    padGain.gain.linearRampToValueAtTime(0.55, t + 4);

    this.padSources = sources;
  }

  private scheduleChimes(delay: number): void {
    if (this.chimeTimer !== null) window.clearTimeout(this.chimeTimer);
    this.chimeTimer = window.setTimeout(() => {
      this.chimeTimer = null;
      if (!this.enabled) return;
      this.ambientChime();
      this.scheduleChimes(3800 + Math.random() * 4400);
    }, delay);
  }

  private ambientChime(): void {
    const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    const pan = Math.random() * 1.4 - 0.7;
    this.tone(freq, { dur: 4.2, gain: 0.045, pan });
    this.tone(freq * 2, { delay: 0.02, dur: 2.4, gain: 0.011, pan });
  }

  private tone(freq: number, opts: ToneOptions = {}): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;

    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 1.5;
    const peak = Math.max(0.0002, opts.gain ?? 0.05);

    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.glideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.glideTo),
        t0 + dur * 0.8
      );
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    let out: AudioNode = gain;

    if (opts.pan !== undefined && typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      gain.connect(panner);
      out = panner;
    }

    out.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
        out.disconnect();
      } catch {
        /* 忽略 */
      }
    };
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private noiseBurst(opts: NoiseOptions): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;

    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.02, opts.dur);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? "bandpass";
    filter.Q.value = opts.q ?? 1;
    filter.frequency.setValueAtTime(opts.freq, t0);
    if (opts.sweepTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.sweepTo),
        t0 + dur * 0.8
      );
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, opts.gain),
      t0 + Math.max(0.008, dur * 0.18)
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.04);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        /* 忽略 */
      }
    };
  }

  play(name: SoundName): void {
    if (!this.enabled) return;
    const ctx = this.ctx;
    if (!ctx) return;
    // 被浏览器挂起时不堆叠音效节点，先排队，解锁后补播
    if (ctx.state !== "running") {
      this.queue(name);
      this.ensureRunning();
      return;
    }

    switch (name) {
      case "tear": {
        this.noiseBurst({ dur: 0.62, freq: 480, sweepTo: 2600, gain: 0.085, q: 0.8 });
        this.tone(880, { delay: 0.3, dur: 2.2, gain: 0.028 });
        break;
      }
      case "lantern": {
        this.tone(659.25, { dur: 2.4, gain: 0.05 });
        this.tone(987.77, { delay: 0.16, dur: 2.2, gain: 0.035 });
        this.tone(1318.51, { delay: 0.32, dur: 2.0, gain: 0.022 });
        break;
      }
      case "shake": {
        for (let i = 0; i < 5; i += 1) {
          this.noiseBurst({
            delay: i * 0.095,
            dur: 0.05,
            freq: 760 + Math.random() * 520,
            gain: 0.045,
            q: 3.2,
          });
        }
        this.tone(146.83, { dur: 0.6, gain: 0.03, type: "triangle" });
        break;
      }
      case "stamp": {
        this.tone(110, { dur: 0.5, gain: 0.24, type: "sine", glideTo: 44 });
        this.noiseBurst({ dur: 0.16, freq: 480, gain: 0.12, q: 0.7, type: "lowpass" });
        this.tone(739.99, { delay: 0.14, dur: 2.6, gain: 0.036 });
        break;
      }
      case "bell": {
        this.tone(739.99, { dur: 3.6, gain: 0.05, pan: 0.2 });
        this.tone(1108.73, { delay: 0.05, dur: 2.4, gain: 0.018, pan: -0.1 });
        break;
      }
      case "spark": {
        this.tone(1567.98, { dur: 0.8, gain: 0.02 });
        this.tone(2093, { delay: 0.05, dur: 0.55, gain: 0.01 });
        break;
      }
      case "accept": {
        [739.99, 880, 1108.73].forEach((freq, i) => {
          this.tone(freq, { delay: i * 0.11, dur: 1.9, gain: 0.038 });
        });
        break;
      }
      case "midnight": {
        this.tone(73.42, { dur: 7, gain: 0.16 });
        this.tone(146.83, { dur: 5, gain: 0.06 });
        [587.33, 739.99, 880, 1108.73, 1318.51].forEach((freq, i) => {
          this.tone(freq, { delay: 0.55 + i * 0.2, dur: 4, gain: 0.045 });
        });
        break;
      }
      case "secret": {
        // 一声很轻的上行五音，像星屑被慢慢吸起来
        [587.33, 659.25, 880, 987.77, 1174.66].forEach((freq, i) => {
          this.tone(freq, { delay: i * 0.19, dur: 3.2, gain: 0.042, pan: i % 2 ? 0.28 : -0.28 });
          this.tone(freq * 2, { delay: i * 0.19 + 0.03, dur: 1.8, gain: 0.012 });
        });
        this.noiseBurst({ dur: 1.6, freq: 320, sweepTo: 3200, gain: 0.03, q: 0.7 });
        this.tone(146.83, { dur: 5.2, gain: 0.05, type: "sine" });
        break;
      }
      case "launch": {
        // 火箭升空的 whoosh：上扫噪声 + 一段滑音
        this.noiseBurst({ dur: 0.58, freq: 900, sweepTo: 4600, gain: 0.11, q: 0.7 });
        this.tone(420, { dur: 0.52, gain: 0.07, type: "triangle", glideTo: 1450 });
        break;
      }
      case "boom": {
        // 中频「啪」+ 短促下坠 + 碎裂高频：手机小喇叭也听得见
        this.noiseBurst({ dur: 0.14, freq: 1500, sweepTo: 500, gain: 0.3, q: 0.7 });
        this.tone(210, { dur: 0.85, gain: 0.3, type: "triangle", glideTo: 95 });
        this.tone(320, { delay: 0.02, dur: 0.5, gain: 0.12, type: "sine", glideTo: 140 });
        this.noiseBurst({ dur: 0.85, freq: 2600, gain: 0.1, q: 0.7 });
        this.noiseBurst({ dur: 0.6, freq: 600, sweepTo: 160, gain: 0.14, q: 0.6, type: "lowpass" });
        break;
      }
      case "bigboom": {
        this.noiseBurst({ dur: 0.22, freq: 1900, sweepTo: 420, gain: 0.42, q: 0.65 });
        this.tone(190, { dur: 2.2, gain: 0.44, type: "triangle", glideTo: 70 });
        this.tone(285, { delay: 0.02, dur: 1.4, gain: 0.2, type: "sine", glideTo: 110 });
        this.noiseBurst({ dur: 1.5, freq: 900, sweepTo: 180, gain: 0.28, q: 0.6, type: "lowpass" });
        this.noiseBurst({ dur: 1.8, freq: 3400, gain: 0.14, q: 0.7 });
        [587.33, 739.99, 880, 1108.73, 1318.51].forEach((freq, i) => {
          this.tone(freq, { delay: 0.18 + i * 0.13, dur: 3.6, gain: 0.09, pan: i % 2 ? 0.3 : -0.3 });
        });
        break;
      }
      case "finale": {
        this.tone(220, { dur: 5.5, gain: 0.26, type: "triangle" });
        [587.33, 739.99, 880, 1174.66, 1479.98].forEach((freq, i) => {
          this.tone(freq, { delay: i * 0.1, dur: 4.6, gain: 0.09, pan: i % 2 ? 0.35 : -0.35 });
        });
        for (let i = 0; i < 14; i += 1) {
          this.noiseBurst({
            delay: i * 0.16,
            dur: 0.16,
            freq: 1100 + Math.random() * 2400,
            gain: 0.16,
            q: 0.9,
          });
        }
        break;
      }
      default:
        break;
    }
  }
}

export const sound = new SoundEngine();
