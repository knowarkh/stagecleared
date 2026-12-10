import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSelect, type SelectOption } from '@/components/ui/select';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { useAppSettings } from '@/lib/theme';
import { FEATURE_FLAGS } from '@/lib/feature-flags';
import { GithubIcon } from '@/components/brand/github-icon';
import {
  Coffee,
  ExternalLink,
  MessageSquare,
  Bug,
  Mail,
  Send,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  Clock,
} from 'lucide-react';

type ContactTopic = 'feedback' | 'bug' | 'feature' | 'other';

const COOLDOWN_STORAGE_KEY = 'stagecleared_contact_cooldown_until';
const COOLDOWN_DURATION_MS = 60_000;
const MIN_HUMAN_SUBMIT_MS = 3_500;
const GITHUB_ISSUES_URL = 'https://github.com/knowarkh/stagecleared/issues/new/choose';
// Renseigner l'URL de la page Ko-fi (ex. 'https://ko-fi.com/knowarkh') dès sa création
const KOFI_URL = '';
const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readRemainingCooldownSeconds(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return 0;
    const until = parseInt(raw, 10);
    if (Number.isNaN(until)) return 0;
    const remaining = Math.ceil((until - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  } catch {
    return 0;
  }
}

/**
 * Section Contact, Remontée d'Anomalies & Soutien (Ko-fi)
 * Combine canal public (GitHub Issues) et formulaire Web sans serveur (Web3Forms)
 * avec dispositif anti-spam 100 % côté client (Honeypot + Time Trap + Rate Limiting).
 */
export function ContactSupportSection() {
  const { t, resolvedLanguage } = useTranslation();
  const { settings } = useAppSettings();
  const isEn = resolvedLanguage === 'en';
  const web3FormsKey = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY || '').trim();
  const isRelayConfigured = web3FormsKey.length > 0;
  const trimmedKofiUrl = KOFI_URL.trim();
  const hasKofiUrl = trimmedKofiUrl.length > 0;

  const [mountedAt] = useState<number>(() => Date.now());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('feedback');
  const [message, setMessage] = useState('');
  // Champ Honeypot (piège à robots) : doit rester vide pour tout utilisateur humain
  const [honeypot, setHoneypot] = useState('');

  const [isSending, setIsSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(readRemainingCooldownSeconds);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const topicOptions: SelectOption<ContactTopic>[] = useMemo(
    () => [
      { value: 'feedback', label: t.settings.about.topics.feedback },
      { value: 'bug', label: t.settings.about.topics.bug },
      { value: 'feature', label: t.settings.about.topics.feature },
      { value: 'other', label: t.settings.about.topics.other },
    ],
    [t]
  );

  const activateCooldown = () => {
    const until = Date.now() + COOLDOWN_DURATION_MS;
    try {
      window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(until));
    } catch {
      // Ignore si sessionStorage indisponible
    }
    setCooldownSeconds(Math.ceil(COOLDOWN_DURATION_MS / 1000));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSentSuccess(false);

    // 1. Piège à robots (Honeypot) : interruption silencieuse avant tout appel réseau
    if (honeypot.trim().length > 0) {
      setSentSuccess(true);
      setMessage('');
      return;
    }

    // 2. Contrôle de vélocité (Time Trap) : rejet silencieux si soumis en < 3,5 s
    if (Date.now() - mountedAt < MIN_HUMAN_SUBMIT_MS) {
      setSentSuccess(true);
      setMessage('');
      return;
    }

    // 3. Temporisation locale (Rate Limiting 60 s) avec double vérification sessionStorage
    const remainingCooldown = readRemainingCooldownSeconds();
    if (remainingCooldown > 0) {
      setCooldownSeconds(remainingCooldown);
      return;
    }

    if (cooldownSeconds > 0 || isSending) {
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail.length > 0 && !EMAIL_REGEX.test(trimmedEmail)) {
      haptics.warning();
      setErrorMessage(t.settings.about.invalidEmailError);
      return;
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 10) {
      haptics.warning();
      setErrorMessage(t.settings.about.validationError);
      return;
    }

    if (!isRelayConfigured) {
      haptics.warning();
      setErrorMessage(t.settings.about.relayNotConfigured);
      return;
    }

    setIsSending(true);

    try {
      const topicLabel = t.settings.about.topics[topic];
      const appVersion = __APP_VERSION__;
      const commitSuffix = __GIT_COMMIT_SHA__ ? ` (${__GIT_COMMIT_SHA__})` : '';
      const diagnosticFooter = [
        `Version: v${appVersion}${commitSuffix}`,
        `Lang: ${resolvedLanguage}`,
        `Theme: ${settings.theme} (${settings.primaryColor})`,
      ].join('\n');

      const payload: {
        access_key: string;
        subject: string;
        from_name: string;
        message: string;
        email?: string;
      } = {
        access_key: web3FormsKey,
        subject: `[StageCleared v${appVersion}] ${topicLabel}`,
        from_name: name.trim() || 'StageCleared User',
        message: `${trimmedMessage}\n\n---\n${diagnosticFooter}`,
      };

      if (trimmedEmail.length > 0) {
        payload.email = trimmedEmail;
      }

      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { success?: boolean; message?: string };

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Relay request failed');
      }

      haptics.success();
      setSentSuccess(true);
      setMessage('');
      activateCooldown();
      toast.success(t.settings.about.successMessage);
    } catch (err) {
      console.error('[Contact] Erreur lors de l’envoi du message:', err);
      haptics.warning();
      setErrorMessage(t.settings.about.errorMessage);
      toast.error(t.settings.about.errorMessage);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Carte Contact & Canaux Public / Privé */}
      <div className="p-5 rounded-3xl border border-border bg-card shadow-sm space-y-5">
        <div className="space-y-1">
          <h5 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-brand shrink-0" />
            <span>{t.settings.about.contactTitle}</span>
          </h5>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t.settings.about.contactDesc}
          </p>
        </div>

        {/* Canal 1 : Public via GitHub Issues (désactivé pour le moment en phase bêta) */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-muted/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Bug className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{t.settings.about.publicChannelTitle}</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug">
              {t.settings.about.publicChannelDesc}
            </p>
          </div>
          {FEATURE_FLAGS.publicRepoLinks ? (
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-medium transition-colors shrink-0 shadow-xs"
            >
              <GithubIcon className="w-3.5 h-3.5" />
              <span>{t.settings.about.publicChannelButton}</span>
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-card/60 text-muted-foreground text-xs font-medium cursor-not-allowed select-none opacity-80 shrink-0 shadow-xs"
              title={isEn ? 'GitHub Issues will open with the public release' : 'GitHub Issues sera disponible lors de la sortie publique'}
            >
              <GithubIcon className="w-3.5 h-3.5" />
              <span>{t.settings.about.publicChannelButton}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground border border-border/80">
                {isEn ? 'Soon' : 'Bientôt'}
              </span>
            </span>
          )}
        </div>

        {/* Canal 2 : Privé via Formulaire Web3Forms + Anti-Spam Client-Side */}
        {FEATURE_FLAGS.privateContactForm && (
          <div className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-muted/35 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>{t.settings.about.privateChannelTitle}</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {t.settings.about.privateChannelDesc}
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-3.5"
              noValidate
            >

          {!isRelayConfigured && (
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300">
              {t.settings.about.relayNotConfigured}
            </div>
          )}

          {/* Champ Honeypot invisible pour les utilisateurs humains */}
          <div
            aria-hidden="true"
            className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
          >
            <label htmlFor="sc-contact-website">Website</label>
            <input
              id="sc-contact-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="text-xs font-medium text-foreground block">
                {t.settings.about.nameLabel}
              </label>
              <Input
                id="contact-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.settings.about.namePlaceholder}
                disabled={isSending}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="text-xs font-medium text-foreground block">
                {t.settings.about.emailLabel}
              </label>
              <Input
                id="contact-email"
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.settings.about.emailPlaceholder}
                disabled={isSending}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground block">
              {t.settings.about.topicLabel}
            </span>
            <CustomSelect
              value={topic}
              onChange={(val) => setTopic(val)}
              options={topicOptions}
              size="md"
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-message" className="text-xs font-medium text-foreground block">
              {t.settings.about.messageLabel}
            </label>
            <textarea
              id="contact-message"
              rows={4}
              maxLength={2000}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.settings.about.messagePlaceholder}
              disabled={isSending}
              className="w-full rounded-xl border border-input bg-muted/40 dark:bg-muted/25 px-3.5 py-2.5 text-sm text-foreground shadow-inner transition-all outline-none placeholder:text-muted-foreground/70 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:bg-background resize-y min-h-[96px]"
            />
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300">
              {errorMessage}
            </div>
          )}

          {sentSuccess && (
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.settings.about.successMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{t.settings.about.antiSpamNote}</span>
            </span>

            <Button
              type="submit"
              size="sm"
              disabled={isSending || cooldownSeconds > 0 || !isRelayConfigured}
              className="bg-brand hover:brightness-110 text-white text-xs rounded-xl h-9 px-4 shrink-0 flex items-center gap-1.5 shadow-sm"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.settings.about.sendingButton}</span>
                </>
              ) : cooldownSeconds > 0 ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.settings.about.cooldownButton(cooldownSeconds)}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{t.settings.about.sendButton}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
      )}
      </div>

      {/* Carte Soutien Ko-fi (pilotée par FEATURE_FLAGS.kofiEnabled) */}
      {FEATURE_FLAGS.kofiEnabled && (
        <div className="p-5 rounded-3xl border border-brand/25 bg-gradient-to-br from-brand/10 via-card to-card shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h5 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Coffee className="w-4 h-4 text-amber-500 shrink-0" />
              <span>{t.settings.about.sponsorsTitle}</span>
            </h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.settings.about.sponsorsDesc}
            </p>
          </div>
          {hasKofiUrl ? (
            <a
              href={trimmedKofiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold shadow-md shadow-brand/20 hover:brightness-110 transition-all shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>{t.settings.about.sponsorsButton}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-muted text-muted-foreground border border-border text-xs font-semibold cursor-not-allowed select-none opacity-75 shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>{t.settings.about.sponsorsButtonSoon}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

