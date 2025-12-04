'use client';

//xd
import { useEffect, useRef } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { useViewer } from '@/hooks/useViewer';

export default function ViewerPage() {
  const { socket, isConnected } = useSocket();
  const { broadcasterAvailable, streams, connectionStates } = useViewer(socket);

  const video1Ref = useRef<HTMLVideoElement>(null);
  const video2Ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (video1Ref.current && streams.monitor1) {
      video1Ref.current.srcObject = streams.monitor1;
    }
  }, [streams.monitor1]);

  useEffect(() => {
    if (video2Ref.current && streams.monitor2) {
      video2Ref.current.srcObject = streams.monitor2;
    }
  }, [streams.monitor2]);

  return (
    <div className="container">
      <header>
        <h1>🎬 Multi-Monitor Stream</h1>
        <div className="status-bar">
          <div className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}>
            <span className="dot"></span>
            <span className="text">{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
      </header>

      {!broadcasterAvailable && (
        <div className="loading-screen">
          <div className="loading-content">
            <div className="spinner"></div>
            <h2>Waiting for broadcaster...</h2>
            <p>The stream will start automatically when the broadcaster goes live.</p>
          </div>
        </div>
      )}

      <div className={`streams-container ${!broadcasterAvailable ? 'hidden' : ''}`}>
        <div className="stream-card">
          <div className="stream-header">
            <h3>Monitor 1</h3>
            <span className={`stream-quality ${connectionStates.monitor1 === 'connected' ? 'good' :
              connectionStates.monitor1 === 'connecting' ? 'fair' : 'poor'
              }`}>●</span>
          </div>
          <div className="video-wrapper">
            <video
              ref={video1Ref}
              autoPlay
              playsInline
              muted
            />
            {!streams.monitor1 && (
              <div className="video-loading">
                <div className="spinner-small"></div>
              </div>
            )}
          </div>
        </div>

        <div className="stream-card">
          <div className="stream-header">
            <h3>Monitor 2</h3>
            <span className={`stream-quality ${connectionStates.monitor2 === 'connected' ? 'good' :
              connectionStates.monitor2 === 'connecting' ? 'fair' : 'poor'
              }`}>●</span>
          </div>
          <div className="video-wrapper">
            <video
              ref={video2Ref}
              autoPlay
              playsInline
              muted
            />
            {!streams.monitor2 && (
              <div className="video-loading">
                <div className="spinner-small"></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
