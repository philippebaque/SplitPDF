import { FormEvent, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  FolderCog,
  FolderOpen,
  Layers,
  Loader2,
  Save,
  Scissors,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AppSettings, PdfFileInfo, SaveResult } from "../types";
import { formatBytes, formatTemplate } from "../i18n";
import { TranslationStrings } from "../i18n/types";

interface SelectionPanelProps {
  t: TranslationStrings;
  fileInfo: PdfFileInfo;
  selectedPages: number[];
  settings: AppSettings;
  isSaving: boolean;
  lastSaveResult: SaveResult | null;
  onApplyRange: (pages: number[]) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onInvertSelection: () => void;
  onSortAscending: () => void;
  onMovePage: (index: number, direction: -1 | 1) => void;
  onRemovePage: (pageNumber: number) => void;
  onSavePrimary: () => void;
  onSaveAs: () => void;
  onOpenSettings: () => void;
  onRevealSaved: (path: string) => void;
  onDismissSaveResult: () => void;
}

function parsePageSequence(input: string, maxPage: number): number[] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const result: number[] = [];
  const seen = new Set<number>();

  for (const token of tokens) {
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > maxPage || end > maxPage) {
        return null;
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else if (/^\d+$/.test(token)) {
      const p = parseInt(token, 10);
      if (p < 1 || p > maxPage) {
        return null;
      }
      if (!seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
    } else {
      return null;
    }
  }

  return result.length > 0 ? result : null;
}

