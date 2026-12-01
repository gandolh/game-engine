import { ToastManager } from "../ui/toast";
import { CitadelAudio } from "../ui/audio";
import { OccupancyBadgeLayer } from "../render/occupancy-badges";
import { toastLiveEl } from "./dom";

export const toasts = new ToastManager(toastLiveEl);

export const citadelAudio = new CitadelAudio();
function unlockCitadelAudioOnce(): void {
  void citadelAudio.unlock();
  window.removeEventListener("pointerdown", unlockCitadelAudioOnce);
  window.removeEventListener("keydown", unlockCitadelAudioOnce);
}
window.addEventListener("pointerdown", unlockCitadelAudioOnce);
window.addEventListener("keydown", unlockCitadelAudioOnce);

export const occupancyBadges = new OccupancyBadgeLayer();
