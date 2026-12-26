/**
 * Professional interaction sounds (owner 2026-12-27), synthesized with
 * WebAudio — no audio files, no network. Subtle two-note cues only for
 * moments worth hearing: sent/received/reply/alert. Mute lives in
 * localStorage ("nx-sounds-muted") and is toggled in Settings; default on
 * but quiet. Browsers require a user gesture before audio: play() resumes
 * the context and silently no-ops if still blocked.
 */
export type SoundKind = "sent" | "received" | "reply" | "success" | "alert" | "info";

const NOTES: Record<SoundKind, [number, number]> = {
  sent: [660, 880],      // rising — message left
  received: [880, 660],  // falling — something arrived
  reply: [740, 988],     // brighter rise — a customer replied
  success: [587, 880],
  alert: [440, 349],     // low fall — needs attention, not a siren
  info: [620, 620],
};

export function soundsMuted(): boolean {
  try { return localStorage.getItem("nx-sounds-muted") === "1"; } catch { return false; }
}
export function setSoundsMuted(muted: boolean) {
  try { localStorage.setItem("nx-sounds-muted", muted ? "1" : "0"); } catch { /* private mode */ }
}

let ctx: AudioContext | null = null;
export function playSound(kind: SoundKind) {
  if (typeof window === "undefined" || soundsMuted()) return;
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    const [a, b] = NOTES[kind];
    const t0 = ctx.currentTime;
    [a, b].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = t0 + i * 0.09;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  } catch { /* audio unavailable — never break the action */ }
}

/** Map a flash toast to its cue: wording decides sent/received/reply. */
export function soundForFlash(type: "success" | "error" | "info", message: string): SoundKind {
  if (type === "error") return "alert";
  if (/ردّ وارد|رد وارد|وصل رد/.test(message)) return "reply";
  if (/أُرسل|أرسلت|تم الإرسال|خرجت/.test(message)) return "sent";
  if (/استُلم|وصل|وارد/.test(message)) return "received";
  return type === "success" ? "success" : "info";
}
