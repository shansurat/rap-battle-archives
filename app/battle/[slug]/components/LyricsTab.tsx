"use client";

import { Captions, Shield } from "lucide-react";

interface LyricsTabProps {
  transcriptions: any[];
  rawTranscription: any;
}

export function LyricsTab({
  transcriptions,
  rawTranscription
}: LyricsTabProps) {
  return (
    <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <section className="space-y-10">
        <div className="flex items-center justify-between gap-4 mb-12">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-md bg-zinc-900 border border-zinc-800">
              <Captions className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h2 className="text-2xl font-black tracking-tight uppercase italic">Verbatim Transcript</h2>
              <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Authorized lyrical log</p>
            </div>
          </div>
        </div>

        {(transcriptions.length > 0 || rawTranscription) ? (
          <div className="space-y-12 p-12 bg-zinc-950 border border-zinc-900 rounded-lg shadow-2xl">
            {transcriptions.length > 0 ? (
              transcriptions.map((t: any, idx: number) => (
                <div key={idx} className="space-y-6 border-l-2 border-zinc-900 pl-10 relative">
                  <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-red-600" />
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-black text-red-600 uppercase tracking-[0.3em]">{t.round_name || "Round"}</span>
                    {t.is_rebuttal && (
                      <span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest italic bg-yellow-500/10 px-3 py-1 rounded">Rebuttal</span>
                    )}
                  </div>
                  <p className="text-zinc-300 font-mono text-lg leading-[1.8] whitespace-pre-wrap">
                    {t.lyrics}
                  </p>
                </div>
              ))
            ) : (
              <div className="space-y-8">
                <div className="flex items-center gap-3 pb-6 border-b border-zinc-900">
                  <div className="p-2 rounded bg-red-600/10 border border-red-500/20">
                    <Shield className="w-3 h-3 text-red-500" />
                  </div>
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Automated Raw Transcript</span>
                </div>
                <p className="text-zinc-400 font-mono text-base leading-[2] whitespace-pre-wrap italic opacity-80">
                  {rawTranscription.full_text}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-32 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center shadow-inner">
            <Captions className="w-16 h-16 text-zinc-900 mb-8" />
            <h3 className="text-lg font-black uppercase tracking-widest text-zinc-700 mb-4">Transcription in Progress</h3>
            <p className="text-sm text-zinc-800 max-w-sm mx-auto font-bold uppercase tracking-wider">The bars for this match are currently being logged by our team.</p>
          </div>
        )}
      </section>
    </div>
  );
}
