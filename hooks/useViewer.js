import { useState, useEffect, useRef, useCallback } from 'react';

export function useViewer(socket) {
    const [broadcasterAvailable, setBroadcasterAvailable] = useState(false);
    const [streams, setStreams] = useState({ monitor1: null, monitor2: null });
    const [connectionStates, setConnectionStates] = useState({ monitor1: 'disconnected', monitor2: 'disconnected' });

    const peerConnections = useRef({ monitor1: null, monitor2: null });
    const broadcasterId = useRef(null);

    const cleanup = useCallback(() => {
        Object.values(peerConnections.current).forEach(pc => {
            if (pc) pc.close();
        });
        peerConnections.current = { monitor1: null, monitor2: null };
        setStreams({ monitor1: null, monitor2: null });
        setConnectionStates({ monitor1: 'disconnected', monitor2: 'disconnected' });
    }, []);

    const setupStream = useCallback((streamId) => {
        if (peerConnections.current[streamId]) {
            peerConnections.current[streamId].close();
        }

        const pc = new RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        });

        peerConnections.current[streamId] = pc;

        pc.ontrack = (event) => {
            setStreams(prev => ({ ...prev, [streamId]: event.streams[0] }));
        };

        pc.onicecandidate = (event) => {
            if (event.candidate && broadcasterId.current && socket) {
                socket.emit('ice-candidate', {
                    to: broadcasterId.current,
                    candidate: event.candidate,
                    streamId
                });
            }
        };

        pc.onconnectionstatechange = () => {
            setConnectionStates(prev => ({ ...prev, [streamId]: pc.connectionState }));
            if (pc.connectionState === 'failed') {
                setTimeout(() => {
                    if (broadcasterAvailable) {
                        setupStream(streamId);
                        socket?.emit('request-offer', streamId);
                    }
                }, 2000);
            }
        };

        socket?.emit('request-offer', streamId);
    }, [socket, broadcasterAvailable]);

    useEffect(() => {
        if (!socket) return;

        socket.emit('viewer');

        const handleBroadcasterReady = () => {
            setBroadcasterAvailable(true);
            cleanup();
            setTimeout(() => {
                setupStream('monitor1');
                setupStream('monitor2');
            }, 100);
        };

        const handleBroadcasterDisconnected = () => {
            setBroadcasterAvailable(false);
            broadcasterId.current = null;
            cleanup();
        };

        const handleOffer = async ({ from, description, streamId }) => {
            broadcasterId.current = from;
            const pc = peerConnections.current[streamId];

            if (pc) {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(description));
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);

                    socket.emit('answer', {
                        to: from,
                        description: pc.localDescription,
                        streamId
                    });

                    // Process queued candidates
                    if (pc.iceCandidateQueue) {
                        pc.iceCandidateQueue.forEach(async (candidate) => {
                            try {
                                await pc.addIceCandidate(new RTCIceCandidate(candidate));
                            } catch (e) {
                                console.error('Error adding queued ICE candidate:', e);
                            }
                        });
                        pc.iceCandidateQueue = [];
                    }
                } catch (error) {
                    console.error('Error handling offer:', error);
                }
            }
        };

        const handleIceCandidate = ({ candidate, streamId }) => {
            const pc = peerConnections.current[streamId];
            if (pc && candidate) {
                if (pc.remoteDescription) {
                    pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
                } else {
                    if (!pc.iceCandidateQueue) pc.iceCandidateQueue = [];
                    pc.iceCandidateQueue.push(candidate);
                }
            }
        };

        socket.on('broadcaster-ready', handleBroadcasterReady);
        socket.on('broadcaster-disconnected', handleBroadcasterDisconnected);
        socket.on('offer', handleOffer);
        socket.on('ice-candidate', handleIceCandidate);

        return () => {
            socket.off('broadcaster-ready', handleBroadcasterReady);
            socket.off('broadcaster-disconnected', handleBroadcasterDisconnected);
            socket.off('offer', handleOffer);
            socket.off('ice-candidate', handleIceCandidate);
            cleanup();
        };
    }, [socket, cleanup, setupStream]);

    return {
        broadcasterAvailable,
        streams,
        connectionStates
    };
}
