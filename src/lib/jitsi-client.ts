/**
 * Jitsi's free public server (meet.jit.si) limits the *embedded* JS/IFrame
 * API to short demo sessions — it's meant to stop products running for
 * free on Jitsi's own infrastructure. That restriction only applies to
 * embedding; opening meet.jit.si as a normal web page has no such limit.
 *
 * When the configured domain is the public server, the meeting room falls
 * back to opening the call in a new tab instead of embedding it (see
 * PublicJitsiFallback). Once you self-host your own Jitsi (see
 * docs/JITSI_DEPLOYMENT.md or docs/FREE_JITSI_HOSTING.md), this returns
 * false and the app goes back to the full in-app embedded experience.
 */
export function isPublicJitsiDemoServer(domain: string): boolean {
  return domain === 'meet.jit.si';
}

/** Builds a meet.jit.si URL with the display name pre-filled in the prejoin screen. */
export function buildPublicJitsiUrl(domain: string, roomName: string, displayName: string): string {
  const hash = `#userInfo.displayName=${encodeURIComponent(JSON.stringify(displayName))}`;
  return `https://${domain}/${encodeURIComponent(roomName)}${hash}`;
}
