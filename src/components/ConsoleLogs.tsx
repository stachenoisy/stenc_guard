import React from "react";

interface ConsoleLogsProps {
  logs: string[];
}

export const ConsoleLogs: React.FC<ConsoleLogsProps> = ({ logs }) => {
  if (logs.length === 0) return null;

  return (
    <div className="bg-slate-900/80 border border-slate-800 shadow-[inset_0_0_15px_rgba(0,0,0,0.4)] rounded-lg p-4 font-mono text-[11px] text-slate-400 space-y-1 max-h-44 overflow-y-auto">
      <div className="text-slate-500 font-bold border-b border-slate-800 pb-1 mb-2">SYSTEM CONSOLE</div>
      {logs.map((log, index) => (
        <div key={index} className="leading-relaxed font-mono">
          {log}
        </div>
      ))}
    </div>
  );
};