export function SelectionPanel({
  t,
  fileInfo,
  selectedPages,
  settings,
  isSaving,
  lastSaveResult,
  onApplyRange,
  onSelectAll,
  onClearSelection,
  onInvertSelection,
  onSortAscending,
  onMovePage,
  onRemovePage,
  onSavePrimary,
  onSaveAs,
  onOpenSettings,
  onRevealSaved,
  onDismissSaveResult,
}: SelectionPanelProps) {
  const [rangeText, setRangeText] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);

  const selectedCount = selectedPages.length;
  const selectionLabel =
    selectedCount === 0
      ? t.selectedCountZero
      : selectedCount === 1
        ? t.selectedCountSingle
        : formatTemplate(t.selectedCountPlural, { count: selectedCount });

  const saveButtonLabel =
    selectedCount === 0
      ? t.saveButtonEmpty
      : selectedCount === 1
        ? t.saveButtonSingle
        : formatTemplate(t.saveButtonPlural, { count: selectedCount });

  function handleRangeSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parsePageSequence(rangeText, fileInfo.pageCount);
    if (!parsed) {
      setRangeError(formatTemplate(t.rangeInvalidError, { max: fileInfo.pageCount }));
      return;
    }
    setRangeError(null);
    onApplyRange(parsed);
  }

  return (
    <aside className="sidebar-panel">
      {/* Source File Summary */}
      <section className="card source-card">
        <div className="section-label">{t.originalFile}</div>
        <div className="file-name" title={fileInfo.originalPath}>
          {fileInfo.fileName}
        </div>
        <div className="source-size-row">
          <span className="source-size-label">{t.originalSizeLabel}</span>
          <span className="source-size-value">{formatBytes(fileInfo.originalSize)}</span>
        </div>
        <div className="source-meta-tags">
          <span className="meta-chip">
            {formatTemplate(t.pagesCount, { count: fileInfo.pageCount })}
          </span>
        </div>
        <div className="source-sharpness-note">
          <ShieldCheck size={14} />
          <span>{t.losslessNote}</span>
        </div>
      </section>

      {/* Quick Selection */}
      <section className="card quick-selection-card">
        <div className="section-label">{t.quickSelectionTitle}</div>
        <form className="range-form" onSubmit={handleRangeSubmit}>
          <input
            type="text"
            className="text-input range-input"
            placeholder={t.rangeInputPlaceholder}
            value={rangeText}
            onChange={(e) => {
              setRangeText(e.target.value);
              if (rangeError) setRangeError(null);
            }}
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            {t.rangeApplyButton}
          </button>
        </form>
        {rangeError && <div className="inline-error">{rangeError}</div>}

        <div className="quick-actions-grid">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onSelectAll}
            disabled={selectedCount === fileInfo.pageCount}
          >
            {t.selectAllButton}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClearSelection}
            disabled={selectedCount === 0}
          >
            <Trash2 size={13} />
            <span>{t.clearSelectionButton}</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onInvertSelection}>
            {t.invertSelectionButton}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onSortAscending}
            disabled={selectedCount < 2}
          >
            <ArrowUpDown size={13} />
            <span>{t.sortAscendingButton}</span>
          </button>
        </div>
      </section>

      {/* Ordered Selection List */}
      <section className="card selection-order-card">
        <div className="selection-order-header">
          <div className="selection-order-title-row">
            <Layers size={15} className="accent-icon" />
            <span className="section-label">{t.selectedOrderTitle}</span>
          </div>
          <span className={`badge ${selectedCount > 0 ? "badge-recommended" : "badge-dpi"}`}>
            {selectionLabel}
          </span>
        </div>

        {selectedCount === 0 ? (
          <p className="empty-selection-hint">{t.emptySelectionHint}</p>
        ) : (
          <div className="selected-pages-list">
            {selectedPages.map((pageNum, idx) => (
              <div key={pageNum} className="selected-page-row">
                <div className="selected-page-info">
                  <span className="order-pill">#{idx + 1}</span>
                  <span className="selected-page-name">
                    {formatTemplate(t.pageLabel, { page: pageNum })}
                  </span>
                </div>
                <div className="selected-page-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    disabled={idx === 0}
                    onClick={() => onMovePage(idx, -1)}
                    title={t.moveUpTitle}
                    aria-label={t.moveUpTitle}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    disabled={idx === selectedPages.length - 1}
                    onClick={() => onMovePage(idx, 1)}
                    title={t.moveDownTitle}
                    aria-label={t.moveDownTitle}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs danger"
                    onClick={() => onRemovePage(pageNum)}
                    title={t.removePageTitle}
                    aria-label={t.removePageTitle}
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Save Section */}
      <section className="card save-card">
        <div className="section-label">{t.saveSectionTitle}</div>

        <div className="save-folder-row">
          <div className="save-folder-info">
            <span className="metric-label">{t.defaultFolderLabel}</span>
            <span className={`save-folder-path ${!settings.defaultSaveDir ? "unset" : ""}`}>
              {settings.defaultSaveDir ?? t.defaultFolderNotSet}
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
            <FolderCog size={15} />
            <span>{t.changeFolder}</span>
          </button>
        </div>

        <div className="save-actions">
          <button
            type="button"
            className="btn btn-primary btn-full"
            disabled={isSaving || selectedCount === 0}
            onClick={onSavePrimary}
          >
            {isSaving ? <Loader2 size={16} className="spin" /> : <Scissors size={16} />}
            <span>{isSaving ? t.saving : saveButtonLabel}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-full"
            disabled={isSaving || selectedCount === 0}
            onClick={onSaveAs}
          >
            <Save size={15} />
            <span>{t.saveAsButton}</span>
          </button>
        </div>

        {lastSaveResult && (
          <div className="save-toast">
            <div className="save-toast-header">
              <div className="save-toast-title">
                <CheckCircle2 size={16} />
                <span>{t.saveSuccessTitle}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={onDismissSaveResult}
                aria-label={t.dismiss}
              >
                <X size={14} />
              </button>
            </div>
            <div className="save-toast-meta">
              {formatTemplate(t.saveSuccessMeta, {
                pages: lastSaveResult.pageCount,
                size: formatBytes(lastSaveResult.bytesWritten),
              })}
            </div>
            <div className="save-toast-path" title={lastSaveResult.savedPath}>
              {lastSaveResult.savedPath}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm reveal-btn"
              onClick={() => onRevealSaved(lastSaveResult.savedPath)}
            >
              <FolderOpen size={14} />
              <span>{t.revealInFolder}</span>
            </button>
          </div>
        )}
      </section>
    </aside>
  );
}
