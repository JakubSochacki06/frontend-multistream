'use client';

import { useEffect, useRef, useState } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { useBroadcaster } from '@/hooks/useBroadcaster';

export default function BroadcasterPage() {
    const { socket, isConnected } = useSocket();
    const {
        isBroadcasting,
        viewerCount,
        streams,
        startBroadcasting,
        stopBroadcasting
    } = useBroadcaster(socket);

    const video1Ref = useRef(null);
    const video2Ref = useRef(null);
    const [viewerUrl, setViewerUrl] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setViewerUrl(window.location.origin);
        }
    }, []);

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
                <h1>🎥 Multi-Monitor Broadcaster</h1>
                <div className="status-bar">
                    <div className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}>
                        <span className="dot"></span>
                        <span className="text">{isConnected ? 'Connected' : 'Disconnected'}</span>
                    </div>
                    <div className="viewer-count">
                        <span className="icon">👁️</span>
                        <span>{viewerCount}</span> viewers
                    </div>
                </div>
            </header>

            <div className="control-panel">
                <button
                    onClick={startBroadcasting}
                    disabled={isBroadcasting}
                    className="btn btn-primary"
                >
                    <span className="btn-icon">▶️</span>
                    Start Broadcasting
                </button>
                <button
                    onClick={stopBroadcasting}
                    disabled={!isBroadcasting}
                    className="btn btn-danger"
                >
                    <span className="btn-icon">⏹️</span>
                    Stop Broadcasting
                </button>
            </div>

            <div className="streams-container">
                <div className="stream-card">
                    <div className="stream-header">
                        <h3>Monitor 1</h3>
                        <span className={`stream-status ${streams.monitor1 ? 'active' : ''}`}>
                            {streams.monitor1 ? 'Streaming' : 'Not streaming'}
                        </span>
                    </div>
                    <div className="video-wrapper">
                        <video
                            ref={video1Ref}
                            autoPlay
                            muted
                            playsInline
                        />
                        {!streams.monitor1 && (
                            <div className="video-overlay">
                                <p>Click "Start Broadcasting" to capture Monitor 1</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="stream-card">
                    <div className="stream-header">
                        <h3>Monitor 2</h3>
                        <span className={`stream-status ${streams.monitor2 ? 'active' : ''}`}>
                            {streams.monitor2 ? 'Streaming' : 'Not streaming'}
                        </span>
                    </div>
                    <div className="video-wrapper">
                        <video
                            ref={video2Ref}
                            autoPlay
                            muted
                            playsInline
                        />
                        {!streams.monitor2 && (
                            <div className="video-overlay">
                                <p>Click "Start Broadcasting" to capture Monitor 2</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="info-panel">
                <h3>📋 Instructions</h3>
                <ol>
                    <li>Click <strong>"Start Broadcasting"</strong></li>
                    <li>Select your first monitor when prompted</li>
                    <li>Select your second monitor when prompted again</li>
                    <li>Share the viewer URL with your audience: <code>{viewerUrl}</code></li>
                </ol>
            </div>
        </div>
    );
}
