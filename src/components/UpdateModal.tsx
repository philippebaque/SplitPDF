import { ArrowDownToLine, ExternalLink, X } from "lucide-react";
import { formatTemplate } from "../i18n";
import { TranslationStrings } from "../i18n/types";

export interface UpdateAvailableInfo {
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
}

interface UpdateModalProps {
  t: TranslationStrings;
  info: UpdateAvailableInfo;
  onDownloadAndQuit: () => void;
  onClose: () => void;
}

export function UpdateModal({
  t,
  info,
  onDownloadAndQuit,
  onClose,
}: UpdateModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-with-icon">
            <ArrowDownToLine size={20} className="accent-icon" />
            <h3>{t.updateModalTitle}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>

        <p className="modal-desc">
          {formatTemplate(t.updateAvailableText, {
            latest: `v${info.latestVersion}`,
            current: info.currentVersion,
          })}
        </p>

        <p className="modal-desc update-quit-note">{t.updateQuitNote}</p>

        <div className="update-url-box">
          <div className="update-url-label">{t.updateDownloadLabel}</div>
          <a
            href={info.downloadUrl}
            className="update-url-link"
            onClick={(e) => {
              e.preventDefault();
              onDownloadAndQuit();
            }}
          >
            {info.downloadUrl}
          </a>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t.updateLaterButton}
          </button>
          <button type="button" className="btn btn-primary" onClick={onDownloadAndQuit}>
            <ExternalLink size={15} />
            <span>{t.updateDownloadAndQuitButton}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
