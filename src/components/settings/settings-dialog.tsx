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
import { useAppSettings, PRIMARY_PALETTES, type PrimaryColor } from '@/lib/theme';
import { JoystickThemeSwitch } from '@/components/ui/joystick-theme-switch';
import { downloadBackupFile, importBackupJson, type ImportResult } from '@/db/backup';
import { useLibraryStats } from '@/db/hooks';
import { clearAllLocalData } from '@/db/operations';
import { db } from '@/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { haptics } from '@/lib/haptics';
import {
  Palette,
  Sliders,
  Settings,
  HardDrive,
  Info,
  Check,
  Download,
  Upload,
  AlertTriangle,
  FileJson,
  Loader2,
  Gamepad2,
  Trophy,
  Sparkles,
  ShieldCheck,
  Vibrate,
  Activity,
  Flame,
  Calendar,
  ExternalLink,
} from 'lucide-react';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SettingsTab = 'appearance' | 'preferences' | 'data' | 'about';

const PLATFORM_OPTIONS = ['PC', 'PlayStation 5', 'Nintendo Switch 2', 'Nintendo Switch', 'Xbox Series X|S', 'Steam Deck', 'Rétro'];

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const { settings, updateSettings, isDark } = useAppSettings();

  // Données et statistiques de la base locale
  const stats = useLibraryStats();
  const predictionsCount = useLiveQuery(() => db.predictions.count()) ?? 0;

  // État pour l'import de données
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState<{ gamesCount: number; predictionsCount: number } | null>(null);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [exportNotice, setExportNotice] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    haptics.selection();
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

    haptics.selection();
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
        'ATTENTION : Le mode "Écraser" va effacer vos jeux et pronostics actuels avant d\'importer ce fichier. Souhaitez-vous continuer ?'
      );
      if (!confirmReplace) return;
    }

    setIsImporting(true);
    try {
      const result = await importBackupJson(fileContent, importMode);
      setImportResult(result);
      if (result.success) {
        haptics.success();
        setSelectedFile(null);
        setFileContent(null);
        setPreviewInfo(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        haptics.warning();
      }
    } catch (err) {
      setImportResult({
        success: false,
        importedGames: 0,
        importedPredictions: 0,
        message: err instanceof Error ? err.message : 'Erreur inattendue.',
      });
      haptics.warning();
    } finally {
      setIsImporting(false);
    }
  };

  const handleClearAll = async () => {
    haptics.warning();
    const confirmed = window.confirm(
      'Action irréversible : Voulez-vous vraiment effacer l\'intégralité de vos jeux et pronostics locaux ? Pensez à faire une sauvegarde avant.'
    );
    if (!confirmed) return;

    const secondConfirm = window.confirm('Confirmez-vous la remise à zéro complète ?');
    if (secondConfirm) {
      await clearAllLocalData();
      haptics.success();
      alert('Toutes les données locales ont été réinitialisées.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl">
        <DialogHeader className="p-4 sm:p-6 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight">
                Paramètres & Personnalisation
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Apparence, préférences de notation, sauvegardes et souveraineté locale.
              </DialogDescription>
            </div>
          </div>

          {/* Navigation par onglets */}
          <div className="flex items-center gap-1 mt-4 p-1 bg-muted rounded-xl overflow-x-auto">
            <button
              onClick={() => {
                haptics.selection();
                setActiveTab('appearance');
              }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
                activeTab === 'appearance'
                  ? 'bg-card text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Apparence</span>
            </button>

            <button
              onClick={() => {
                haptics.selection();
                setActiveTab('preferences');
              }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
                activeTab === 'preferences'
                  ? 'bg-card text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Préférences</span>
            </button>

            <button
              onClick={() => {
                haptics.selection();
                setActiveTab('data');
              }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
                activeTab === 'data'
                  ? 'bg-card text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Données</span>
            </button>

            <button
              onClick={() => {
                haptics.selection();
                setActiveTab('about');
              }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
                activeTab === 'about'
                  ? 'bg-card text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>À Propos</span>
            </button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* ONGLET 1 : APPARENCE */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              {/* Thème avec switch Joystick */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    Mode d'Affichage
                    <Badge variant="outline" className="text-[10px] py-0 border-border">
                      {isDark ? 'OLED Midnight' : 'Studio Clean'}
                    </Badge>
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {isDark
                      ? 'Fond noir profond préservant les écrans OLED et le confort nocturne.'
                      : 'Fond blanc albâtre doux, contrastes équilibrés façon Nintendo eShop.'}
                  </p>
                </div>
                <div className="shrink-0 ml-4">
                  <JoystickThemeSwitch size="md" />
                </div>
              </div>

              {/* Sélecteur de couleur Primary */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-brand" />
                    Couleur d'Accentuation Principale (Primary)
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Personnalisez les halos, boutons, jauges et le médaillon du logo officiel.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {PRIMARY_PALETTES.map((pal) => {
                    const isSelected = settings.primaryColor === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => {
                          haptics.selection();
                          updateSettings({ primaryColor: pal.id as PrimaryColor });
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-foreground bg-muted/80 shadow-md ring-2 ring-brand/30'
                            : 'border-border bg-card hover:bg-muted/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-5 h-5 rounded-full shadow-inner border border-white/20 shrink-0"
                            style={{ backgroundColor: pal.colorHex }}
                          />
                          {isSelected && <Check className="w-4 h-4 text-foreground" />}
                        </div>
                        <div className="mt-3">
                          <div className="text-xs font-bold text-foreground">{pal.label}</div>
                          <div className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
                            {pal.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ONGLET 2 : PRÉFÉRENCES */}
          {activeTab === 'preferences' && (
            <div className="space-y-4">
              {/* Plateforme préférée par défaut */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-brand" />
                      Plateforme Préférée par Défaut
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Présélectionnée automatiquement lors de l'ajout d'un jeu à la bibliothèque.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2">
                  {PLATFORM_OPTIONS.map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        updateSettings({ defaultPlatform: plat });
                      }}
                      className={`text-xs px-2.5 py-1 rounded-xl border transition-all ${
                        settings.defaultPlatform === plat
                          ? 'bg-foreground text-background font-semibold border-foreground'
                          : 'bg-card text-muted-foreground hover:text-foreground border-border'
                      }`}
                    >
                      {plat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Retours Haptiques (Vibrations mobiles) */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Vibrate className="w-4 h-4 text-brand" />
                    Retours Haptiques Tactiles
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Micro-vibrations lors des votes, slider de note et clics de navigation sur mobile.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.enableHaptics}
                  onClick={() => {
                    haptics.selection();
                    updateSettings({ enableHaptics: !settings.enableHaptics });
                  }}
                  className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                    settings.enableHaptics ? 'bg-brand' : 'bg-muted-foreground/30'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                      settings.enableHaptics ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Tri par défaut du Radar */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-brand" />
                    Tri par Défaut du Radar de Sorties
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {settings.defaultRadarSort === 'hypes'
                      ? 'Les titres les plus attendus (GTA 6...) apparaissent au sommet.'
                      : 'Les sorties des prochains jours apparaissent dans l\'ordre chronologique.'}
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-card p-1 rounded-xl border border-border">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      updateSettings({ defaultRadarSort: 'hypes' });
                    }}
                    className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                      settings.defaultRadarSort === 'hypes'
                        ? 'bg-foreground text-background font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Flame className="w-3 h-3 text-amber-500" /> Hypes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      updateSettings({ defaultRadarSort: 'date' });
                    }}
                    className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                      settings.defaultRadarSort === 'date'
                        ? 'bg-foreground text-background font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Calendar className="w-3 h-3" /> Date
                  </button>
                </div>
              </div>

              {/* Double Jauge & Delta Critique */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-brand" />
                    Calcul de l'Indice de Divergence Critique (Δ)
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Compare votre note à la moyenne presse IGDB (+10 coup de cœur, -10 sévérité).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showDelta}
                  onClick={() => {
                    haptics.selection();
                    updateSettings({ showDelta: !settings.showDelta });
                  }}
                  className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                    settings.showDelta ? 'bg-brand' : 'bg-muted-foreground/30'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                      settings.showDelta ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* ONGLET 3 : DONNÉES */}
          {activeTab === 'data' && (
            <div className="space-y-6">
              {/* Statistiques locales */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl border border-border bg-muted/30">
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-brand" />
                    Jeux enregistrés
                  </div>
                  <div className="text-xl font-bold mt-1 text-foreground">
                    {stats?.totalGames || 0}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl border border-border bg-muted/30">
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    Pronostics TGA
                  </div>
                  <div className="text-xl font-bold mt-1 text-foreground">
                    {predictionsCount}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl border border-border bg-muted/30 col-span-2 sm:col-span-1">
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-blue-500" />
                    Moteur Local
                  </div>
                  <div className="text-xs font-semibold mt-1 text-foreground">
                    Dexie / IndexedDB
                  </div>
                </div>
              </div>

              {/* Export JSON */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold">Exporter une Sauvegarde Complète</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Téléchargez un fichier JSON universel contenant toute votre bibliothèque.
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={handleExport}
                  className="bg-brand hover:brightness-110 text-white flex items-center gap-1.5 text-xs rounded-xl shadow-md"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter</span>
                </Button>
              </div>

              {exportNotice && (
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/40 text-emerald-400 text-xs font-medium text-center">
                  ✨ Fichier de sauvegarde téléchargé avec succès !
                </div>
              )}

              {/* Import JSON */}
              <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold">Restaurer ou Importer un Fichier JSON</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Importez une sauvegarde issue de StageCleared pour la transférer sur cet appareil.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                    id="settings-backup-input"
                  />
                  <label
                    htmlFor="settings-backup-input"
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card text-foreground hover:bg-muted text-xs font-medium transition-colors"
                  >
                    <FileJson className="w-4 h-4 text-brand" />
                    <span>{selectedFile ? selectedFile.name : 'Choisir un fichier JSON...'}</span>
                  </label>

                  {previewInfo && (
                    <div className="flex items-center gap-2">
                      <select
                        value={importMode}
                        onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                        className="text-xs bg-card border border-border rounded-xl px-2.5 py-1.5 text-foreground"
                      >
                        <option value="merge">Fusionner avec les données actuelles</option>
                        <option value="replace">Écraser et remplacer</option>
                      </select>

                      <Button
                        size="sm"
                        disabled={isImporting}
                        onClick={handleRunImport}
                        className="bg-brand hover:brightness-110 text-white flex items-center gap-1 text-xs rounded-xl"
                      >
                        {isImporting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>Importer</span>
                      </Button>
                    </div>
                  )}
                </div>

                {previewInfo && (
                  <div className="text-xs text-muted-foreground flex items-center gap-3">
                    <span>🎮 {previewInfo.gamesCount} jeu(x) détecté(s)</span>
                    <span>🏆 {previewInfo.predictionsCount} pronostic(s)</span>
                  </div>
                )}

                {importResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      importResult.success
                        ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400'
                        : 'bg-rose-950/40 border-rose-800/40 text-rose-300'
                    }`}
                  >
                    {importResult.message}
                  </div>
                )}
              </div>

              {/* Zone de Danger */}
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Réinitialisation Locale
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Efface tous les jeux et pronostics de la base IndexedDB locale.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleClearAll}
                  className="text-xs border-rose-800/50 text-rose-400 hover:bg-rose-950/40 rounded-xl"
                >
                  Tout effacer
                </Button>
              </div>
            </div>
          )}

          {/* ONGLET 4 : À PROPOS */}
          {activeTab === 'about' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">StageCleared PWA</h4>
                    <span className="text-xs text-muted-foreground font-mono">Version 1.2.0 • Local-First</span>
                  </div>
                  <Badge variant="outline" className="border-emerald-600/40 text-emerald-500 bg-emerald-950/20 text-xs">
                    Opérationnel
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  StageCleared est un tracker de ludothèque et bilan annuel souverain. Conçu sans compte utilisateur distant ni base de données cloud, toutes vos informations restent exclusivement sur votre appareil grâce à IndexedDB.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-2.5">
                <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Invariants d'Architecture
                </h5>
                <ul className="text-xs text-muted-foreground space-y-1.5">
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span><strong>Zéro Cloud DB :</strong> Données 100% privées stockées localement via Dexie.js.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span><strong>Proxy IGDB Sécurisé :</strong> Appels Twitch OAuth masqués par Serverless Edge.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span><strong>Export Visuel Client-Side :</strong> Génération HD Retina sans serveur Chromium.</span>
                  </li>
                </ul>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Conçu par Arnaud Collet</span>
                <a
                  href="https://github.com/knowarkh/stagecleared"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground flex items-center gap-1 transition-colors"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
