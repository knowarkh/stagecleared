import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusDot } from '@/components/ui/status-dot';
import { Switch } from '@/components/ui/switch';
import { useAppSettings, PRIMARY_PALETTES, type PrimaryColor, type ThemeMode } from '@/lib/theme';
import { DEFAULT_PLATFORM_OPTIONS, type UserGame } from '@/types/game';
import { downloadBackupFile, importBackupJson, type ImportResult } from '@/db/backup';
import { useLibraryStats } from '@/db/hooks';
import { clearAllLocalData, updateGame } from '@/db/operations';
import { getIgdbGameById } from '@/services/igdb';
import { db } from '@/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { openKonamiPad } from '@/lib/konami';
import {
  APP_CHANGELOG,
  getReleaseChannel,
  type ChangelogChangeType,
  type ReleaseChannel,
} from '@/data/changelog';
import { FEATURE_FLAGS } from '@/lib/feature-flags';
import { GithubIcon } from '@/components/brand/github-icon';
import { ContactSupportSection } from './contact-support-section';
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
  ArrowLeft,
  Moon,
  Sun,
  Laptop,
  Home,
  Compass,
  Globe,
  History,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react';

const GITHUB_REPO_URL = 'https://github.com/knowarkh/stagecleared';

const CHANNEL_BADGE_STYLES: Record<ReleaseChannel, string> = {
  alpha: 'border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/10',
  beta: 'border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10',
  rc: 'border-sky-500/40 text-sky-600 dark:text-sky-400 bg-sky-500/10',
  stable: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
};

const CHANGE_TYPE_STYLES: Record<ChangelogChangeType, string> = {
  feat: 'bg-brand/15 text-brand border-brand/30',
  fix: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  perf: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  docs: 'bg-muted text-muted-foreground border-border',
};

export type SettingsTab = 'appearance' | 'preferences' | 'data' | 'about' | 'contact';

interface SettingsViewProps {
  onBackToLibrary?: () => void;
  initialTab?: SettingsTab;
  onTabChange?: (tab: SettingsTab) => void;
}

