import type { Layer } from "./drinks";

/**
 * Ambiance sonore facultative (attribut `sound`), fabriquée par Web Audio : aucun fichier à charger.
 * Le filet est fait de petites bulles sur un fond d'eau très doux, avec l'écho d'une petite pièce.
 * Comme dans un vrai verre, les bulles deviennent plus aiguës à mesure que le niveau monte.
 */
export interface CoffeeSound {
  /** Ce qui coule (`null` : plus rien) et le niveau du verre (0-1). À appeler à chaque image. */
  pour(kind: Layer["kind"] | null, level: number): void;
  /** Le verre se pose sur la machine. */
  place(): void;
  plop(): void;
  ready(): void;
  spill(): void;
  stop(): void;
}

/** Par liquide : bulles par seconde et hauteur. La mousse est plus légère que le café. */
const POUR: Record<Layer["kind"], readonly [number, number]> = {
  coffee: [20, 1],
  crema: [16, 1.1],
  chocolate: [16, 0.85],
  milk: [20, 1.15],
  foam: [12, 1.4],
};
const VOLUME = 0.8;
const WATER = 0.25;

/** Démarre le moteur audio ; `undefined` si le navigateur n'en a pas ou le refuse. */
export function startSound(): CoffeeSound | undefined {
  let ctx: AudioContext | undefined;
  try {
    ctx = new AudioContext();
    return createSound(ctx);
  } catch {
    void ctx?.close();
    return undefined; // le chargement continue sans son
  }
}

function createSound(ctx: AudioContext): CoffeeSound {
  const master = new GainNode(ctx, { gain: VOLUME });
  master.connect(ctx.destination);

  /** Du bruit adouci : chaque échantillon suit le précédent de loin. */
  const softNoise = (seconds: number, softness: number, shape: (position: number) => number) => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let value = 0;
    for (let i = 0; i < samples.length; i++) {
      value += (Math.random() * 2 - 1 - value) * softness;
      samples[i] = value * shape(i / samples.length);
    }
    return buffer;
  };
  const room = new ConvolverNode(ctx, { buffer: softNoise(1.4, 0.25, (x) => (1 - x) ** 4) });
  room.connect(new GainNode(ctx, { gain: 0.5 })).connect(master);

  const water = new AudioBufferSourceNode(ctx, {
    // fondu aux deux bouts : la boucle ne claque pas
    buffer: softNoise(4, 0.005, (x) => 12 * Math.min(1, x * 8, (1 - x) * 8)),
    loop: true,
  });
  const flow = new GainNode(ctx, { gain: 0 });
  water
    .connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 600 }))
    .connect(flow)
    .connect(master);
  water.start();

  /** Une note qui glisse de `from` à `to` et s'éteint. */
  const note = (from: number, to: number, volume: number, seconds: number, delay = 0) => {
    const t = ctx.currentTime + delay;
    try {
      const source = new OscillatorNode(ctx, { frequency: from });
      const gain = new GainNode(ctx, { gain: 0 });
      source.frequency.setValueAtTime(from, t);
      source.frequency.exponentialRampToValueAtTime(to, t + seconds);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      source.connect(gain).connect(master);
      gain.connect(room);
      source.start(t);
      source.stop(t + seconds);
    } catch {
      // une note perdue ne doit pas interrompre la boucle d'animation, donc le chargement
    }
  };
  const bubble = (pitch: number, delay: number) => {
    const from = (320 + Math.random() ** 2 * 700) * pitch;
    note(from, from * 1.3, 0.03 + Math.random() * 0.09, 0.03 + Math.random() * 0.05, delay);
  };

  // onglet en arrière-plan : le café ne coule pas dans le vide ;
  // son bloqué par le navigateur : il démarre au premier clic ou à la première touche
  const wake = () => void (document.hidden ? ctx.suspend() : ctx.resume());
  const wakeOn = ["visibilitychange", "click", "keydown"];
  for (const type of wakeOn) document.addEventListener(type, wake, true);

  let last: Layer["kind"] | null = null;
  let next = 0;
  return {
    pour(kind, level) {
      const now = ctx.currentTime;
      if (kind !== last) flow.gain.setTargetAtTime(kind ? WATER : 0, now, 0.25);
      last = kind;
      if (!kind) return;
      const [rate, pitch] = POUR[kind];
      // on prépare un dixième de seconde d'avance, pour rester régulier si une image tarde
      next = Math.max(next, now);
      while (next < now + 0.1) {
        bubble(pitch * (1 + 0.7 * level), next - now);
        next -= Math.log(1 - Math.random()) / rate;
      }
    },
    place() {
      note(210, 130, 0.5, 0.11);
      note(1480, 1470, 0.035, 0.16);
    },
    plop() {
      note(330, 690, 0.2, 0.13);
    },
    ready() {
      note(523, 523, 0.2, 1.6);
      note(784, 784, 0.18, 1.6, 0.18);
    },
    spill() {
      // le verre bascule, puis se vide
      note(210, 110, 0.45, 0.16, 0.45);
      for (let i = 0; i < 16; i++) bubble(1.2 - i * 0.04, 0.55 + i * 0.05 + Math.random() * 0.04);
    },
    stop() {
      for (const type of wakeOn) document.removeEventListener(type, wake, true);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => void ctx.close(), 300);
    },
  };
}
