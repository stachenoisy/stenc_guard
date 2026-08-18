import { useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { ShieldCheck, Unlock } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

import { Header } from "./components/Header";
import { EncryptTab } from "./components/EncryptTab";
import { DecryptTab } from "./components/DecryptTab";
import { ConsoleLogs } from "./components/ConsoleLogs";
import { TargetSelectionModal } from "./components/TargetSelectionModal";

export default function App() {
  const [activeTab, setActiveTab] = useState("encrypt");

  // Encryption State
  const [encKeyPath, setEncKeyPath] = useState<string>("");
  const [targetPath, setTargetPath] = useState<string>("");

  const [isArchive, setIsArchive] = useState(false);
  const [isArchiveDisabled, setIsArchiveDisabled] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(true);

  const [shredOriginal, setShredOriginal] = useState(false);
  const [addPadding, setAddPadding] = useState(false);
  const [argonEffort, setArgonEffort] = useState<"fast" | "standard" | "paranoid">("standard");
  const [expiryHours, setExpiryHours] = useState<number | null>(null);

  // Modal State
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);

  // Decryption State
  const [decKeyPath, setDecKeyPath] = useState<string>("");
  const [stencPath, setStencPath] = useState<string>("");
  const [decryptedFolder, setDecryptedFolder] = useState<string | null>(null);

  // Status & Logs
  const [processing, setProcessing] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (msg: string) => setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const handleGenerateKey = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (!selected) return;

      addLog("Initializing NIST ML-KEM-768 key derivation...");
      const keyPath = await invoke<string>("generate_keypair", { outputDir: selected });
      addLog(`Key generated & masked successfully: ${keyPath}`);
    } catch (err) {
      addLog(`Error generating keypair: ${err}`);
    }
  };

  // Single File Picker
  const handleSelectFile = async () => {
    const selected = await open({ directory: false, multiple: false });
    if (selected && typeof selected === "string") {
      setTargetPath(selected);
      const isArch = /\.(zip|tar|gz|7z|rar)$/i.test(selected);
      setIsArchiveDisabled(isArch);
      setIsArchive(false);
      addLog(`Selected target file: ${selected}`);
    }
  };

  // Directory Picker (Forces archive mode)
  const handleSelectDirectory = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected && typeof selected === "string") {
      setTargetPath(selected);
      setIsArchive(true);
      setIsArchiveDisabled(true); // Klasörler şifrelenirken arşivlenmek zorundadır
      addLog(`Selected target directory: ${selected}`);
    }
  };

  const runEncryption = async () => {
    if (!encKeyPath || !targetPath) return;
    setProcessing(true);
    setLogs([]);
    addLog("Starting Post-Quantum Encryption Pipeline...");

    try {
      addLog(`Configuring Argon2id work profile: [${argonEffort.toUpperCase()}]`);
      addLog("Deriving NIST ML-KEM-768 shared key...");
      if (addPadding) addLog("Injecting randomized noise padding (Traffic Obfuscation)...");
      if (expiryHours) addLog(`Setting Self-Destruct Time-Lock: ${expiryHours} hours.`);

      const outputPath = await invoke<string>("encrypt_payload", {
        keyPath: encKeyPath,
        targetPath,
        archive: isArchive,
        stripMetadata,
        shredOriginal,
        addPadding,
        argonEffort,
        expiryHours,
      });

      addLog(`Success! Encrypted container created at: ${outputPath}`);
      if (shredOriginal) addLog("Source payload securely overwritten and destroyed.");
    } catch (err) {
      addLog(`Fatal Encryption Failure: ${err}`);
    } finally {
      setProcessing(false);
    }
  };

  const runDecryption = async () => {
    if (!decKeyPath || !stencPath) return;
    setProcessing(true);
    setLogs([]);
    addLog("Initiating Decryption Sequence...");

    try {
      addLog("Verifying client identity & unwrapping decapsulation key...");
      addLog("Decapsulating post-quantum shared secret...");
      addLog("Authenticating ChaCha20-Poly1305 payload tag...");

      const tempDir = await invoke<string>("decrypt_payload", {
        keyPath: decKeyPath,
        stencPath,
      });

      setDecryptedFolder(tempDir);
      addLog(`Decryption completed. Extracted to isolated session: ${tempDir}`);
    } catch (err) {
      addLog(`Decryption Rejected: ${err}`);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex flex-col font-mono selection:bg-emerald-500 selection:text-black overflow-hidden">
      {/* Ambient Glows */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-125 h-75 bg-emerald-500/15 blur-[120px] rounded-full" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-100 h-62 bg-cyan-500/10 blur-[100px] rounded-full" />

      <Header onGenerateKey={handleGenerateKey} />

      <main className="flex-1 max-w-4xl w-full mx-auto p-6 space-y-6">
        <Tabs.Root value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <Tabs.List className="flex border-b border-slate-800 space-x-8 text-sm">
            <Tabs.Trigger
              value="encrypt"
              className={`pb-3 flex items-center space-x-2 border-b-2 font-medium transition cursor-pointer ${
                activeTab === "encrypt" ? "border-emerald-400 text-emerald-400" : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Encrypt Container</span>
            </Tabs.Trigger>

            <Tabs.Trigger
              value="decrypt"
              className={`pb-3 flex items-center space-x-2 border-b-2 font-medium transition cursor-pointer ${
                activeTab === "decrypt" ? "border-emerald-400 text-emerald-400" : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Unlock className="w-4 h-4" />
              <span>Decrypt & Inspect</span>
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="encrypt">
            <EncryptTab
              encKeyPath={encKeyPath}
              targetPath={targetPath}
              isArchive={isArchive}
              isArchiveDisabled={isArchiveDisabled}
              stripMetadata={stripMetadata}
              shredOriginal={shredOriginal}
              addPadding={addPadding}
              argonEffort={argonEffort}
              expiryHours={expiryHours}
              processing={processing}
              onSelectKey={async () => {
                const p = await open({ filters: [{ name: "Key", extensions: ["stkeyp"] }] });
                if (p && typeof p === "string") setEncKeyPath(p);
              }}
              onSelectTarget={() => setIsTargetModalOpen(true)}
              onArchiveChange={setIsArchive}
              onStripMetaChange={setStripMetadata}
              onShredOriginalChange={setShredOriginal}
              onAddPaddingChange={setAddPadding}
              onArgonEffortChange={setArgonEffort}
              onExpiryHoursChange={setExpiryHours}
              onEncrypt={runEncryption}
            />
          </Tabs.Content>

          <Tabs.Content value="decrypt">
            <DecryptTab
              decKeyPath={decKeyPath}
              stencPath={stencPath}
              decryptedFolder={decryptedFolder}
              processing={processing}
              onSelectKey={async () => {
                const p = await open({ filters: [{ name: "Key", extensions: ["stkeyp"] }] });
                if (p && typeof p === "string") setDecKeyPath(p);
              }}
              onSelectStenc={async () => {
                const p = await open({ filters: [{ name: "Stenc File", extensions: ["stenc"] }] });
                if (p && typeof p === "string") setStencPath(p);
              }}
              onDecrypt={runDecryption}
              onOpenExplorer={async (path) => {
                try {
                  await invoke("open_in_file_manager", { path });
                  addLog(`Opened file explorer at: ${path}`);
                } catch (err) {
                  addLog(`Failed to open explorer: ${err}`);
                }
              }}
            />
          </Tabs.Content>
        </Tabs.Root>

        <ConsoleLogs logs={logs} />
      </main>

      {/* Target Selector Modal */}
      <TargetSelectionModal
        open={isTargetModalOpen}
        onOpenChange={setIsTargetModalOpen}
        onSelectFile={handleSelectFile}
        onSelectDirectory={handleSelectDirectory}
      />
    </div>
  );
}
