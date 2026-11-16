import { useState, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { downloadBackupFile, importBackupJson, type ImportResult } from '@/db/backup';
import { useLibraryStats } from '@/db/hooks';
import { db } from '@/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import {
  Download,
  Upload,
  HardDrive,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  Loader2,
  Gamepad2,
  Trophy,
} from 'lucide-react';

interface DataManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DataManagementDialog({ open, onOpenChange }: DataManagementDialogProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const stats = useLibraryStats();
  const predictionsCount = useLiveQuery(() => db.predictions.count()) ?? 0;

  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState<{ gamesCount: number; predictionsCount: number } | null>(null);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [exportNotice, setExportNotice] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      await downloadBackupFile();
      haptics.success();
      setExportNotice(true);
      setTimeout(() => setExportNotice(false), 3000);
    } catch (err) {
      console.error('Erreur export sauvegarde:', err);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        setFileContent(text);
        const parsed = JSON.parse(text);
        const gamesCount = Array.isArray(parsed?.games) ? parsed.games.length : 0;
        const predsCount = Array.isArray(parsed?.predictions) ? parsed.predictions.length : 0;
        setPreviewInfo({ gamesCount, predictionsCount: predsCount });
      } catch {
        setPreviewInfo(null);
        setImportResult({
          success: false,
          importedGames: 0,
          importedPredictions: 0,
          message: 'Le fichier sélectionné n\'est pas un JSON valide.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleRunImport = async () => {
    if (!fileContent) return;

    if (importMode === 'replace') {
      const confirmReplace = window.confirm(
        isEn
          ? 'WARNING: "Replace" mode will erase all your current games and predictions before importing this file. Do you wish to continue?'
          : 'ATTENTION : Le mode "Écraser" va effacer vos jeux et pronostics actuels avant d\'importer ce fichier. Souhaitez-vous continuer ?'
      );
      if (!confirmReplace) return;
    }

    setIsImporting(true);
    try {
      const res = await importBackupJson(fileContent, importMode);
      setImportResult(res);
      if (res.success) {
        haptics.success();
        setSelectedFile(null);
        setFileContent(null);
        setPreviewInfo(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        haptics.warning();
      }
    } catch (err) {
      console.error('Erreur import sauvegarde:', err);
      setImportResult({
        success: false,
        importedGames: 0,
        importedPredictions: 0,
        message: 'Une erreur inattendue est survenue lors de l\'écriture en base locale.',
      });
      haptics.warning();
    } finally {
      setIsImporting(false);
    }
  };

  const handleResetFileInput = () => {
    setSelectedFile(null);
    setFileContent(null);
    setPreviewInfo(null);
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden bg-neutral-950 text-neutral-100 border-neutral-800 rounded-t-3xl sm:rounded-3xl">
        <DialogHeader className="p-4 sm:p-6 border-b border-neutral-800/80 bg-neutral-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base sm:text-lg font-bold tracking-tight">
                  {t.settings.data.title}
                </DialogTitle>
                <Badge variant="readonly" className="text-[10px] px-1.5 py-0 border-emerald-800/60 bg-emerald-950/40 text-emerald-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Local-First
                </Badge>
              </div>
              <DialogDescription className="text-xs text-neutral-400 mt-0.5">
                {t.settings.data.subtitle}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
          {/* État de la base locale */}
          <section className="p-3.5 rounded-2xl border border-neutral-800/80 bg-neutral-900/30 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-xs text-neutral-300">
                <Gamepad2 className="w-4 h-4 text-indigo-400" />
                <span>
                  <strong className="text-neutral-100 font-semibold">{stats?.totalGames || 0}</strong>{' '}
                  {isEn
                    ? stats?.totalGames === 1
                      ? 'game'
                      : 'games'
                    : stats?.totalGames === 1
                    ? 'jeu'
                    : 'jeux'}
                </span>
              </div>
              <div className="h-3 w-px bg-neutral-800" />
              <div className="flex items-center gap-2 text-xs text-neutral-300">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>
                  <strong className="text-neutral-100 font-semibold">{predictionsCount}</strong>{' '}
                  {isEn ? 'TGA votes' : 'votes TGA'}
                </span>
              </div>
            </div>
            <span className="text-[10px] text-neutral-500 font-mono">IndexedDB v2</span>
          </section>

          {/* Section 1 : Exporter */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                  1. {t.settings.data.exportTitle}
                </h4>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  {t.settings.data.exportDesc}
                </p>
              </div>
            </div>

            <Button
              onClick={handleExport}
              className="w-full h-10 bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center justify-center gap-2 text-xs rounded-xl shadow-md shadow-indigo-600/20"
            >
              <Download className="w-4 h-4" />
              <span>{t.settings.data.exportBtn}</span>
            </Button>

            {exportNotice && (
              <div className="p-2.5 rounded-xl border border-emerald-800/60 bg-emerald-950/40 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isEn
                    ? 'Backup file exported successfully to your Downloads!'
                    : 'Fichier de sauvegarde exporté avec succès dans vos Téléchargements !'}
                </span>
              </div>
            )}
          </section>

          <div className="h-px bg-neutral-900" />

          {/* Section 2 : Restaurer */}
          <section className="space-y-3">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                2. {t.settings.data.importTitle}
              </h4>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                {t.settings.data.importDesc}
              </p>
            </div>

            {/* Mode de restauration */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setImportMode('merge');
                }}
                className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer active:scale-[0.985] ${
                  importMode === 'merge'
                    ? 'border-indigo-500/80 bg-indigo-950/30 text-indigo-200 font-semibold shadow-sm'
                    : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-indigo-500/40 hover:bg-neutral-900/80'
                }`}
              >
                <div className="font-semibold text-neutral-200">{t.settings.data.modeMerge}</div>
                <div className="text-[10px] text-neutral-400 mt-0.5">{t.settings.data.modeMergeDesc}</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportMode('replace');
                }}
                className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer active:scale-[0.985] ${
                  importMode === 'replace'
                    ? 'border-rose-500/80 bg-rose-950/30 text-rose-200 font-semibold shadow-sm'
                    : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-neutral-200 hover:border-rose-500/40 hover:bg-neutral-900/80'
                }`}
              >
                <div className="font-semibold text-neutral-200">{t.settings.data.modeReplace}</div>
                <div className="text-[10px] text-neutral-400 mt-0.5">{t.settings.data.modeReplaceDesc}</div>
              </button>
            </div>

            {/* Sélecteur de fichier */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              id="backup-file-upload"
            />

            {!selectedFile ? (
              <label
                htmlFor="backup-file-upload"
                className="flex flex-col items-center justify-center p-6 border border-dashed border-neutral-800 hover:border-neutral-700 rounded-2xl bg-neutral-900/30 cursor-pointer transition-colors group"
              >
                <FileJson className="w-8 h-8 text-neutral-500 group-hover:text-indigo-400 transition-colors mb-2" />
                <span className="text-xs font-medium text-neutral-300">
                  {isEn ? 'Click to select a .json file' : 'Cliquez pour choisir un fichier .json'}
                </span>
                <span className="text-[10px] text-neutral-500 mt-1">Ex: stagecleared-backup-2026-11-08.json</span>
              </label>
            ) : (
              <div className="p-3.5 rounded-2xl border border-neutral-800 bg-neutral-900/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileJson className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span className="text-xs font-medium text-neutral-200 truncate">{selectedFile.name}</span>
                  </div>
                  <button
                    onClick={handleResetFileInput}
                    className="text-neutral-500 hover:text-rose-400 text-xs px-2 py-0.5"
                  >
                    {isEn ? 'Change' : 'Changer'}
                  </button>
                </div>

                {previewInfo && (
                  <div className="flex items-center gap-3 text-[11px] text-neutral-400 bg-neutral-950/60 p-2 rounded-lg border border-neutral-800/60">
                    <span>
                      🎮 <strong className="text-neutral-200">{previewInfo.gamesCount}</strong>{' '}
                      {isEn ? 'games detected' : 'jeux détectés'}
                    </span>
                    <span>•</span>
                    <span>
                      🏆 <strong className="text-neutral-200">{previewInfo.predictionsCount}</strong>{' '}
                      {isEn ? 'TGA votes' : 'votes TGA'}
                    </span>
                  </div>
                )}

                <Button
                  onClick={handleRunImport}
                  disabled={isImporting || !fileContent}
                  className="w-full h-9 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 rounded-xl"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{isEn ? 'Restoring in progress...' : 'Restauration en cours...'}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.settings.data.runImportBtn}</span>
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Résultat d'importation */}
            {importResult && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 animate-in fade-in duration-200 ${
                  importResult.success
                    ? 'border-emerald-800/60 bg-emerald-950/40 text-emerald-300'
                    : 'border-rose-800/60 bg-rose-950/40 text-rose-300'
                }`}
              >
                {importResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">{importResult.message}</div>
                  {importResult.success && (
                    <div className="text-[11px] text-emerald-400/80 mt-0.5">
                      {importResult.importedGames} {isEn ? 'game(s)' : 'jeu(x)'} {isEn ? 'and' : 'et'}{' '}
                      {importResult.importedPredictions}{' '}
                      {isEn ? 'vote(s) imported into your IndexedDB.' : 'vote(s) intégrés à votre IndexedDB.'}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="p-3.5 border-t border-neutral-800/80 bg-neutral-900/50 flex items-center justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs border-neutral-800 text-neutral-300 hover:text-white"
          >
            {t.common.close}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
