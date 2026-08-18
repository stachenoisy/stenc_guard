import React from "react";
import { LucideIcon } from "lucide-react";

interface FileSelectorProps {
  icon: LucideIcon;
  label: string;
  selectedPath: string;
  onClick: () => void;
}

export const FileSelector: React.FC<FileSelectorProps> = ({ icon: Icon, label, selectedPath, onClick }) => {
  const fileName = selectedPath ? selectedPath.split(/[\\/]/).pop() : null;

  return (
    <div
      onClick={onClick}
      className="border border-dashed border-slate-800 hover:border-emerald-500/50 hover:shadow-[0_0_20px_rgba(16,185,129,0.08)] bg-slate-900/30 hover:bg-slate-900/60 p-4 rounded-lg cursor-pointer flex flex-col justify-center items-center text-center space-y-2 min-h-30 transition duration-200 group"
    >
      <Icon className="w-6 h-6 text-slate-400 group-hover:text-emerald-400 group-hover:drop-shadow-[0_0_6px_rgba(52,211,153,0.6)] transition" />
      <span className="text-xs text-slate-300 truncate max-w-70">{fileName || label}</span>
    </div>
  );
};
