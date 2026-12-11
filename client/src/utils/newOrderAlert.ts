// Avisos de orden nueva en el panel: sonido corto (se puede apagar) y contador
// en el título de la pestaña mientras no se está mirando.

const soundKey = "entre-hojas:sonido-ordenes";
let audio: AudioContext | null = null;

export const isOrderSoundOn = () => localStorage.getItem(soundKey) !== "off";

/** Se llama desde un click: además de guardar la preferencia, habilita el audio del navegador. */
export function setOrderSound(on: boolean) {
  localStorage.setItem(soundKey, on ? "on" : "off");
  if (on) void getAudio()?.resume();
}

function getAudio() {
  if (!audio && typeof AudioContext !== "undefined") audio = new AudioContext();
  return audio;
}

/** Dos notas cortas. Si el navegador todavía no habilitó el audio (falta un click), no suena y listo. */
export function playOrderChime() {
  if (!isOrderSoundOn()) return;
  const context = getAudio();
  if (!context || context.state !== "running") return;
  [880, 1320].forEach((frequency, index) => {
    const start = context.currentTime + index * 0.18;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  });
}

let unseen = 0;
let baseTitle = "";

/** Suma una orden al contador del título, solo si la pestaña no está a la vista. */
export function countUnseenOrder() {
  if (document.visibilityState === "visible") return;
  if (unseen === 0) baseTitle = document.title;
  unseen += 1;
  document.title = `(${unseen}) ${baseTitle}`;
}

if (typeof document !== "undefined") {
  // El navegador solo deja sonar audio después de una interacción: el primer
  // click o toque en el panel lo habilita.
  document.addEventListener(
    "pointerdown",
    () => {
      if (isOrderSoundOn()) void getAudio()?.resume();
    },
    { once: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || unseen === 0) return;
    unseen = 0;
    document.title = baseTitle;
  });
}
