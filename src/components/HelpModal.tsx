import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { CheckCircle2, HelpCircle, Loader2, RefreshCw, ShieldCheck, X } from "lucide-react";
import { SupportedLanguage } from "../types";
import { TranslationStrings } from "../i18n/types";

export const APP_RELEASE_DATE_ISO = "2026-12-11T00:00:00";

interface HelpModalProps {
  t: TranslationStrings;
  language: SupportedLanguage;
  onCheckUpdates: () => Promise<"up-to-date" | "update-found" | "error">;
  onClose: () => void;
}

export function HelpModal({ t, language, onCheckUpdates, onClose }: HelpModalProps) {
  const [appVersion, setAppVersion] = useState<string>("0.1.0");
  const [checkState, setCheckState] = useState<
    "idle" | "checking" | "up-to-date" | "error"
  >("idle");

  useEffect(() => {
    getVersion()
      .then((v) => setAppVersion(v))
      .catch(() => {});
  }, []);

  const formattedDate = new Intl.DateTimeFormat(language, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(APP_RELEASE_DATE_ISO));

  async function handleCheckClick() {
    setCheckState("checking");
    const outcome = await onCheckUpdates();
    if (outcome === "update-found") {
      onClose();
      return;
    }
    setCheckState(outcome);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-with-icon">
            <HelpCircle size={20} className="accent-icon" />
            <h3>{t.helpModalTitle}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>

        <p className="help-intro">{t.helpIntro}</p>

        <div className="help-sections">
          {t.helpSections.map((sec) => (
            <div key={sec.title} className="help-section-card">
              <h4>{sec.title}</h4>
              <p>{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="help-about-card">
          <div className="help-about-row">
            <span className="help-about-label">{t.helpAuthorLabel}</span>
            <span className="help-about-value">
              Philippe BAQUÉ —{" "}
              <a href="mailto:philippe@baque.fr" className="help-email-link">
                philippe@baque.fr
              </a>
            </span>
          </div>
          <div className="help-about-row">
            <span className="help-about-label">{t.helpVersionLabel}</span>
            <span className="help-about-value">v{appVersion}</span>
          </div>
          <div className="help-about-row">
            <span className="help-about-label">{t.helpDateLabel}</span>
            <span className="help-about-value">{formattedDate}</span>
          </div>

          <div className="help-update-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={checkState === "checking"}
              onClick={handleCheckClick}
            >
              {checkState === "checking" ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <RefreshCw size={14} />
              )}
              <span>
                {checkState === "checking"
                  ? t.helpCheckingUpdates
                  : t.helpCheckUpdatesButton}
              </span>
            </button>

            {checkState === "up-to-date" && (
              <span className="help-update-status ok">
                <CheckCircle2 size={14} />
                <span>{t.helpUpToDate}</span>
              </span>
            )}
            {checkState === "error" && (
              <span className="help-update-status muted">{t.helpUpdateCheckFailed}</span>
            )}
          </div>
        </div>

        <div className="modal-footer help-footer">
          <div className="privacy-pill">
            <ShieldCheck size={15} />
            <span>{t.privacyNote}</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
