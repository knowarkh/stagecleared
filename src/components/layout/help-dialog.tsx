import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StatusDot } from '@/components/ui/status-dot';
import { useTranslation } from '@/lib/i18n';
import {
  HelpCircle,
  ShieldCheck,
  HardDrive,
  Search,
  Gamepad2,
  Sparkles,
  Smartphone,
  Apple,
  Monitor,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenDataSettings: () => void;
}

/**
 * Modale d'aide rapide (bouton ? dans l'en-tête)
 * Explique le modèle Local-First sans compte, la boucle d'usage en 3 étapes,
 * le code couleur des notes centésimales (0-100 / Δ) et l'installation PWA.
 */
export function HelpDialog({ open, onOpenChange, onOpenDataSettings }: HelpDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[88vh] overflow-y-auto">
        <DialogHeader className="pr-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand/15 border border-brand/30 flex items-center justify-center text-brand shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                {t.help.title}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm mt-1">
                {t.help.subtitle}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* 1. Modèle Local-First & Souveraineté des données */}
          <div className="p-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 space-y-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{t.help.localFirstTitle}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.help.localFirstDesc}
            </p>

            {/* Avertissement explicite : stockage lié au domaine */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{t.help.domainNoticeTitle}</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {t.help.domainNoticeDesc}
              </p>
            </div>

            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium leading-snug">
              {t.help.localFirstBackupHint}
            </p>
            <div className="pt-0.5 flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onOpenDataSettings();
                }}
                className="h-8 px-3 rounded-xl text-xs border-emerald-500/30 bg-card hover:bg-emerald-500/10 text-foreground flex items-center gap-1.5"
              >
                <HardDrive className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t.help.backupCta}</span>
                <ArrowRight className="w-3 h-3 text-muted-foreground" />
              </Button>
            </div>
          </div>

          {/* 2. Boucle en 3 étapes */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t.help.workflowTitle}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl border border-border bg-muted/35 space-y-1.5">
                <div className="w-7 h-7 rounded-xl bg-brand/15 text-brand flex items-center justify-center">
                  <Search className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-bold text-foreground">{t.help.step1Title}</div>
                <p className="text-[11px] text-muted-foreground leading-snug">{t.help.step1Desc}</p>
              </div>

              <div className="p-3 rounded-2xl border border-border bg-muted/35 space-y-1.5">
                <div className="w-7 h-7 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                  <Gamepad2 className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-bold text-foreground">{t.help.step2Title}</div>
                <p className="text-[11px] text-muted-foreground leading-snug">{t.help.step2Desc}</p>
              </div>

              <div className="p-3 rounded-2xl border border-border bg-muted/35 space-y-1.5">
                <div className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-bold text-foreground">{t.help.step3Title}</div>
                <p className="text-[11px] text-muted-foreground leading-snug">{t.help.step3Desc}</p>
              </div>
            </div>
          </div>

          {/* 3. Code couleur des notes & Indice Delta */}
          <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t.help.ratingsTitle}
            </h4>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2.5">
                <StatusDot variant="emerald" size="md" />
                <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">75–100</span>
                <span className="text-muted-foreground">• {t.help.tierEmeraldDesc}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <StatusDot variant="amber" size="md" />
                <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">50–74</span>
                <span className="text-muted-foreground">• {t.help.tierAmberDesc}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <StatusDot variant="rose" size="md" />
                <span className="font-bold text-rose-600 dark:text-rose-400 shrink-0 tabular-nums">0–49</span>
                <span className="text-muted-foreground">• {t.help.tierRoseDesc}</span>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border/50 pt-2.5">
              {t.help.deltaNote}
            </p>
          </div>

          {/* 4. Installer la PWA */}
          <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Smartphone className="w-3.5 h-3.5 text-brand shrink-0" />
              <span>{t.help.pwaTitle}</span>
            </div>
            <div className="space-y-2">
              {/* Android en premier - Thème Vert Android */}
              <div className="p-3 rounded-2xl border border-emerald-500/25 bg-card/70 space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Smartphone className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-foreground">{t.help.pwaAndroidLabel}</span>
                </div>
                <p className="text-[11px] text-muted-foreground pl-8 leading-relaxed">
                  {t.help.pwaAndroid}
                </p>
              </div>

              {/* iOS - Thème Titane / Argent Apple */}
              <div className="p-3 rounded-2xl border border-zinc-500/25 bg-card/70 space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-zinc-500/15 border border-zinc-500/30 flex items-center justify-center text-zinc-800 dark:text-zinc-200 shrink-0">
                    <Apple className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-foreground">{t.help.pwaIosLabel}</span>
                </div>
                <p className="text-[11px] text-muted-foreground pl-8 leading-relaxed">
                  {t.help.pwaIos}
                </p>
              </div>

              {/* Windows & PC - Thème Bleu Windows */}
              <div className="p-3 rounded-2xl border border-sky-500/25 bg-card/70 space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                    <Monitor className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-foreground">{t.help.pwaWindowsLabel}</span>
                </div>
                <p className="text-[11px] text-muted-foreground pl-8 leading-relaxed">
                  {t.help.pwaWindows}
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