export function SettingsView({
  onBackToLibrary,
  initialTab = 'appearance',
  onTabChange,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [showAllChangelog, setShowAllChangelog] = useState(false);
  const [versionTapCount, setVersionTapCount] = useState(0);
  const versionTapTimerRef = useRef<number | null>(null);
  const { settings, updateSettings, resolvedTheme } = useAppSettings();
  const { t, language, setLanguage, resolvedLanguage, formatDate } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  // Force le retour en haut de page à chaque changement d'onglet
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (versionTapTimerRef.current) {
        window.clearTimeout(versionTapTimerRef.current);
      }
    };
  }, []);

  const handleVersionTap = () => {
    if (versionTapTimerRef.current) {
      window.clearTimeout(versionTapTimerRef.current);
    }

    const nextCount = versionTapCount + 1;
    if (nextCount >= 7) {
      setVersionTapCount(0);
      openKonamiPad();
      return;
    }

    setVersionTapCount(nextCount);
    versionTapTimerRef.current = window.setTimeout(() => {
      setVersionTapCount(0);
    }, 2000);
  };

  const appVersion = __APP_VERSION__;
  const buildYear = __BUILD_YEAR__;
  const buildDate = __BUILD_DATE__;
  const commitSha = __GIT_COMMIT_SHA__;
  const releaseChannel = getReleaseChannel(appVersion);
  const visibleReleases = showAllChangelog ? APP_CHANGELOG : APP_CHANGELOG.slice(0, 1);

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
    { id: 'appearance', label: t.settings.tabs.appearance, icon: Palette },
    { id: 'preferences', label: t.settings.tabs.preferences, icon: Sliders },
    { id: 'data', label: t.settings.tabs.data, icon: HardDrive },
    { id: 'about', label: t.settings.tabs.about, icon: Info },
    { id: 'contact', label: t.settings.tabs.contact, icon: MessageSquare },
  ];

  const themeOptions: Array<{
    id: ThemeMode;
    label: string;
    badge: string;
    icon: typeof Moon;
    description: string;
  }> = [
    {
      id: 'dark',
      label: t.settings.appearance.darkLabel,
      badge: t.settings.appearance.darkBadge,
      icon: Moon,
      description: t.settings.appearance.darkDesc,
    },
    {
      id: 'light',
      label: t.settings.appearance.lightLabel,
      badge: t.settings.appearance.lightBadge,
      icon: Sun,
      description: t.settings.appearance.lightDesc,
    },
    {
      id: 'system',
      label: t.settings.appearance.systemLabel,
      badge: t.settings.appearance.systemBadge,
      icon: Laptop,
      description: t.settings.appearance.systemDesc,
    },
  ];

  // Données et statistiques de la base locale
  const stats = useLibraryStats();
  const predictionsCount = useLiveQuery(() => db.predictions.count()) ?? 0;
  const allGames = useLiveQuery(() => db.games.toArray()) ?? [];

  // Détection des jeux existants ayant des métadonnées manquantes
  const incompleteGames = allGames.filter(
    (g) =>
      (!g.developers?.length || !g.publishers?.length || g.criticRating === undefined) &&
      Boolean(g.igdbId)
  );

  // État pour l'enrichissement des métadonnées IGDB
  const [isEnriching, setIsEnriching] = useState<boolean>(false);
  const [enrichProgress, setEnrichProgress] = useState<{ current: number; total: number } | null>(null);

  const handleEnrichIncompleteGames = async () => {
    if (incompleteGames.length === 0 || isEnriching) return;
    setIsEnriching(true);
    setEnrichProgress({ current: 0, total: incompleteGames.length });
    haptics.selection();

    let updatedCount = 0;
    try {
      for (let i = 0; i < incompleteGames.length; i++) {
        const game = incompleteGames[i];
        setEnrichProgress({ current: i + 1, total: incompleteGames.length });

        try {
          const fresh = await getIgdbGameById(game.igdbId);
          if (fresh) {
            const updates: Partial<UserGame> = {};

            // ⚠️ RÈGLE D'OR : On ne complète QUE ce qui manque, JAMAIS on n'écrase les données utilisateur
            if ((!game.developers || game.developers.length === 0) && fresh.developers?.length) {
              updates.developers = fresh.developers;
            }
            if ((!game.publishers || game.publishers.length === 0) && fresh.publishers?.length) {
              updates.publishers = fresh.publishers;
            }
            if (game.criticRating === undefined && fresh.criticRating !== undefined) {
              updates.criticRating = fresh.criticRating;
            }
            if ((!game.genres || game.genres.length === 0) && fresh.genres?.length) {
              updates.genres = fresh.genres;
            }

            if (Object.keys(updates).length > 0 && game.id) {
              await updateGame(game.id, updates);
              updatedCount++;
            }
          }
        } catch (itemErr) {
          console.warn(`Erreur enrichissement pour ${game.title}:`, itemErr);
        }

        // Petit délai de 80ms pour lisser les requêtes IGDB
        await new Promise((r) => setTimeout(r, 80));
      }

      haptics.success();
      toast.success(
        isEn
          ? `${updatedCount} game(s) successfully enriched with IGDB metadata!`
          : `${updatedCount} jeu(x) enrichi(s) avec succès depuis IGDB !`,
        {
          description: isEn
            ? 'Personal ratings, notes and statuses remained untouched.'
            : 'Vos notes, statuts et temps de jeu personnels ont été préservés intacts.',
        }
      );
    } catch (err) {
      console.error('Erreur globale enrichissement:', err);
      toast.error(isEn ? 'Failed to enrich metadata' : 'Erreur lors de l\'enrichissement');
    } finally {
      setIsEnriching(false);
      setEnrichProgress(null);
    }
  };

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
    try {
      await downloadBackupFile();
      toast.success('Sauvegarde exportée', {
        description: 'Le fichier stagecleared-backup.json a été téléchargé avec succès.',
      });
      setExportNotice(true);
      setTimeout(() => setExportNotice(false), 3000);
    } catch (err) {
      console.error('Erreur export sauvegarde:', err);
      toast.error('Échec de l\'exportation', {
        description: 'Impossible de générer le fichier de sauvegarde JSON.',
      });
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
          message: "Le fichier sélectionné n'est pas un JSON valide.",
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
        toast.success('Données restaurées', {
          description: result.message,
        });
        setSelectedFile(null);
        setFileContent(null);
        setPreviewInfo(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        toast.error('Échec de l\'import', {
          description: result.message,
        });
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
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* 1. Bouton Retour en haut, découplé de la card */}
      {onBackToLibrary && (
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBackToLibrary}
            className="group -ml-2 text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 rounded-xl px-3 py-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            <span>Retour à la ludothèque</span>
          </Button>
        </div>
      )}

      {/* 2. En-tête concis */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center text-brand shrink-0 shadow-sm">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t.settings.title}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t.settings.subtitle}
          </p>
        </div>
      </div>

      {/* 3. Navigation par onglets responsive (Mobile swipe rail / Desktop grille équilibrée) */}
      <div className="p-1.5 bg-muted/70 border border-border rounded-2xl shadow-xs">
        <div className="flex sm:grid sm:grid-cols-5 gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  onTabChange?.(tab.id);
                }}
                className={`group min-h-[46px] sm:min-h-[40px] px-4 py-2.5 sm:px-3 sm:py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 shrink-0 sm:shrink cursor-pointer active:scale-[0.985] ${
                  isActive
                    ? 'bg-card text-foreground font-bold shadow-sm border border-border/80'
                    : 'text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20'
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-brand' : 'text-muted-foreground group-hover:text-brand'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenu de l'onglet actif */}
      <div className="space-y-6">
        {/* ONGLET 1 : APPARENCE */}
        {activeTab === 'appearance' && (
          <div className="space-y-6">
            {/* Mode d'affichage avec 3 options : Sombre, Clair, Système */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  {t.settings.appearance.themeTitle}
                  <Badge variant="readonly" className="text-[10px] py-0.5 px-2 border-border flex items-center gap-1.5">
                    <StatusDot
                      size="sm"
                      variant={settings.theme === 'system' ? 'blue' : settings.theme === 'dark' ? 'zinc' : 'amber'}
                    />
                    <span>
                      {settings.theme === 'system'
                        ? `${t.settings.appearance.systemLabel} (${resolvedTheme === 'dark' ? t.settings.appearance.darkLabel : t.settings.appearance.lightLabel})`
                        : settings.theme === 'dark'
                        ? t.settings.appearance.darkBadge
                        : t.settings.appearance.lightBadge}
                    </span>
                  </Badge>
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.appearance.themeDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {themeOptions.map((opt) => {
                  const isSelected = settings.theme === opt.id;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ theme: opt.id });
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-foreground bg-muted/80 shadow-md ring-2 ring-brand/30'
                          : 'border-border bg-card hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-brand/15 text-brand border border-brand/30'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-foreground" />}
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-foreground">{opt.label}</span>
                          <span className="text-[10px] text-muted-foreground">({opt.badge})</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sélecteur de couleur Primary */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-4">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand" />
                  Couleur d'Accentuation Principale (Primary)
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Personnalisez les halos, boutons, jauges et le médaillon du logo officiel en temps réel.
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
                        updateSettings({ primaryColor: pal.id as PrimaryColor });
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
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
            {/* Langue de l'interface (FR / EN / Système) */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-brand" />
                  {t.settings.preferences.languageTitle}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.preferences.languageDesc}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setLanguage('fr');
                  }}
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    language === 'fr'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>🇫🇷</span>
                  <span>{t.settings.preferences.langFr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanguage('en');
                  }}
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    language === 'en'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>🇬🇧</span>
                  <span>{t.settings.preferences.langEn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanguage('system');
                  }}
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    language === 'system'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>🌐</span>
                  <span>{t.settings.preferences.langSystem}</span>
                </button>
              </div>
            </div>

            {/* Écran de Démarrage (Vue au démarrage) */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Home className="w-4 h-4 text-brand" />
                  {t.settings.preferences.startViewTitle}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.preferences.startViewDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-muted p-1 rounded-xl border border-border self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultStartView: 'home' });
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    (settings.defaultStartView || 'home') === 'home'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Home className="w-3 h-3 text-brand" />
                  <span>{t.settings.preferences.viewHome}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultStartView: 'library' });
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    settings.defaultStartView === 'library'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Gamepad2 className="w-3 h-3 text-brand" />
                  <span>{t.settings.preferences.viewLibrary}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultStartView: 'radar' });
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors ${
                    settings.defaultStartView === 'radar'
                      ? 'bg-card text-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Compass className="w-3 h-3 text-brand" />
                  <span>{t.settings.preferences.viewRadar}</span>
                </button>
              </div>
            </div>

            {/* Module The Game Awards & Événements */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  {isEn ? 'The Game Awards Module' : 'Module The Game Awards'}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isEn
                    ? 'Show or hide The Game Awards tab and predictions (ideal if you only use the app as a personal video game tracker).'
                    : 'Affiche ou masque l’onglet The Game Awards et ses pronostics (idéal si vous utilisez l\'application uniquement comme un tracker de jeux personnel).'}
                </p>
              </div>
              <Switch
                checked={settings.enableTgaModule !== false}
                onCheckedChange={(checked) => updateSettings({ enableTgaModule: checked })}
                aria-label={isEn ? 'Toggle The Game Awards module' : 'Bascule du module The Game Awards'}
              />
            </div>

            {/* Plateforme préférée par défaut */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-2">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-brand" />
                  Plateforme Préférée par Défaut
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {settings.defaultPlatform === 'Aucune'
                    ? 'Aucune sélection automatique (utilise la première plateforme du catalogue IGDB).'
                    : `Présélectionne automatiquement « ${settings.defaultPlatform} » lors de l'ajout d'un jeu.`}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2">
                {DEFAULT_PLATFORM_OPTIONS.map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => {
                      updateSettings({ defaultPlatform: plat });
                    }}
                    className={`text-xs px-2.5 py-1 rounded-xl border transition-all ${
                      settings.defaultPlatform === plat
                        ? 'bg-foreground text-background font-semibold border-foreground shadow-sm'
                        : 'bg-card text-muted-foreground hover:text-foreground border-border'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>

            {/* Tri par défaut du Radar */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-brand" />
                  {t.settings.preferences.radarSortTitle}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.preferences.radarSortDesc}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultRadarSort: 'hypes' });
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                    settings.defaultRadarSort === 'hypes'
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Flame className="w-3 h-3 text-amber-500" /> Hypes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultRadarSort: 'date' });
                  }}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                    settings.defaultRadarSort === 'date'
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Calendar className="w-3 h-3" /> Date
                </button>
              </div>
            </div>

            {/* Double Jauge & Delta Critique */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand" />
                  {t.settings.preferences.deltaTitle}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.preferences.deltaDesc}
                </p>
              </div>
              <Switch
                checked={settings.showDelta}
                onCheckedChange={(checked) => updateSettings({ showDelta: checked })}
                aria-label={t.settings.preferences.deltaTitle}
              />
            </div>

            {/* Options Bilan Annuel Game Wrapped */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-4">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Palette className="w-4 h-4 text-brand" />
                  Bilan Annuel Game Wrapped (Export HD)
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Personnalisez l'ambiance par défaut et le contenu affiché sur votre carte de rétrospective.
                </p>
              </div>

              <div className="space-y-3 pt-1 border-t border-border/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-xs text-foreground font-medium">
                    Ambiance de fond par défaut
                  </div>
                  <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border self-start sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ wrappedTheme: 'dark' });
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg font-medium transition-colors ${
                        settings.wrappedTheme === 'dark'
                          ? 'bg-card text-foreground font-semibold shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Obsidian Sombre
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ wrappedTheme: 'brand' });
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                        settings.wrappedTheme === 'brand'
                          ? 'bg-brand text-white font-semibold shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-current shadow-xs" />
                      <span>Couleur Thème</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-xs text-foreground font-medium">Afficher le temps de jeu</div>
                    <div className="text-[11px] text-muted-foreground">Inclure le total d'heures estimées dans le bilan</div>
                  </div>
                  <Switch
                    checked={settings.wrappedShowHours !== false}
                    onCheckedChange={(checked) => updateSettings({ wrappedShowHours: checked })}
                    aria-label="Afficher le temps de jeu sur le Wrapped"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-xs text-foreground font-medium">Afficher la plateforme reine</div>
                    <div className="text-[11px] text-muted-foreground">Mettre en avant la console ou machine dominante</div>
                  </div>
                  <Switch
                    checked={settings.wrappedShowPlatform !== false}
                    onCheckedChange={(checked) => updateSettings({ wrappedShowPlatform: checked })}
                    aria-label="Afficher la plateforme reine sur le Wrapped"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-xs text-foreground font-medium">Afficher les divergences critiques</div>
                    <div className="text-[11px] text-muted-foreground">Mettre en avant le Jeu Totem et la Désillusion</div>
                  </div>
                  <Switch
                    checked={settings.wrappedShowDelta !== false}
                    onCheckedChange={(checked) => updateSettings({ wrappedShowDelta: checked })}
                    aria-label="Afficher les divergences critiques sur le Wrapped"
                  />
                </div>
              </div>
            </div>

            {/* Retours Haptiques (Vibrations mobiles) */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Vibrate className="w-4 h-4 text-brand" />
                  {t.settings.preferences.hapticsTitle}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.settings.preferences.hapticsDesc}
                </p>
              </div>
              <Switch
                checked={settings.enableHaptics}
                onCheckedChange={(checked) => {
                  updateSettings({ enableHaptics: checked });
                  if (checked) {
                    haptics.toggle();
                  }
                }}
                aria-label={t.settings.preferences.hapticsTitle}
              />
            </div>
          </div>
        )}

        {/* ONGLET 3 : DONNÉES */}
        {activeTab === 'data' && (
          <div className="space-y-6">
            {/* Statistiques locales */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm">
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5 text-brand" />
                  Jeux enregistrés
                </div>
                <div className="text-xl font-bold mt-1 text-foreground">
                  {stats?.totalGames || 0}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm">
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  Pronostics TGA
                </div>
                <div className="text-xl font-bold mt-1 text-foreground">
                  {predictionsCount}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm col-span-2 sm:col-span-1">
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-blue-500" />
                  Moteur Local
                </div>
                <div className="text-xs font-semibold mt-1 text-foreground">
                  Dexie / IndexedDB
                </div>
              </div>
            </div>

            {/* Maintenance & Auto-Enrichissement des Métadonnées IGDB */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-brand" />
                    <h4 className="text-sm font-semibold">
                      {isEn ? 'IGDB Metadata Auto-Enrichment' : 'Auto-Enrichissement des Métadonnées IGDB'}
                    </h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {isEn
                      ? 'Fetch missing studios, publishers and press scores for your existing games. Your personal ratings, reviews, playtime and statuses will never be touched.'
                      : 'Complétez les studios, éditeurs et notes presse manquants pour tous vos jeux existants. Vos notes, statuts, dates et critiques personnelles sont rigoureusement préservés.'}
                  </p>
                </div>

                <Button
                  size="sm"
                  onClick={handleEnrichIncompleteGames}
                  disabled={incompleteGames.length === 0 || isEnriching}
                  className="bg-brand hover:brightness-110 text-white flex items-center gap-2 text-xs rounded-xl shadow-md shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {isEnriching ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {enrichProgress
                          ? `${enrichProgress.current}/${enrichProgress.total}`
                          : isEn
                          ? 'Enriching...'
                          : 'Enrichissement...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {incompleteGames.length > 0
                          ? isEn
                            ? `Enrich (${incompleteGames.length} games)`
                            : `Compléter (${incompleteGames.length} jeux)`
                          : isEn
                          ? 'All up to date'
                          : 'Tout est à jour'}
                      </span>
                    </>
                  )}
                </Button>
              </div>

              {/* Statut synthétique */}
              <div className="flex items-center gap-2 pt-1 text-xs">
                {incompleteGames.length > 0 ? (
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium">
                    {incompleteGames.length} {isEn ? 'game(s) with missing metadata' : 'jeu(x) avec crédits ou note presse manquants'}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                    <Check className="w-3 h-3" />
                    <span>{isEn ? 'All library metadata 100% complete' : 'Toutes les métadonnées de votre ludothèque sont complètes'}</span>
                  </Badge>
                )}
              </div>
            </div>

            {/* Export JSON */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold">Exporter une Sauvegarde Complète</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Téléchargez un fichier JSON universel contenant toute votre bibliothèque et vos votes.
                </p>
              </div>
              <Button
                size="sm"
                onClick={handleExport}
                className="bg-brand hover:brightness-110 text-white flex items-center gap-1.5 text-xs rounded-xl shadow-md shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter JSON</span>
              </Button>
            </div>

            {exportNotice && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center">
                ✨ Fichier de sauvegarde téléchargé avec succès !
              </div>
            )}

            {/* Import JSON */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-4">
              <div>
                <h4 className="text-sm font-semibold">Restaurer ou Importer un Fichier JSON</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Importez une sauvegarde issue de StageCleared pour la transférer sur cet appareil.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-muted hover:bg-muted/80 text-foreground text-xs font-medium transition-colors"
                >
                  <FileJson className="w-4 h-4 text-brand" />
                  <span>{selectedFile ? selectedFile.name : 'Choisir un fichier JSON...'}</span>
                </label>

                {previewInfo && (
                  <div className="flex items-center gap-2">
                    <div className="inline-flex p-1 bg-muted rounded-xl border border-border">
                      <button
                        type="button"
                        onClick={() => {
                          setImportMode('merge');
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                          importMode === 'merge'
                            ? 'bg-card text-foreground font-semibold shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Fusionner
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImportMode('replace');
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                          importMode === 'replace'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Écraser
                      </button>
                    </div>

                    <Button
                      size="sm"
                      disabled={isImporting}
                      onClick={handleRunImport}
                      className="bg-brand hover:brightness-110 text-white flex items-center gap-1 text-xs rounded-xl h-9"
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
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {importResult.message}
                </div>
              )}
            </div>

            {/* Zone de Danger */}
            <div className="p-5 rounded-3xl border border-rose-500/20 bg-rose-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-rose-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Réinitialisation Locale
                </h4>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Efface tous les jeux et pronostics de la base IndexedDB locale de votre navigateur.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleClearAll}
                className="text-xs border-rose-500/30 text-rose-500 hover:bg-rose-500/10 rounded-xl shrink-0"
              >
                Tout effacer
              </Button>
            </div>
          </div>
        )}

        {/* ONGLET 4 : À PROPOS */}
        {activeTab === 'about' && (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-foreground">StageCleared PWA</h4>
                  <button
                    type="button"
                    onClick={handleVersionTap}
                    title={t.easterEgg.versionTapTitle}
                    className="text-left text-xs text-muted-foreground hover:text-foreground font-mono transition-colors select-none cursor-pointer block"
                  >
                    {t.settings.about.version} {appVersion} • Local-First • © {buildYear} ({t.settings.about.license})
                  </button>
                  {versionTapCount >= 3 && versionTapCount < 7 && (
                    <p className="text-[11px] font-mono text-brand animate-in fade-in duration-150">
                      {t.easterEgg.versionTapHint(7 - versionTapCount)}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground/80 font-mono">
                    {t.settings.about.buildLabel} {formatDate(buildDate, { year: 'numeric', month: 'short', day: 'numeric' })}
                    {commitSha ? ` • #${commitSha}` : ''}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge
                    variant="readonly"
                    className={`${CHANNEL_BADGE_STYLES[releaseChannel]} text-xs`}
                  >
                    {t.settings.about.channels[releaseChannel]}
                  </Badge>
                  {settings.unlockedRetroSkin && (
                    <button
                      type="button"
                      onClick={() => {
                        openKonamiPad();
                      }}
                      title={t.easterEgg.padTitle}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-cyan-400/50 bg-cyan-500/10 text-cyan-500 dark:text-cyan-300 font-mono text-[10px] font-bold hover:bg-cyan-500/20 transition-colors cursor-pointer"
                    >
                      <Gamepad2 className="w-3 h-3" />
                      <span>{t.easterEgg.retroUnlockedBadge}</span>
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t.settings.about.appDescription}
              </p>
            </div>

            {/* Notes de version dynamiques */}
            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-brand" />
                    {t.settings.about.changelogTitle}
                  </h5>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {t.settings.about.changelogSubtitle}
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  {/* Lien Dépôt GitHub (désactivé pour le moment tant que le dépôt est en phase bêta privée) */}
                  {FEATURE_FLAGS.publicRepoLinks ? (
                    <a
                      href={GITHUB_REPO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-medium transition-colors shadow-2xs"
                    >
                      <GithubIcon className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                    </a>
                  ) : (
                    <span
                      aria-disabled="true"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-border/70 bg-muted/60 text-muted-foreground text-xs font-medium cursor-not-allowed select-none opacity-80 shadow-2xs"
                      title={isEn ? 'Public repository will open with the v1.0 release' : 'Dépôt public disponible à la sortie v1.0'}
                    >
                      <GithubIcon className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-background text-muted-foreground border border-border/80">
                        {isEn ? 'Soon' : 'Bientôt'}
                      </span>
                    </span>
                  )}

                  {APP_CHANGELOG.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAllChangelog((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline shrink-0 ml-1"
                    >
                      <span>
                        {showAllChangelog ? t.settings.about.showLatestOnly : t.settings.about.showAllReleases}
                      </span>
                      {showAllChangelog ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {visibleReleases.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t.settings.about.changelogEmpty}</p>
              ) : (
                <div className="space-y-3">
                  {visibleReleases.map((release) => {
                    const isCurrent = release.version === appVersion;
                    return (
                      <div
                        key={release.version}
                        className="rounded-2xl border border-border/80 bg-muted/30 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold font-mono text-foreground">
                              v{release.version}
                            </span>
                            {isCurrent && (
                              <Badge
                                variant="readonly"
                                className="text-[10px] px-1.5 py-0 border-brand/30 bg-brand/10 text-brand flex items-center gap-1"
                              >
                                <StatusDot variant="brand" size="sm" pulse />
                                <span>{t.settings.about.changelogCurrentBadge}</span>
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {formatDate(release.date, { year: 'numeric', month: 'short', day: 'numeric' })}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-foreground">
                          {release.title[resolvedLanguage]}
                        </p>

                        <ul className="space-y-1.5">
                          {release.changes.map((item, idx) => (
                            <li key={`${release.version}-${idx}`} className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
                              <span
                                className={`mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide shrink-0 ${CHANGE_TYPE_STYLES[item.type]}`}
                              >
                                {t.settings.about.changelogTypes[item.type]}
                              </span>
                              <span>{item[resolvedLanguage]}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-2.5">
              <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t.settings.about.architectureTitle}
              </h5>
              <ul className="text-xs text-muted-foreground space-y-2">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span><strong>{t.settings.about.localFirstTitle} :</strong> {t.settings.about.localFirstDesc}</span>
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span><strong>{t.settings.about.igdbTitle} :</strong> {t.settings.about.igdbDesc}</span>
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span><strong>{t.settings.about.exportTitle} :</strong> {t.settings.about.exportDesc}</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ONGLET 5 : CONTACT, RETOURS & SOUTIEN */}
        {activeTab === 'contact' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <ContactSupportSection />
          </div>
        )}
      </div>
    </div>
  );
}
