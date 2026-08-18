import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { File, Folder, X } from "lucide-react";

interface TargetSelectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectFile: () => void;
  onSelectDirectory: () => void;
}

export const TargetSelectionModal: React.FC<TargetSelectionModalProps> = ({ open, onOpenChange, onSelectFile, onSelectDirectory }) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Backdrop Overlay */}
        <Dialog.Overlay className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 animate-in fade-in duration-200" />

        {/* Modal Window */}
        <Dialog.Content className="fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%] w-full max-w-md bg-slate-900 border rounded-xl p-6 z-50 focus:outline-none animate-in fade-in zoom-in-95 duration-200 border-slate-800 shadow-[0_0_40px_rgba(0,0,0,0.7),0_0_20px_rgba(16,185,129,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <Dialog.Title className="text-sm font-semibold text-slate-100 uppercase tracking-wider">Select Target Type</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          <Dialog.Description className="text-xs text-slate-400 mb-6">
            Choose whether you want to encrypt an individual file or pack an entire directory structure.
          </Dialog.Description>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onSelectFile();
              }}
              className="flex flex-col items-center justify-center p-5 rounded-lg border border-slate-800 hover:border-emerald-500/50 bg-slate-950/50 hover:bg-slate-800/50 transition duration-150 group cursor-pointer space-y-3"
            >
              <div className="p-3 rounded-full bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition">
                <File className="w-6 h-6" />
              </div>
              <div className="text-center">
                <div className="text-xs font-semibold text-slate-200">Single File</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Documents, media, bin</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onSelectDirectory();
              }}
              className="flex flex-col items-center justify-center p-5 rounded-lg border border-slate-800 hover:border-emerald-500/50 bg-slate-950/50 hover:bg-slate-800/50 transition duration-150 group cursor-pointer space-y-3"
            >
              <div className="p-3 rounded-full bg-cyan-500/10 text-cyan-400 group-hover:scale-110 transition">
                <Folder className="w-6 h-6" />
              </div>
              <div className="text-center">
                <div className="text-xs font-semibold text-slate-200">Full Directory</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Nested trees & assets</div>
              </div>
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
