import React from "react";
import { ShieldCheck, Key } from "lucide-react";

interface HeaderProps {
  onGenerateKey: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onGenerateKey }) => {
  return (
    <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur px-6 py-4 flex items-center justify-between">
      <div className="flex items-center space-x-3">
        <ShieldCheck className="w-6 h-6 text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
        <h1 className="text-lg font-bold tracking-wider text-slate-100 uppercase">
          Stenc<span className="text-emerald-400">Guard</span> PQC
        </h1>
      </div>

      <button
        type="button"
        onClick={onGenerateKey}
        className="flex items-center space-x-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 hover:border-emerald-500/60 hover:shadow-[0_0_15px_rgba(16,185,129,0.2)] px-3 py-1.5 rounded-lg text-xs transition duration-200 cursor-pointer"
      >
        <Key className="w-4 h-4" />
        <span>Generate .stkeyp Keypair</span>
      </button>
    </header>
  );
};
