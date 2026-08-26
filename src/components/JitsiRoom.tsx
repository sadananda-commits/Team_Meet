'use client';

import { useEffect, useRef } from 'react';
import { JitsiMeeting } from '@jitsi/react-sdk';
import type { IJitsiMeetExternalApi } from '@jitsi/react-sdk/lib/types';

interface JitsiRoomProps {
  domain: string;
  roomName: string;
  jwt?: string;
  displayName: string;
  onLeave: () => void;
}

// Every participant gets the same toolbar — screen share ("desktop"),
// chat, raise hand, participants pane, and device settings are all
// available to everyone, since the app has no host/moderator concept.
const TOOLBAR_BUTTONS = [
  'microphone',
  'camera',
  'desktop',
  'chat',
  'raisehand',
  'participants-pane',
  'tileview',
  'settings',
  'select-background',
  'fullscreen',
  'hangup',
];

export function JitsiRoom({ domain, roomName, jwt, displayName, onLeave }: JitsiRoomProps) {
  const apiRef = useRef<IJitsiMeetExternalApi | null>(null);

  // Fires if the user closes the tab or navigates away without clicking
  // "hang up" — makes sure their participant slot is freed either way.
  useEffect(() => {
    const handleUnload = () => onLeave();
    window.addEventListener('pagehide', handleUnload);
    return () => window.removeEventListener('pagehide', handleUnload);
  }, [onLeave]);

  return (
    <div className="h-dvh w-full bg-ink">
      <JitsiMeeting
        domain={domain}
        roomName={roomName}
        jwt={jwt}
        userInfo={{ displayName, email: '' }}
        configOverwrite={{
          prejoinPageEnabled: true, // device test/preview before entering
          disableModeratorIndicator: true, // no host/moderator concept in this app
          toolbarButtons: TOOLBAR_BUTTONS,
          startWithAudioMuted: false,
          startWithVideoMuted: false,
          disableDeepLinking: true,
          // Screen sharing stops automatically on toggle-off or on leave —
          // native Jitsi behavior, nothing extra needed here.
        }}
        interfaceConfigOverwrite={{
          MOBILE_APP_PROMO: false,
          SHOW_JITSI_WATERMARK: false,
          SHOW_WATERMARK_FOR_GUESTS: false,
        }}
        onApiReady={(api) => {
          apiRef.current = api;
          api.on('videoConferenceLeft', onLeave);
          api.on('readyToClose', onLeave);
        }}
        getIFrameRef={(iframeParent) => {
          iframeParent.style.height = '100%';
          iframeParent.style.width = '100%';
        }}
      />
    </div>
  );
}
