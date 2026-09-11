'use client';

import { useEffect, useRef } from 'react';
import { JitsiMeeting } from '@jitsi/react-sdk';
import type { IJitsiMeetExternalApi } from '@jitsi/react-sdk/lib/types';
import { useLocalRecording } from '@/lib/hooks/useLocalRecording';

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
  const recording = useLocalRecording(roomName);

  // Fires if the user closes the tab or navigates away without clicking
  // "hang up" — makes sure their participant slot is freed either way.
  useEffect(() => {
    const handleUnload = () => onLeave();
    window.addEventListener('pagehide', handleUnload);
    return () => window.removeEventListener('pagehide', handleUnload);
  }, [onLeave]);

  // Stop and discard any in-progress recording if the participant leaves
  // the call without explicitly stopping it first.
  useEffect(() => {
    return () => {
      if (recording.state.status === 'recording') recording.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function notifyRoom(message: string) {
    // Any participant can start a local recording (this app is hostless),
    // which makes a room-wide notice important: everyone should know a
    // composite recording of the call is being made and saved to someone's
    // device, for consent/transparency reasons.
    apiRef.current?.executeCommand('sendChatMessage', message);
  }

  async function handleToggleRecording() {
    if (recording.state.status === 'recording') {
      notifyRoom(`🔴 ${displayName} stopped the local recording.`);
      recording.stop();
    } else if (recording.state.status === 'idle' || recording.state.status === 'error') {
      await recording.start();
      // Announce only after the picker resolves successfully, so a
      // cancelled/denied prompt doesn't send a false "recording" notice.
      notifyRoom(`🔴 ${displayName} started a local recording of this meeting.`);
    }
  }

  const isBusy = recording.state.status === 'requesting' || recording.state.status === 'saving';
  const isRecording = recording.state.status === 'recording';

  return (
    <div className="relative h-dvh w-full bg-ink">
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

      {/* Local recording control — overlaid on top of the Jitsi iframe since
          this is not a native Jitsi toolbar button. */}
      <div className="pointer-events-none absolute bottom-24 right-6 z-10 flex flex-col items-end gap-2">
        {isRecording && (
          <div className="pointer-events-none flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            Recording to your device
          </div>
        )}
        {recording.state.status === 'error' && recording.state.error && (
          <div className="pointer-events-none max-w-xs rounded-lg bg-black/80 px-3 py-2 text-xs text-red-200">
            {recording.state.error}
          </div>
        )}
        <button
          type="button"
          onClick={handleToggleRecording}
          disabled={isBusy}
          className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg transition disabled:opacity-60 ${
            isRecording ? 'bg-red-600 hover:bg-red-500' : 'bg-black/70 hover:bg-black/90'
          }`}
          title="Recording saves a video of this meeting to your own device. It doesn't touch a server."
        >
          <span className={`h-2.5 w-2.5 rounded-full ${isRecording ? 'bg-white' : 'bg-red-500'}`} />
          {isRecording
            ? 'Stop recording'
            : recording.state.status === 'requesting'
              ? 'Starting…'
              : recording.state.status === 'saving'
                ? 'Saving…'
                : 'Record to my device'}
        </button>
      </div>
    </div>
  );
}
