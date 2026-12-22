export interface AvPrefs {
  camId: string;
  micId: string;
  mirrorSelf: boolean;
}

const KEY_CAM = "ririn_av_cam_id";
const KEY_MIC = "ririn_av_mic_id";
const KEY_MIRROR = "ririn_av_mirror";

export function loadAvPrefs(): AvPrefs {
  if (typeof window === "undefined") {
    return { camId: "", micId: "", mirrorSelf: true };
  }
  try {
    return {
      camId: window.localStorage.getItem(KEY_CAM) ?? "",
      micId: window.localStorage.getItem(KEY_MIC) ?? "",
      mirrorSelf: window.localStorage.getItem(KEY_MIRROR) !== "0",
    };
  } catch {
    return { camId: "", micId: "", mirrorSelf: true };
  }
}

export function saveAvPrefs(next: Partial<AvPrefs>): void {
  if (typeof window === "undefined") return;
  try {
    if (next.camId !== undefined) window.localStorage.setItem(KEY_CAM, next.camId);
    if (next.micId !== undefined) window.localStorage.setItem(KEY_MIC, next.micId);
    if (next.mirrorSelf !== undefined) {
      window.localStorage.setItem(KEY_MIRROR, next.mirrorSelf ? "1" : "0");
    }
  } catch {
    // ignore storage errors
  }
}
