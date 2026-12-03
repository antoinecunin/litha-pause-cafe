import type { Layer } from "./drinks";

/**
 * Ambiance sonore facultative (attribut `sound`), fabriquée par Web Audio : aucun fichier à charger.
 * Deux sources continues (bruit filtré pour l'écoulement, bourdonnement pour la pompe) et des sons
 * ponctuels. Comme dans un vrai verre, l'écoulement devient plus aigu à mesure que le niveau monte.
 */
export interface CoffeeSound {
  /** Ce qui coule (`null` : plus rien) et le niveau du verre (0-1). Appelable à chaque image. */
  pour(kind: Layer["kind"] | null, level: number): void;
  grind(): void;
  plop(): void;
  ready(): void;
  spill(): void;
  stop(): void;
}

/** Par liquide : fréquence du filtre, hausse verre plein, volume du filet, volume de la pompe. */
const POUR: Record<Layer["kind"], readonly [number, number, number, number]> = {
  coffee: [520, 700, 0.5, 0.16],
  crema: [700, 700, 0.35, 0.16],
  chocolate: [420, 600, 0.5, 0.12],
  milk: [800, 900, 0.4, 0.05],
  foam: [3600, 1500, 0.22, 0.03],
};
const VOLUME = 0.5;

/** Démarre le moteur audio ; `undefined` si le navigateur n'en a pas. */
export function startSound(): CoffeeSound | undefined {
  if (typeof AudioContext === "undefined") return undefined;
  const ctx = new AudioContext();
  const master = new GainNode(ctx, { gain: VOLUME });
  master.connect(ctx.destination);

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const noise = (type: BiquadFilterType, frequency: number) => {
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    const filter = new BiquadFilterNode(ctx, { type, frequency, Q: 1.2 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { source, filter, gain: gain.gain };
  };
  const tone = (type: OscillatorType, frequency: number) => {
    const source = new OscillatorNode(ctx, { type, frequency });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(gain).connect(master);
    source.start();
    return { source, gain: gain.gain };
  };
  /** Attaque brève puis extinction, et arrêt de la source. */
  const hit = (
    { source, gain }: { source: AudioScheduledSourceNode; gain: AudioParam },
    volume: number,
    seconds: number,
    delay = 0,
  ) => {
    const t = ctx.currentTime + delay;
    gain.setValueAtTime(0, t);
    gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.stop(t + seconds);
  };

  const flow = noise("bandpass", 500);
  const pump = tone("triangle", 100);

  // onglet en arrière-plan : le café ne coule pas dans le vide
  const onVisibility = () => void (document.hidden ? ctx.suspend() : ctx.resume());
  document.addEventListener("visibilitychange", onVisibility);

  let last = "";
  return {
    pour(kind, level) {
      const key = `${kind}${Math.round(level * 40)}`;
      if (key === last) return;
      last = key;
      const [base, rise, volume, hum] = kind ? POUR[kind] : [500, 0, 0, 0];
      const now = ctx.currentTime;
      flow.filter.frequency.setTargetAtTime(base + rise * level, now, 0.1);
      flow.gain.setTargetAtTime(volume, now, 0.1);
      pump.gain.setTargetAtTime(hum, now, 0.1);
    },
    grind() {
      hit(noise("bandpass", 2400), 0.5, 0.9);
      hit(tone("sawtooth", 170), 0.12, 0.9);
    },
    plop() {
      const drop = tone("sine", 300);
      drop.source.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.09);
      hit(drop, 0.5, 0.14);
    },
    ready() {
      hit(tone("sine", 1047), 0.4, 0.9);
      hit(tone("sine", 1568), 0.35, 1.3, 0.16);
    },
    spill() {
      [2300, 3150, 2700].forEach((f, i) => {
        hit(tone("sine", f), 0.25, 0.25, 0.45 + i * 0.13);
      });
      hit(noise("lowpass", 900), 0.9, 1.2, 0.5);
    },
    stop() {
      document.removeEventListener("visibilitychange", onVisibility);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => void ctx.close(), 300);
    },
  };
}
