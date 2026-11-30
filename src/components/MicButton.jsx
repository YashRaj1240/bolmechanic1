'use client';

import { Mic, Square, Loader2 } from 'lucide-react';

export default function MicButton({ isListening, isProcessing, onClick, disabled }) {
  return (
    <div className="relative flex items-center justify-center">
      {isListening && (
        <>
          <div className="absolute w-16 h-16 rounded-full bg-red-500/25 mic-pulse-ring" />
          <div
            className="absolute w-16 h-16 rounded-full bg-orange-500/20 mic-pulse-ring"
            style={{ animationDelay: '0.6s' }}
          />
        </>
      )}

      <button
        type="button"
        onClick={onClick}
        disabled={disabled || isProcessing}
        className={`
          relative z-10 w-16 h-16 rounded-full flex items-center justify-center
          transition-all duration-200 shadow-2xl border
          ${
            isListening
              ? 'bg-gradient-to-br from-red-500 to-rose-600 border-red-400/50 scale-105 shadow-red-500/30'
              : isProcessing
                ? 'bg-slate-800 border-orange-500/40 cursor-wait'
                : 'bg-gradient-to-br from-orange-500 to-amber-600 border-orange-400/40 hover:brightness-110 active:scale-95 shadow-orange-500/25'
          }
          ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
        `}
        aria-label={isListening ? 'Stop listening' : 'Start listening'}
      >
        {isProcessing ? (
          <Loader2 className="w-6 h-6 text-orange-400 animate-spin" />
        ) : isListening ? (
          <Square className="w-5 h-5 text-white fill-white" />
        ) : (
          <Mic className="w-6 h-6 text-white" />
        )}
      </button>
    </div>
  );
}
