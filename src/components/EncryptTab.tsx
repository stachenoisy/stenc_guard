import React from "react";
import * as Switch from "@radix-ui/react-switch";
import { Key, FileUp, ShieldCheck, Loader2, Flame, ShieldAlert, Cpu, Clock } from "lucide-react";
import { FileSelector } from "./FileSelector";

interface EncryptTabProps {
  encKeyPath: string;
  targetPath: string;
  isArchive: boolean;
  isArchiveDisabled: boolean;
  stripMetadata: boolean;
  shredOriginal: boolean;
  addPadding: boolean;
  argonEffort: "fast" | "standard" | "paranoid";
  expiryHours: number | null;
  processing: boolean;
  onSelectKey: () => void;
  onSelectTarget: () => void;
  onArchiveChange: (val: boolean) => void;
  onStripMetaChange: (val: boolean) => void;
  onShredOriginalChange: (val: boolean) => void;
  onAddPaddingChange: (val: boolean) => void;
  onArgonEffortChange: (val: "fast" | "standard" | "paranoid") => void;
  onExpiryHoursChange: (val: number | null) => void;
  onEncrypt: () => void;
}

export const EncryptTab: React.FC<EncryptTabProps> = ({
  encKeyPath,
  targetPath,
  isArchive,
  isArchiveDisabled,
  stripMetadata,
  shredOriginal,
  addPadding,
  argonEffort,
  expiryHours,
  processing,
  onSelectKey,
  onSelectTarget,
  onArchiveChange,
  onStripMetaChange,
  onShredOriginalChange,
  onAddPaddingChange,
  onArgonEffortChange,
  onExpiryHoursChange,
  onEncrypt,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FileSelector icon={Key} label="Select .stkeyp Key" selectedPath={encKeyPath} onClick={onSelectKey} />
        <FileSelector icon={FileUp} label="Select Target File / Payload" selectedPath={targetPath} onClick={onSelectTarget} />
      </div>

      {/* Options Panel */}
      <div className="bg-slate-900/40 border border-slate-800 p-4 rounded-lg space-y-4 text-xs">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-800/60">
          Security & Packaging Controls
        </div>

        {/* Option 1: Archive */}
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold text-slate-200">Archive before packaging</div>
            <div className="text-slate-500">Compresses plain content via Deflate prior to PQC encryption</div>
          </div>
          <Switch.Root
            checked={isArchive}
            disabled={isArchiveDisabled}
            onCheckedChange={onArchiveChange}
            className={`w-11 h-6 rounded-full inline-flex items-center p-0.5 border-0 transition-colors focus:outline-none ${
              isArchive ? "bg-emerald-500" : "bg-slate-700"
            } ${isArchiveDisabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
          >
            <Switch.Thumb
              className={`block w-5 h-5 bg-white rounded-full transition-transform transform shadow-sm ${isArchive ? "translate-x-5" : "translate-x-0"}`}
            />
          </Switch.Root>
        </div>

        {/* Option 2: Strip Metadata */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <div>
            <div className="font-semibold text-slate-200">Strip file metadata</div>
            <div className="text-slate-500">Erases timestamps, EXIF, and OS origin identifiers</div>
          </div>
          <Switch.Root
            checked={stripMetadata}
            onCheckedChange={onStripMetaChange}
            className={`w-11 h-6 rounded-full inline-flex items-center p-0.5 border-0 transition-colors focus:outline-none cursor-pointer ${
              stripMetadata ? "bg-emerald-500" : "bg-slate-700"
            }`}
          >
            <Switch.Thumb
              className={`block w-5 h-5 bg-white rounded-full transition-transform transform shadow-sm ${stripMetadata ? "translate-x-5" : "translate-x-0"}`}
            />
          </Switch.Root>
        </div>

        {/* Option 3: Secure Shredding */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <div>
            <div className="font-semibold text-rose-400 flex items-center space-x-1.5">
              <Flame className="w-3.5 h-3.5" />
              <span>Secure shred original payload</span>
            </div>
            <div className="text-slate-500">Overwrites source with random/zero passes before deletion</div>
          </div>
          <Switch.Root
            checked={shredOriginal}
            onCheckedChange={onShredOriginalChange}
            className={`w-11 h-6 rounded-full inline-flex items-center p-0.5 border-0 transition-colors focus:outline-none cursor-pointer ${
              shredOriginal ? "bg-rose-500" : "bg-slate-700"
            }`}
          >
            <Switch.Thumb
              className={`block w-5 h-5 bg-white rounded-full transition-transform transform shadow-sm ${shredOriginal ? "translate-x-5" : "translate-x-0"}`}
            />
          </Switch.Root>
        </div>

        {/* Option 4: Randomized Padding */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <div>
            <div className="font-semibold text-slate-200 flex items-center space-x-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-cyan-400" />
              <span>Randomized header padding</span>
            </div>
            <div className="text-slate-500">Appends 1–16 KB dummy noise to obfuscate file size</div>
          </div>
          <Switch.Root
            checked={addPadding}
            onCheckedChange={onAddPaddingChange}
            className={`w-11 h-6 rounded-full inline-flex items-center p-0.5 border-0 transition-colors focus:outline-none cursor-pointer ${
              addPadding ? "bg-cyan-500" : "bg-slate-700"
            }`}
          >
            <Switch.Thumb
              className={`block w-5 h-5 bg-white rounded-full transition-transform transform shadow-sm ${addPadding ? "translate-x-5" : "translate-x-0"}`}
            />
          </Switch.Root>
        </div>

        {/* Option 5: Argon2 Effort */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <div>
            <div className="font-semibold text-slate-200 flex items-center space-x-1.5">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>Argon2id Work Factor</span>
            </div>
            <div className="text-slate-500">Memory and iteration cost for key derivation</div>
          </div>
          <div className="flex space-x-1 bg-slate-950 p-1 rounded-md border border-slate-800">
            {(["fast", "standard", "paranoid"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onArgonEffortChange(mode)}
                className={`px-2 py-0.5 text-[10px] rounded uppercase font-bold transition cursor-pointer ${
                  argonEffort === mode ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Option 6: Self-Destruct Expiry */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <div>
            <div className="font-semibold text-amber-300 flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Time-Lock Expiration</span>
            </div>
            <div className="text-slate-500">Disallow decryption once time window elapses</div>
          </div>
          <select
            value={expiryHours ?? "none"}
            onChange={(e) => {
              const val = e.target.value;
              onExpiryHoursChange(val === "none" ? null : Number(val));
            }}
            className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded px-2.5 py-1 focus:outline-none focus:border-emerald-500"
          >
            <option value="none">No Expiration</option>
            <option value="1">1 Hour</option>
            <option value="24">24 Hours (1 Day)</option>
            <option value="168">7 Days</option>
            <option value="720">30 Days</option>
          </select>
        </div>
      </div>

      <button
        type="button"
        disabled={processing || !encKeyPath || !targetPath}
        onClick={onEncrypt}
        className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none text-slate-950 font-bold py-3 rounded-lg text-sm flex items-center justify-center space-x-2 transition cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.25)] hover:shadow-[0_0_25px_rgba(16,185,129,0.45)]"
      >
        {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
        <span>Encrypt Container (.stenc)</span>
      </button>
    </div>
  );
};
