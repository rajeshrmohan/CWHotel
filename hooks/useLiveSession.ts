import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { ConnectionState } from '../types';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';

interface UseLiveSessionProps {
  onVolumeChange?: (inputVolume: number, outputVolume: number) => void;
}

export const useLiveSession = ({ onVolumeChange }: UseLiveSessionProps) => {
  const [status, setStatus] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  
  // Audio Contexts and Nodes
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  
  // Session Management
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentSessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Volume Animation Loop
  const animationFrameRef = useRef<number>();

  const stopAudioProcessing = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (inputSourceRef.current) {
      inputSourceRef.current.disconnect();
      inputSourceRef.current = null;
    }
    if (inputContextRef.current?.state !== 'closed') {
      inputContextRef.current?.close();
    }
    if (outputContextRef.current?.state !== 'closed') {
      outputContextRef.current?.close();
    }
    
    // Stop all playing sources
    scheduledSourcesRef.current.forEach(source => {
      try {
        source.stop();
      } catch (e) {
        // Ignore errors if source already stopped
      }
    });
    scheduledSourcesRef.current.clear();
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
  }, []);

  const disconnect = useCallback(async () => {
    console.log('Disconnecting session...');
    if (currentSessionRef.current) {
        try {
             // There isn't a strictly defined close method on the session object in all SDK versions yet, 
             // but we stop sending data.
             // If the SDK supports closing explicitly:
             // await currentSessionRef.current.close();
        } catch (e) {
            console.warn("Error closing session", e);
        }
        currentSessionRef.current = null;
    }
    stopAudioProcessing();
    setStatus(ConnectionState.DISCONNECTED);
    nextStartTimeRef.current = 0;
  }, [stopAudioProcessing]);

  const updateVolumes = () => {
    let inputVol = 0;
    let outputVol = 0;

    if (inputAnalyserRef.current) {
      const dataArray = new Uint8Array(inputAnalyserRef.current.frequencyBinCount);
      inputAnalyserRef.current.getByteFrequencyData(dataArray);
      const sum = dataArray.reduce((a, b) => a + b, 0);
      inputVol = sum / dataArray.length / 255; 
    }

    if (outputAnalyserRef.current) {
      const dataArray = new Uint8Array(outputAnalyserRef.current.frequencyBinCount);
      outputAnalyserRef.current.getByteFrequencyData(dataArray);
      const sum = dataArray.reduce((a, b) => a + b, 0);
      outputVol = sum / dataArray.length / 255;
    }

    if (onVolumeChange) {
      onVolumeChange(inputVol, outputVol);
    }
    animationFrameRef.current = requestAnimationFrame(updateVolumes);
  };

  const connect = useCallback(async () => {
    try {
      setStatus(ConnectionState.CONNECTING);
      setError(null);

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // 1. Setup Audio Contexts
      // Input: 16kHz required for optimal speech recognition
      inputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      // Output: 24kHz usually matches Gemini Live output
      outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      // Setup Audio Analysis
      inputAnalyserRef.current = inputContextRef.current.createAnalyser();
      inputAnalyserRef.current.fftSize = 256;
      outputAnalyserRef.current = outputContextRef.current.createAnalyser();
      outputAnalyserRef.current.fftSize = 256;

      outputGainRef.current = outputContextRef.current.createGain();
      outputGainRef.current.connect(outputAnalyserRef.current);
      outputAnalyserRef.current.connect(outputContextRef.current.destination);

      // Start Volume Loop
      updateVolumes();

      // 2. Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      inputSourceRef.current = inputContextRef.current.createMediaStreamSource(stream);
      inputSourceRef.current.connect(inputAnalyserRef.current);
      
      // 3. Setup Processor for Input
      // Buffer size 4096 provides a balance between latency and performance
      processorRef.current = inputContextRef.current.createScriptProcessor(4096, 1, 1);
      
      // 4. Initialize Gemini Live Session
      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, // Using Kore for a calm tone
          },
          systemInstruction: `You are a polite and professional female receptionist at the "CW Hotel" in Singapore. 
          Your name is Sarah. You speak with a warm, welcoming tone. 
          You assist guests with check-in, concierge services, and local Singapore recommendations (like Marina Bay Sands, Hawker centers).
          Keep your responses concise, helpful, and natural for a voice conversation. 
          Do not use markdown or text formatting in your speech.`,
        },
      };

      sessionPromiseRef.current = ai.live.connect({
        ...config,
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Session Opened');
            setStatus(ConnectionState.CONNECTED);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            
            if (base64Audio && outputContextRef.current && outputGainRef.current) {
              const ctx = outputContextRef.current;
              const decodedBuffer = await decodeAudioData(
                base64ToUint8Array(base64Audio),
                ctx,
                24000, 
                1
              );

              // Schedule Playback
              const source = ctx.createBufferSource();
              source.buffer = decodedBuffer;
              source.connect(outputGainRef.current);

              // Calculate start time to ensure gapless playback
              // Ensure we don't schedule in the past
              const now = ctx.currentTime;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, now);
              
              source.start(nextStartTimeRef.current);
              
              // Update next start time
              nextStartTimeRef.current += decodedBuffer.duration;

              scheduledSourcesRef.current.add(source);
              source.onended = () => {
                scheduledSourcesRef.current.delete(source);
              };
            }

            // Handle Interruption
            if (message.serverContent?.interrupted) {
              console.log('Interrupted by user');
              scheduledSourcesRef.current.forEach(s => {
                try { s.stop(); } catch(e) {}
              });
              scheduledSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            console.log('Session Closed');
            disconnect();
          },
          onerror: (err) => {
            console.error('Session Error', err);
            setError("Connection error occurred.");
            disconnect();
          }
        }
      });

      // Wait for session to establish
      const session = await sessionPromiseRef.current;
      currentSessionRef.current = session;

      // 5. Start Streaming Audio Input
      processorRef.current.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmBlob = createPcmBlob(inputData);
        
        // Send to Gemini
        if (currentSessionRef.current) {
            currentSessionRef.current.sendRealtimeInput({ media: pcmBlob });
        }
      };

      // Connect processor to destination to keep it alive (Chrome requirement)
      inputSourceRef.current.connect(processorRef.current);
      processorRef.current.connect(inputContextRef.current.destination);

    } catch (err: any) {
      console.error('Failed to connect', err);
      setError(err.message || "Failed to connect to microphone or API.");
      setStatus(ConnectionState.ERROR);
      stopAudioProcessing();
    }
  }, [disconnect, stopAudioProcessing]);

  return {
    status,
    connect,
    disconnect,
    error
  };
};
