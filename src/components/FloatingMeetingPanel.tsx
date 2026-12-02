'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { RosterEntry } from '@/lib/hooks/useParticipantRoster';

// Styled inline (not Tailwind) so the exact same markup renders correctly
// inside a Document Picture-in-Picture window, which starts with no
// stylesheets. Colours follow Jitsi Meet's dark theme.
const C = {
  bg: '#1c2025',
  raised: '#292d33',
  border: '#3b4048',
  text: '#ffffff',
  dim: '#a4b8d1',
  accent: '#3d90e5',
  danger: '#e04c4c',
};

export interface HeaderDragProps {
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => void;
  style: CSSProperties;
}

export interface FloatingMeetingPanelProps {
  mode: 'pip' | 'overlay';
  participants: RosterEntry[];
  speakerId: string | null;
  localMuted: boolean;
  localVideoOff: boolean;
  /** Live capture of the meeting tab; only shown in the PiP window. */
  stream: MediaStream | null;
  minimized: boolean;
  onToggleMinimize: () => void;
  onClose: () => void;
  /** Overlay only: move the panel into a real always-on-top window. */
  onPopOut?: () => void;
  headerProps?: HeaderDragProps;
}

function StreamVideo({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000', display: 'block' }}
    />
  );
}

const iconButton: CSSProperties = {
  width: 24,
  height: 24,
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: C.dim,
  fontSize: 16,
  lineHeight: '24px',
  cursor: 'pointer',
  padding: 0,
};

export function FloatingMeetingPanel(props: FloatingMeetingPanelProps) {
  const { mode, participants, speakerId, localMuted, localVideoOff, stream, minimized } = props;
  const speaker = participants.find((p) => p.id === speakerId);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: C.bg,
        color: C.text,
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: 13,
        height: mode === 'pip' ? '100vh' : 'auto',
        boxSizing: 'border-box',
      }}
    >
      <div
        {...props.headerProps}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 10px',
          background: C.raised,
          borderBottom: minimized ? 'none' : `1px solid ${C.border}`,
          userSelect: 'none',
          ...props.headerProps?.style,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontWeight: 600 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: speaker ? C.accent : C.border,
              flex: 'none',
            }}
          />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {minimized ? (speaker ? `${speaker.name} speaking` : 'Meeting') : 'Meeting'}
          </span>
          <span style={{ color: C.dim, fontWeight: 400, flex: 'none' }}>· {participants.length}</span>
        </div>
        <div style={{ display: 'flex', gap: 2, flex: 'none' }}>
          {props.onPopOut && (
            <button type="button" aria-label="Pop out over other tabs" title="Pop out over other tabs" style={iconButton} onClick={props.onPopOut}>
              ⧉
            </button>
          )}
          <button
            type="button"
            aria-label={minimized ? 'Expand' : 'Minimize'}
            title={minimized ? 'Expand' : 'Minimize'}
            style={iconButton}
            onClick={props.onToggleMinimize}
          >
            {minimized ? '▢' : '–'}
          </button>
          <button type="button" aria-label="Close floating view" title="Close (keeps your screen share running)" style={iconButton} onClick={props.onClose}>
            ×
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {mode === 'pip' && (
            <div style={{ aspectRatio: '16 / 9', background: '#000', flex: 'none', position: 'relative' }}>
              {stream ? (
                <StreamVideo stream={stream} />
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 12,
                    textAlign: 'center',
                    color: C.dim,
                    fontSize: 12,
                  }}
                >
                  Turn on “Video preview” in the meeting tab to see participant video here.
                </div>
              )}
            </div>
          )}

          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 6,
              overflowY: 'auto',
              flex: 1,
              maxHeight: mode === 'overlay' ? 260 : undefined,
            }}
          >
            {participants.length === 0 && <li style={{ padding: 10, color: C.dim }}>No one else is here yet.</li>}
            {participants.map((p) => {
              const speaking = p.id === speakerId;
              return (
                <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 8 }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: C.raised,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 600,
                      flex: 'none',
                      boxShadow: speaking ? `0 0 0 2px ${C.accent}` : `0 0 0 1px ${C.border}`,
                    }}
                  >
                    {(p.name.trim()[0] ?? '?').toUpperCase()}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name}
                    {p.isLocal && <span style={{ color: C.dim }}> (you)</span>}
                  </span>
                  {speaking && <span style={{ color: C.accent, fontSize: 11, flex: 'none' }}>speaking</span>}
                  {p.isLocal && localMuted && <span style={{ color: C.danger, fontSize: 11, flex: 'none' }}>muted</span>}
                  {p.isLocal && localVideoOff && <span style={{ color: C.dim, fontSize: 11, flex: 'none' }}>cam off</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** Pointer-based dragging; anchored top-right until first moved. */
function useDrag() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  const handleProps: HeaderDragProps = {
    onPointerDown: (e) => {
      if ((e.target as HTMLElement).closest('button') || !frameRef.current) return;
      const rect = frameRef.current.getBoundingClientRect();
      startRef.current = { px: e.clientX, py: e.clientY, ox: rect.left, oy: rect.top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      const s = startRef.current;
      const f = frameRef.current;
      if (!s || !f) return;
      const x = Math.min(Math.max(0, s.ox + e.clientX - s.px), window.innerWidth - f.offsetWidth);
      const y = Math.min(Math.max(0, s.oy + e.clientY - s.py), window.innerHeight - f.offsetHeight);
      setPos({ x, y });
    },
    onPointerUp: (e) => {
      startRef.current = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    },
    style: { cursor: 'grab', touchAction: 'none' },
  };

  return { pos, frameRef, handleProps };
}

/** The in-page fallback: a draggable floating box above the Jitsi iframe. */
export function FloatingOverlayFrame(props: Omit<FloatingMeetingPanelProps, 'mode' | 'headerProps' | 'stream'>) {
  const drag = useDrag();
  return (
    <div
      ref={drag.frameRef}
      style={{
        position: 'fixed',
        zIndex: 2147483000,
        width: 300,
        ...(drag.pos ? { left: drag.pos.x, top: drag.pos.y } : { top: 16, right: 16 }),
        borderRadius: 12,
        overflow: 'hidden',
        border: `1px solid ${C.border}`,
        boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
      }}
    >
      <FloatingMeetingPanel {...props} mode="overlay" stream={null} headerProps={drag.handleProps} />
    </div>
  );
}
