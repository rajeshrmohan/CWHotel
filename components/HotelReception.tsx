import React, { useState } from 'react';
import { ConnectionState } from '../types';
import { useLiveSession } from '../hooks/useLiveSession';
import WaveformVisualizer from './WaveformVisualizer';

// Placeholder images
const RECEPTIONIST_IMG = "https://picsum.photos/id/64/400/400"; // Portrait-like
const HOTEL_BG = "https://picsum.photos/id/164/1200/800"; // Architecture/Interior

const HotelReception: React.FC = () => {
  const [volumes, setVolumes] = useState({ input: 0, output: 0 });
  const { status, connect, disconnect, error } = useLiveSession({
    onVolumeChange: (input, output) => setVolumes({ input, output }),
  });

  const isConnected = status === ConnectionState.CONNECTED;
  const isConnecting = status === ConnectionState.CONNECTING;

  const handleToggleConnection = () => {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col relative overflow-hidden">
      {/* Background with Overlay */}
      <div className="absolute inset-0 z-0">
        <img 
          src={HOTEL_BG} 
          alt="Hotel Lobby" 
          className="w-full h-full object-cover opacity-20 blur-sm"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50/80 to-slate-50"></div>
      </div>

      {/* Header */}
      <header className="relative z-10 px-6 py-6 flex justify-between items-center max-w-5xl mx-auto w-full">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-900 text-white p-2 rounded-md font-serif text-xl font-bold tracking-widest">
            CW
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-wide brand-font">CW HOTEL</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest">Singapore</p>
          </div>
        </div>
        <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-slate-700">Guest Services</p>
            <p className="text-xs text-slate-500">24/7 Concierge</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-grow flex flex-col items-center justify-center p-4 w-full max-w-2xl mx-auto">
        
        {/* Receptionist Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden w-full border border-slate-100 transition-all duration-500 transform hover:shadow-slate-200/50">
          
          <div className="relative h-64 sm:h-72 bg-slate-200 overflow-hidden group">
             <img 
               src={RECEPTIONIST_IMG} 
               alt="Sarah - Receptionist" 
               className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
             />
             <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-slate-900/80 to-transparent p-6 pt-20">
                <h2 className="text-white text-2xl font-serif">Sarah</h2>
                <p className="text-indigo-200 text-sm font-medium">Front Desk Manager</p>
             </div>
          </div>

          {/* Interface Controls */}
          <div className="p-8 flex flex-col items-center space-y-6">
            
            {/* Status Indicator */}
            <div className="flex items-center space-x-2 bg-slate-50 px-4 py-1.5 rounded-full border border-slate-100">
                <span className={`block w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : isConnecting ? 'bg-yellow-500 animate-bounce' : 'bg-slate-300'}`}></span>
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    {status === ConnectionState.CONNECTED ? 'Live Connection' : status === ConnectionState.CONNECTING ? 'Connecting...' : 'Offline'}
                </span>
            </div>

            {/* Visualizer */}
            <div className="w-full bg-slate-50 rounded-xl border border-slate-100 overflow-hidden h-32 relative">
                {!isConnected && !isConnecting && (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
                        Tap the microphone to speak
                    </div>
                )}
                <WaveformVisualizer 
                    isConnected={isConnected} 
                    inputVolume={volumes.input} 
                    outputVolume={volumes.output} 
                />
            </div>

            {/* Error Message */}
            {error && (
                <div className="w-full bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center border border-red-100">
                    {error}
                </div>
            )}

            {/* Main Action Button */}
            <button
                onClick={handleToggleConnection}
                disabled={isConnecting}
                className={`
                    group relative flex items-center justify-center w-20 h-20 rounded-full shadow-lg transition-all duration-300
                    ${isConnected 
                        ? 'bg-red-50 hover:bg-red-100 text-red-600 border-2 border-red-200' 
                        : 'bg-indigo-900 hover:bg-indigo-800 text-white border-4 border-indigo-100'
                    }
                    ${isConnecting ? 'opacity-70 cursor-wait' : 'cursor-pointer'}
                `}
            >
                {isConnected ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                    </svg>
                )}
                
                {/* Ripple Effect when active */}
                {isConnected && (
                    <span className="absolute w-full h-full rounded-full border-2 border-red-500 opacity-0 animate-ping"></span>
                )}
            </button>
            
            <p className="text-slate-400 text-sm text-center max-w-xs">
                {isConnected 
                    ? "Listening... Speak naturally." 
                    : "Press the microphone to start a conversation with reception."}
            </p>

          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-6 text-center text-slate-400 text-xs">
        <p>&copy; 2024 CW Hotels Singapore. Powered by Gemini Native Audio.</p>
      </footer>
    </div>
  );
};

export default HotelReception;
