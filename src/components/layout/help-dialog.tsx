import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import {
  HelpCircle,
  ShieldCheck,
  HardDrive,
  Search,
  Gamepad2,
  Sparkles,
  Smartphone,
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
          <div className="p-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{t.help.localFirstTitle}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.help.localFirstDesc}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium leading-snug">
              {t.help.localFirstBackupHint}
            </p>
            <div className="pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  haptics.selection();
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
          <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t.help.ratingsTitle}
            </h4>
            <div className="flex flex-wrap gap-2">
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                {t.help.tierEmerald}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                {t.help.tierAmber}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">
                {t.help.tierRose}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t.help.deltaNote}
            </p>
          </div>

          {/* 4. Installer la PWA */}
          <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Smartphone className="w-3.5 h-3.5 text-brand shrink-0" />
              <span>{t.help.pwaTitle}</span>
            </div>
            <ul className="text-[11px] text-muted-foreground space-y-1 leading-relaxed">
              <li>• {t.help.pwaIos}</li>
              <li>• {t.help.pwaAndroidDesktop}</li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

