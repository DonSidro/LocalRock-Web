import { useSyncExternalStore } from 'react';
import { cameraShowsEntry, cameraModelSupport, type CameraModelSupport } from '../../../shared/camera.js';

/*
 * The "Experimental video" preference (the app's AppSettings.videoEnabled), kept in this browser and
 * off by default. Live video connects only with it on, on a model with official remote viewing, in a
 * browser with WebRTC.
 */

const KEY = 'lrw-video';
const listeners = new Set<() => void>();

function read(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function setVideoEnabled(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* not kept */ }
  listeners.forEach((l) => l());
}

export function useVideoEnabled(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => false);
}

export const liveViewSupported = () => typeof RTCPeerConnection !== 'undefined';

/**
 * The Camera tab shows on every model with official remote viewing, with or without the switch.
 * The page then explains the switch and links to Settings. Hiding the tab until the switch is on
 * leaves nothing to discover: the switch sits on the app Settings page, which on phone screens is
 * in the drawer behind the hamburger, and the tab is the only path to the page that explains it.
 */
export const cameraTabShows = (support: CameraModelSupport, webRtc: boolean) => webRtc && cameraShowsEntry(support);

/** Whether the Camera tab shows for this model in this browser. */
export function useCameraTabVisible(model: string | null | undefined): boolean {
  return cameraTabShows(cameraModelSupport(model), liveViewSupported());
}

/** Whether live video can run now: the switch on, WebRTC here, and a model with remote viewing. */
export function useCameraAvailable(model: string | null | undefined): boolean {
  const enabled = useVideoEnabled();
  return enabled && liveViewSupported() && cameraShowsEntry(cameraModelSupport(model));
}
