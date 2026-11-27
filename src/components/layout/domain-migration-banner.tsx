import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db';
import { downloadBackupFile } from '@/db/backup';
import {
  getDomainMigrationInfo,
  hasMigrationBackupExported,
  isMigrationBannerCollapsed,
  markMigrationBackupExported,
  setMigrationBannerCollapsed,
} from '@/lib/domain-migration';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import {
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Loader2,
  Smartphone,
} from 'lucide-react';

/**
 * Bandeau temporaire de migration de domaine (Local-First / Same-Origin Policy).
 * - Totalement dormant tant que `VITE_APP_URL` n'est pas configuré vers un domaine HTTPS personnalisé.
 * - S'affiche uniquement sur les anciennes origines `*.vercel.app` (ou en local via `?previewMigration=1`).
 * - Adapte son message selon que l'utilisateur possède ou non des données locales dans IndexedDB.
 */
export function DomainMigrationBanner() {
  const { t } = useTranslation();
  const migration = useMemo(() => getDomainMigrationInfo(), []);

  const counts = useLiveQuery(async () => {
    const [games, predictions] = await Promise.all([
      db.games.count(),
      db.predictions.count(),
    ]);
    return { games, predictions };
  }, []);

  const [isExporting, setIsExporting] = useState(false);
  const [hasExported, setHasExported] = useState<boolean>(() => hasMigrationBackupExported());
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => isMigrationBannerCollapsed());

  if (!migration || counts === undefined) {
    return null;
  }

  const hasLocalData = counts.games > 0 || counts.predictions > 0;
  const copy = t.domainMigration;

  const handleToggleCollapse = () => {
    haptics.selection();
    const next = !isCollapsed;
    setIsCollapsed(next);
    setMigrationBannerCollapsed(next);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await downloadBackupFile();
      markMigrationBackupExported();
      setHasExported(true);
      haptics.success();
      toast.success(t.toasts.exportSuccess);
    } catch (err) {
      console.error('Erreur export sauvegarde (migration de domaine):', err);
      toast.error(t.toasts.genericError);
    } finally {
      setIsExporting(false);
    }
  };

  // Cas léger : aucune donnée locale sur l'ancien domaine → simple invitation vers la nouvelle URL
  if (!hasLocalData) {
    return (
      <section
        aria-label={copy.badge}
        className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4"
      >
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 dark:bg-amber-500/12 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {copy.badge}
                </span>
                {migration.isPreview && (
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                    {copy.previewBadge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-foreground font-medium leading-snug mt-0.5">
                {copy.descriptionNoData(migration.targetHostname)}
              </p>
            </div>
          </div>

          <a
            href={migration.targetOrigin}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-brand hover:brightness-110 text-white text-xs font-semibold shadow-sm transition-all shrink-0 self-start sm:self-auto"
          >
            <span>{migration.targetHostname}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>
    );
  }

  // Mode replié (session courante) : barre compacte 1 ligne pour ne pas gêner la lecture
  if (isCollapsed) {
    return (
      <section
        aria-label={copy.badge}
        className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-3"
      >
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-medium text-foreground truncate">
              {copy.collapsedLabel(migration.targetHostname)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline font-semibold shrink-0 cursor-pointer"
          >
            <span>{copy.expand}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    );
  }

  // Cas principal : données présentes en local → guide guidé en 2 étapes (Export JSON → Import)
  return (
    <section
      aria-label={copy.badge}
      className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4"
    >
      <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 dark:bg-amber-500/12 p-4 sm:p-5 shadow-sm ring-1 ring-amber-500/15 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center shrink-0 mt-0.5">
              <ArrowRightLeft className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {copy.badge}
                </span>
                {migration.isPreview && (
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                    {copy.previewBadge}
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                {copy.title(migration.targetHostname)}
              </h2>
              <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                {copy.descriptionWithData(counts.games, counts.predictions)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-label={copy.collapse}
            title={copy.collapse}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors p-1 -m-1 shrink-0 cursor-pointer"
          >
            <span className="hidden sm:inline">{copy.collapse}</span>
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>

        {/* Actions guidées en 2 étapes */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:pl-12">
          <Button
            type="button"
            size="sm"
            disabled={isExporting}
            onClick={handleExport}
            variant={hasExported ? 'outline' : 'default'}
            className={
              hasExported
                ? 'h-9 px-3.5 rounded-xl text-xs font-semibold border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer'
                : 'h-9 px-3.5 rounded-xl bg-brand hover:brightness-110 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 cursor-pointer'
            }
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : hasExported ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>
              {isExporting ? copy.exporting : hasExported ? copy.exportDone : copy.exportStep}
            </span>
          </Button>

          <a
            href={migration.importUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => haptics.selection()}
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold transition-all ${
              hasExported
                ? 'bg-brand hover:brightness-110 text-white shadow-sm'
                : 'border border-border bg-card hover:border-brand/40 hover:text-brand text-foreground shadow-2xs'
            }`}
          >
            <span>{copy.openNewDomain(migration.targetHostname)}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Rappel spécifique PWA installée */}
        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5 sm:pl-12 leading-relaxed">
          <Smartphone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{copy.pwaHint}</span>
        </p>
      </div>
    </section>
  );
}
