'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { JitsiMeeting } from '@jitsi/react-sdk';
import type { IJitsiMeetExternalApi } from '@jitsi/react-sdk/lib/types';
import { useLocalRecording } from '@/lib/hooks/useLocalRecording';
import { useParticipantRoster } from '@/lib/hooks/useParticipantRoster';
import { isDocumentPipSupported, useDocumentPip } from '@/lib/hooks/useDocumentPip';
import { useTabPreview } from '@/lib/hooks/useTabPreview';
import { FloatingMeetingPanel, FloatingOverlayFrame } from '@/components/FloatingMeetingPanel';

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

const PIP_SIZE = { width: 340, height: 440 };
const PIP_MINIMIZED_SIZE = { width: 340, height: 120 };

const controlBase =
  'pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg transition disabled:opacity-60';

export function JitsiRoom({ domain, roomName, jwt, displayName, onLeave }: JitsiRoomProps) {
  const apiRef = useRef<IJitsiMeetExternalApi | null>(null);
  const [api, setApi] = useState<IJitsiMeetExternalApi | null>(null);
  const recording = useLocalRecording(roomName);

  // ── Floating participants window ────────────────────────────────────────
  const roster = useParticipantRoster(api, displayName);
  const preview = useTabPreview();
  const [isSharing, setIsSharing] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const pip = useDocumentPip(() => setPanelOpen(false)); // closing the PiP window dismisses the panel
  const pipSupported = typeof window !== 'undefined' && isDocumentPipSupported();

  // Auto-show when local screen sharing starts; hide when it stops. Opening a
  // Picture-in-Picture window normally needs a click, so this attempt may be
  // blocked — then the in-page overlay shows instead, with a "pop out" button.
  useEffect(() => {
    if (!api) return;
    const onShare = (e: { on?: boolean }) => {
      const on = Boolean(e?.on);
      setIsSharing(on);
      if (on) {
        setPanelOpen(true);
        setMinimized(false);
        void pip.open(PIP_SIZE);
      } else {
        pip.close();
        setPanelOpen(false);
      }
    };
    api.on('screenSharingStatusChanged', onShare);
    return () => {
      api.removeListener('screenSharingStatusChanged', onShare);
    };
  }, [api, pip]);

  // Best effort: Chrome can fire this when you switch tabs while sharing,
  // which is allowed to open Picture-in-Picture without a click.
  useEffect(() => {
    if (!isSharing || !pipSupported || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('enterpictureinpicture' as MediaSessionAction, () => {
        setPanelOpen(true);
        void pip.open(PIP_SIZE);
      });
    } catch {
      /* action not supported in this browser */
    }
    return () => {
      try {
        navigator.mediaSession.setActionHandler('enterpictureinpicture' as MediaSessionAction, null);
      } catch {
        /* ignore */
      }
    };
  }, [isSharing, pipSupported, pip]);

  // Shrink / restore the real PiP window when minimizing.
  useEffect(() => {
    if (!pip.pipWindow) return;
    const size = minimized ? PIP_MINIMIZED_SIZE : PIP_SIZE;
    try {
      pip.pipWindow.resizeTo(size.width, size.height);
    } catch {
      /* resize needs a recent click; the panel still collapses its content */
    }
  }, [minimized, pip.pipWindow]);

  const floatingVisible = panelOpen || Boolean(pip.pipWindow);

  const handleToggleFloating = useCallback(async () => {
    if (floatingVisible) {
      pip.close();
      setPanelOpen(false);
      return;
    }
    setMinimized(false);
    setPanelOpen(true);
    if (pipSupported) await pip.open(PIP_SIZE); // inside a click, so allowed
  }, [floatingVisible, pip, pipSupported]);

  const handlePopOut = useCallback(() => {
    void pip.open(PIP_SIZE);
  }, [pip]);

  const handleCloseFloating = useCallback(() => {
    pip.close();
    setPanelOpen(false);
  }, [pip]);

  // ── Existing behaviour ──────────────────────────────────────────────────
  // Fires if the user closes the tab or navigates away without clicking
  // "hang up" — makes sure their participant slot is freed either way.
  useEffect(() => {
    const handleUnload = () => onLeave();
    window.addEventListener('pagehide', handleUnload);
    return () => window.removeEventListener('pagehide', handleUnload);
  }, [onLeave]);

  // Stop any in-progress recording if the participant leaves the call
  // without explicitly stopping it first.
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

  const panelProps = {
    participants: roster.participants,
    speakerId: roster.speakerId,
    localMuted: roster.localMuted,
    localVideoOff: roster.localVideoOff,
    minimized,
    onToggleMinimize: () => setMinimized((m) => !m),
    onClose: handleCloseFloating,
  };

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
        onApiReady={(readyApi) => {
          apiRef.current = readyApi;
          setApi(readyApi);
          readyApi.on('videoConferenceLeft', onLeave);
          readyApi.on('readyToClose', onLeave);
        }}
        getIFrameRef={(iframeParent) => {
          iframeParent.style.height = '100%';
          iframeParent.style.width = '100%';
        }}
      />

      {/* Floating participants window: a real always-on-top Picture-in-Picture
          window when available, otherwise a draggable in-page overlay. */}
      {pip.pipWindow &&
        createPortal(
          <FloatingMeetingPanel {...panelProps} mode="pip" stream={preview.stream} />,
          pip.pipWindow.document.body,
        )}
      {!pip.pipWindow && panelOpen && (
        <FloatingOverlayFrame {...panelProps} onPopOut={pipSupported ? handlePopOut : undefined} />
      )}

      {/* Our own controls, overlaid on top of the Jitsi iframe (these are not
          native Jitsi toolbar buttons). */}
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
        {preview.error && (
          <div className="pointer-events-none max-w-xs rounded-lg bg-black/80 px-3 py-2 text-xs text-red-200">
            {preview.error}
          </div>
        )}
        {!pipSupported && isSharing && (
          <div className="pointer-events-none max-w-xs rounded-lg bg-black/80 px-3 py-2 text-xs text-slate-200">
            This browser can’t float the panel over other tabs (needs Chrome or Edge). It will only show here.
          </div>
        )}

        {pipSupported && (
          <button
            type="button"
            onClick={() => (preview.stream ? preview.stop() : void preview.start())}
            className={`${controlBase} ${preview.stream ? 'bg-indigo hover:bg-indigo-dim' : 'bg-black/70 hover:bg-black/90'}`}
            title="Shows live participant video in the floating window. You'll be asked to share this tab."
          >
            {preview.stream ? 'Video preview on' : 'Video preview'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleToggleFloating()}
          className={`${controlBase} ${floatingVisible ? 'bg-indigo hover:bg-indigo-dim' : 'bg-black/70 hover:bg-black/90'}`}
          title="Floating participants window that stays visible while you share your screen"
        >
          {floatingVisible ? 'Hide floating view' : 'Show floating view'}
        </button>

        <button
          type="button"
          onClick={handleToggleRecording}
          disabled={isBusy}
          className={`${controlBase} ${isRecording ? 'bg-red-600 hover:bg-red-500' : 'bg-black/70 hover:bg-black/90'}`}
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
