import { useState, useEffect, useRef, useCallback } from 'react';

export function useBroadcaster(socket) {
    const [isBroadcasting, setIsBroadcasting] = useState(false);
    const [viewerCount, setViewerCount] = useState(0);
    const [streams, setStreams] = useState({ monitor1: null, monitor2: null });

    const peerConnections = useRef(new Map());
    const localStreams = useRef({ monitor1: null, monitor2: null });

    const cleanupPeerConnection = useCallback((viewerId, streamId) => {
        if (peerConnections.current.has(viewerId)) {
            const connections = peerConnections.current.get(viewerId);
            if (connections[streamId]) {
                connections[streamId].close();
                delete connections[streamId];
            }
            if (Object.keys(connections).length === 0) {
                peerConnections.current.delete(viewerId);
            }
        }
    }, []);

    const createPeerConnection = useCallback((viewerId, streamId) => {
        const pc = new RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        });

        pc.onicecandidate = (event) => {
            if (event.candidate && socket) {
                socket.emit('ice-candidate', {
                    to: viewerId,
                    candidate: event.candidate,
                    streamId: streamId
                });
            }
        };

        pc.onconnectionstatechange = () => {
            console.log(`Connection state for ${viewerId} (${streamId}): ${pc.connectionState}`);
            if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
                cleanupPeerConnection(viewerId, streamId);
            }
        };

        return pc;
    }, [socket, cleanupPeerConnection]);

    const stopBroadcasting = useCallback(() => {
        if (localStreams.current.monitor1) {
            localStreams.current.monitor1.getTracks().forEach(track => track.stop());
            localStreams.current.monitor1 = null;
        }
        if (localStreams.current.monitor2) {
            localStreams.current.monitor2.getTracks().forEach(track => track.stop());
            localStreams.current.monitor2 = null;
        }

        setStreams({ monitor1: null, monitor2: null });

        peerConnections.current.forEach((connections) => {
            Object.values(connections).forEach(pc => pc.close());
        });
        peerConnections.current.clear();

        setIsBroadcasting(false);
    }, []);

    const startBroadcasting = useCallback(async () => {
        try {
            console.log('Requesting first monitor...');
            const stream1 = await navigator.mediaDevices.getDisplayMedia({
                video: { mediaSource: 'screen' },
                audio: false
            });

            localStreams.current.monitor1 = stream1;

            console.log('Requesting second monitor...');
            const stream2 = await navigator.mediaDevices.getDisplayMedia({
                video: { mediaSource: 'screen' },
                audio: false
            });

            localStreams.current.monitor2 = stream2;

            setStreams({
                monitor1: stream1,
                monitor2: stream2
            });

            // Handle stream ending
            stream1.getVideoTracks()[0].onended = () => stopBroadcasting();
            stream2.getVideoTracks()[0].onended = () => stopBroadcasting();

            setIsBroadcasting(true);

            if (socket) {
                socket.emit('broadcaster');
            }

        } catch (error) {
            console.error('Error starting broadcast:', error);
            alert('Failed to capture screens. Please grant permission and select different monitors.');
            stopBroadcasting();
        }
    }, [socket, stopBroadcasting]);

    useEffect(() => {
        if (!socket) return;

        const handleViewerCount = (count) => setViewerCount(count);

        const handleBroadcasterReplaced = () => {
            alert('Another broadcaster connected. You have been disconnected.');
            stopBroadcasting();
        };

        const handleViewerDisconnected = (viewerId) => {
            if (peerConnections.current.has(viewerId)) {
                Object.values(peerConnections.current.get(viewerId)).forEach(pc => pc.close());
                peerConnections.current.delete(viewerId);
            }
        };

        const handleRequestOffer = async ({ viewerId, streamId }) => {
            const stream = streamId === 'monitor1' ? localStreams.current.monitor1 : localStreams.current.monitor2;
            if (!stream) return;

            if (!peerConnections.current.has(viewerId)) {
                peerConnections.current.set(viewerId, {});
            }

            if (peerConnections.current.get(viewerId)[streamId]) {
                peerConnections.current.get(viewerId)[streamId].close();
            }

            const pc = createPeerConnection(viewerId, streamId);
            peerConnections.current.get(viewerId)[streamId] = pc;

            stream.getTracks().forEach(track => pc.addTrack(track, stream));

            try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                socket.emit('offer', {
                    to: viewerId,
                    description: pc.localDescription,
                    streamId
                });
            } catch (error) {
                console.error(`Error creating offer:`, error);
            }
        };

        const handleAnswer = async ({ from, description, streamId }) => {
            if (peerConnections.current.has(from) && peerConnections.current.get(from)[streamId]) {
                const pc = peerConnections.current.get(from)[streamId];
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(description));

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
                    console.error('Error setting remote description:', error);
                }
            }
        };

        const handleIceCandidate = ({ from, candidate, streamId }) => {
            if (peerConnections.current.has(from) && peerConnections.current.get(from)[streamId]) {
                const pc = peerConnections.current.get(from)[streamId];
                if (pc.remoteDescription) {
                    pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(console.error);
                } else {
                    if (!pc.iceCandidateQueue) pc.iceCandidateQueue = [];
                    pc.iceCandidateQueue.push(candidate);
                }
            }
        };

        socket.on('viewer-count', handleViewerCount);
        socket.on('broadcaster-replaced', handleBroadcasterReplaced);
        socket.on('viewer-disconnected', handleViewerDisconnected);
        socket.on('request-offer', handleRequestOffer);
        socket.on('answer', handleAnswer);
        socket.on('ice-candidate', handleIceCandidate);

        return () => {
            socket.off('viewer-count', handleViewerCount);
            socket.off('broadcaster-replaced', handleBroadcasterReplaced);
            socket.off('viewer-disconnected', handleViewerDisconnected);
            socket.off('request-offer', handleRequestOffer);
            socket.off('answer', handleAnswer);
            socket.off('ice-candidate', handleIceCandidate);
        };
    }, [socket, createPeerConnection, stopBroadcasting]);

    return {
        isBroadcasting,
        viewerCount,
        streams,
        startBroadcasting,
        stopBroadcasting
    };
}
