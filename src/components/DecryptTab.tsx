import React from "react";
import { Key, Unlock, FolderOpen, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { FileSelector } from "./FileSelector";

interface DecryptTabProps {
  decKeyPath: string;
  stencPath: string;
  decryptedFolder: string | null;
  processing: boolean;
  onSelectKey: () => void;
  onSelectStenc: () => void;
  onDecrypt: () => void;
  onOpenExplorer: (path: string) => void;
}

export const DecryptTab: React.FC<DecryptTabProps> = ({
  decKeyPath,
  stencPath,
  decryptedFolder,
  processing,
  onSelectKey,
  onSelectStenc,
  onDecrypt,
  onOpenExplorer,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FileSelector icon={Key} label="Select Matching .stkeyp" selectedPath={decKeyPath} onClick={onSelectKey} />
        <FileSelector icon={Unlock} label="Select .stenc Encrypted File" selectedPath={stencPath} onClick={onSelectStenc} />
      </div>

      <button
        type="button"
        disabled={processing || !decKeyPath || !stencPath}
        onClick={onDecrypt}
        className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none text-slate-950 font-bold py-3 rounded-lg text-sm flex items-center justify-center space-x-2 transition cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.25)] hover:shadow-[0_0_25px_rgba(16,185,129,0.45)]"
      >
        {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
        <span>Decrypt & Extract</span>
      </button>

      {decryptedFolder && (
        <div className="border border-slate-800 bg-slate-900/60 p-4 rounded-lg space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-emerald-400 text-xs">
              <CheckCircle2 className="w-4 h-4" />
              <span>Payload available in sandboxed directory</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenExplorer(decryptedFolder)}
              className="flex items-center space-x-1.5 text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded transition cursor-pointer text-slate-200"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open in Explorer</span>
            </button>
          </div>

          <div className="flex items-start space-x-2 pt-2 border-t border-slate-800/80 text-[11px] text-amber-400/80">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Disclaimer: Decrypted files are stored in an isolated temporary runtime session. Move your recovered assets to safe persistent storage.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
