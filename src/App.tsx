import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { AlertCircle, Loader2, X } from "lucide-react";

import { AppSettings, PdfFileInfo, SaveResult, SupportedLanguage } from "./types";
import { TRANSLATIONS, detectInitialLanguage } from "./i18n";
import { Header } from "./components/Header";
import { DropZone } from "./components/DropZone";
import { SelectionPanel } from "./components/SelectionPanel";
import { PageThumbnailsGrid } from "./components/PageThumbnailsGrid";
import { PageZoomModal } from "./components/PageZoomModal";
import { SaveChoiceModal } from "./components/SaveChoiceModal";
import { SettingsModal } from "./components/SettingsModal";
import { HelpModal } from "./components/HelpModal";
import { UpdateAvailableInfo, UpdateModal } from "./components/UpdateModal";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const LATEST_RELEASE_API = "https://api.github.com/repos/philippebaque/SplitPDF/releases/latest";
const RELEASES_PAGE_URL = "https://github.com/philippebaque/SplitPDF/releases/latest";

function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, "")
      .split("-")[0]
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>({
    defaultSaveDir: null,
    filenameSuffix: "_split",
    overwriteExisting: false,
    language: null,
  });
  const [language, setLanguage] = useState<SupportedLanguage>(detectInitialLanguage);

  const [fileInfo, setFileInfo] = useState<PdfFileInfo | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const [isOpening, setIsOpening] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaveResult, setLastSaveResult] = useState<SaveResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [zoomPage, setZoomPage] = useState<number | null>(null);
  const [showSaveChoice, setShowSaveChoice] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateAvailableInfo | null>(null);

  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const t = TRANSLATIONS[language];

  // Load persisted settings on startup
  useEffect(() => {
    invoke<AppSettings>("get_settings")
      .then((loaded) => {
        setSettings(loaded);
        if (loaded.language && loaded.language in TRANSLATIONS) {
          setLanguage(loaded.language);
        }
      })
      .catch(() => {});
  }, []);

  const checkForUpdates = useCallback(async (): Promise<
    "up-to-date" | "update-found" | "error"
  > => {
    try {
      const currentVersion = await getVersion().catch(() => "0.1.0");
      const res = await fetch(LATEST_RELEASE_API, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return "error";
      const data = (await res.json()) as {
        tag_name?: string;
        html_url?: string;
        draft?: boolean;
        prerelease?: boolean;
      };
      if (!data.tag_name || data.draft || data.prerelease) return "up-to-date";
      const latestVersion = data.tag_name.replace(/^v/i, "");
      if (compareSemver(latestVersion, currentVersion) > 0) {
        setUpdateInfo({
          currentVersion,
          latestVersion,
          downloadUrl: data.html_url || RELEASES_PAGE_URL,
        });
        return "update-found";
      }
      return "up-to-date";
    } catch {
      return "error";
    }
  }, []);

  // Check GitHub Releases for a newer version on startup (silent if offline)
  useEffect(() => {
    checkForUpdates().catch(() => {});
  }, [checkForUpdates]);

  // Close open modals on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomPage(null);
        setShowSaveChoice(false);
        setShowSettings(false);
        setShowHelp(false);
        setUpdateInfo(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Load pdf.js document when a new PDF session opens
  useEffect(() => {
    if (!fileInfo) {
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
      setPdfDoc(null);
      setDocError(null);
      return;
    }

    let cancelled = false;
    setIsLoadingDoc(true);
    setDocError(null);

    (async () => {
      try {
        const buffer = await invoke<ArrayBuffer>("get_pdf_bytes", {
          sessionId: fileInfo.sessionId,
        });
        const data = new Uint8Array(buffer).slice();
        const loaded = await pdfjsLib.getDocument({ data }).promise;
        if (cancelled) {
          loaded.destroy().catch(() => {});
          return;
        }
        if (pdfDocRef.current) {
          pdfDocRef.current.destroy().catch(() => {});
        }
        pdfDocRef.current = loaded;
        setPdfDoc(loaded);
      } catch (err) {
        if (!cancelled) {
          setDocError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingDoc(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fileInfo]);

  const loadPdfFromPath = useCallback(
    async (path: string) => {
      if (!path.toLowerCase().endsWith(".pdf")) {
        setErrorMsg(TRANSLATIONS[language].errorInvalidFile);
        return;
      }

      setErrorMsg(null);
      setLastSaveResult(null);
      setZoomPage(null);
      setIsOpening(true);

      try {
        const info = await invoke<PdfFileInfo>("open_pdf", { path });
        setFileInfo(info);
        setSelectedPages([]);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      } finally {
        setIsOpening(false);
      }
    },
    [language],
  );

  // Listen to native Tauri drag-and-drop events
  useEffect(() => {
    let unlisten: (() => void) | undefined;

    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") {
          setIsDragging(true);
        } else if (event.payload.type === "leave") {
          setIsDragging(false);
        } else if (event.payload.type === "drop") {
          setIsDragging(false);
          const firstPdf = event.payload.paths.find((p) => p.toLowerCase().endsWith(".pdf"));
          if (firstPdf) {
            loadPdfFromPath(firstPdf);
          } else if (event.payload.paths.length > 0) {
            setErrorMsg(t.errorInvalidFile);
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [loadPdfFromPath, t.errorInvalidFile]);

  async function handleChooseFile() {
    const selected = await openDialog({
      multiple: false,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (typeof selected === "string" && selected.length > 0) {
      await loadPdfFromPath(selected);
    }
  }

  async function handleLanguageChange(nextLang: SupportedLanguage) {
    setLanguage(nextLang);
    const updated = { ...settings, language: nextLang };
    setSettings(updated);
    invoke("save_settings", { settings: updated }).catch(() => {});
  }

  async function handleSaveSettings(nextSettings: AppSettings) {
    try {
      const saved = await invoke<AppSettings>("save_settings", {
        settings: { ...nextSettings, language },
      });
      setSettings(saved);
      setShowSettings(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }

  const handleTogglePage = useCallback((pageNumber: number) => {
    setLastSaveResult(null);
    setSelectedPages((prev) =>
      prev.includes(pageNumber)
        ? prev.filter((p) => p !== pageNumber)
        : [...prev, pageNumber],
    );
  }, []);

  const handleMovePage = useCallback((index: number, direction: -1 | 1) => {
    setLastSaveResult(null);
    setSelectedPages((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
      return copy;
    });
  }, []);

  const handleRemovePage = useCallback((pageNumber: number) => {
    setLastSaveResult(null);
    setSelectedPages((prev) => prev.filter((p) => p !== pageNumber));
  }, []);

  const handleSelectAll = useCallback(() => {
    if (!fileInfo) return;
    setLastSaveResult(null);
    setSelectedPages(Array.from({ length: fileInfo.pageCount }, (_, i) => i + 1));
  }, [fileInfo]);

  const handleClearSelection = useCallback(() => {
    setLastSaveResult(null);
    setSelectedPages([]);
  }, []);

  const handleInvertSelection = useCallback(() => {
    if (!fileInfo) return;
    setLastSaveResult(null);
    setSelectedPages((prev) => {
      const currentSet = new Set(prev);
      const inverted: number[] = [];
      for (let p = 1; p <= fileInfo.pageCount; p++) {
        if (!currentSet.has(p)) inverted.push(p);
      }
      return inverted;
    });
  }, [fileInfo]);

  const handleSortAscending = useCallback(() => {
    setLastSaveResult(null);
    setSelectedPages((prev) => [...prev].sort((a, b) => a - b));
  }, []);

  const handleApplyRange = useCallback((pages: number[]) => {
    setLastSaveResult(null);
    setSelectedPages(pages);
  }, []);

  async function executeSaveToDir(dir: string) {
    if (!fileInfo || selectedPages.length === 0) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await invoke<SaveResult>("save_split_pdf", {
        sessionId: fileInfo.sessionId,
        pageNumbers: selectedPages,
        destinationPath: null,
        targetDir: dir,
      });
      setLastSaveResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  }

  async function executeSaveAs() {
    if (!fileInfo || selectedPages.length === 0) return;
    const suffix = settings.filenameSuffix ?? "_split";
    const stem = fileInfo.fileName.replace(/\.pdf$/i, "");
    const defaultName = `${stem}${suffix}.pdf`;

    const chosen = await saveDialog({
      defaultPath: settings.defaultSaveDir
        ? `${settings.defaultSaveDir}/${defaultName}`
        : defaultName,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });

    if (!chosen) return;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await invoke<SaveResult>("save_split_pdf", {
        sessionId: fileInfo.sessionId,
        pageNumbers: selectedPages,
        destinationPath: chosen,
        targetDir: null,
      });
      setLastSaveResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  }

  function handleSavePrimary() {
    if (!fileInfo || selectedPages.length === 0) return;
    if (settings.defaultSaveDir) {
      executeSaveToDir(settings.defaultSaveDir);
    } else {
      setShowSaveChoice(true);
    }
  }

  async function handleSetDefaultFolderAndSave() {
    const selectedDir = await openDialog({
      directory: true,
      multiple: false,
    });
    if (typeof selectedDir !== "string" || !selectedDir) {
      return;
    }
    setShowSaveChoice(false);
    const updated: AppSettings = {
      ...settings,
      defaultSaveDir: selectedDir,
      language,
    };
    try {
      const saved = await invoke<AppSettings>("save_settings", { settings: updated });
      setSettings(saved);
      await executeSaveToDir(selectedDir);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleSaveOnceFromChoice() {
    setShowSaveChoice(false);
    await executeSaveAs();
  }

  async function handleRevealSaved(path: string) {
    try {
      await invoke("reveal_in_file_manager", { path });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleDownloadAndQuit() {
    if (!updateInfo) return;
    try {
      await openUrl(updateInfo.downloadUrl);
    } catch {
      // Proceed to quit even if browser launch returns nothing
    }
    invoke("quit_app").catch(() => {});
  }

  return (
    <div className="app-shell">
      <Header
        t={t}
        language={language}
        hasFile={Boolean(fileInfo)}
        onLanguageChange={handleLanguageChange}
        onOpenFile={handleChooseFile}
        onOpenSettings={() => setShowSettings(true)}
        onOpenHelp={() => setShowHelp(true)}
      />

      {errorMsg && (
        <div className="error-banner" role="alert">
          <div className="error-banner-text">
            <AlertCircle size={17} />
            <strong>{t.errorTitle}:</strong>
            <span>{errorMsg}</span>
          </div>
          <button type="button" className="icon-btn" onClick={() => setErrorMsg(null)}>
            <X size={16} />
          </button>
        </div>
      )}

      {isOpening ? (
        <div className="center-loader">
          <Loader2 size={32} className="spin" />
        </div>
      ) : !fileInfo ? (
        <DropZone t={t} isDragging={isDragging} onChooseFile={handleChooseFile} />
      ) : (
        <main className={`workspace ${isDragging ? "dragging-overlay" : ""}`}>
          <SelectionPanel
            t={t}
            fileInfo={fileInfo}
            selectedPages={selectedPages}
            settings={settings}
            isSaving={isSaving}
            lastSaveResult={lastSaveResult}
            onApplyRange={handleApplyRange}
            onSelectAll={handleSelectAll}
            onClearSelection={handleClearSelection}
            onInvertSelection={handleInvertSelection}
            onSortAscending={handleSortAscending}
            onMovePage={handleMovePage}
            onRemovePage={handleRemovePage}
            onSavePrimary={handleSavePrimary}
            onSaveAs={executeSaveAs}
            onOpenSettings={() => setShowSettings(true)}
            onRevealSaved={handleRevealSaved}
            onDismissSaveResult={() => setLastSaveResult(null)}
          />

          <PageThumbnailsGrid
            t={t}
            pdfDoc={pdfDoc}
            isLoadingDoc={isLoadingDoc}
            docError={docError}
            pageCount={fileInfo.pageCount}
            selectedPages={selectedPages}
            onTogglePage={handleTogglePage}
            onInspectPage={(page) => setZoomPage(page)}
          />
        </main>
      )}

      {zoomPage !== null && fileInfo && pdfDoc && (
        <PageZoomModal
          t={t}
          pdfDoc={pdfDoc}
          pageCount={fileInfo.pageCount}
          initialPage={zoomPage}
          selectedPages={selectedPages}
          onTogglePage={handleTogglePage}
          onClose={() => setZoomPage(null)}
        />
      )}

      {showSaveChoice && (
        <SaveChoiceModal
          t={t}
          onSetDefaultAndSave={handleSetDefaultFolderAndSave}
          onSaveOnce={handleSaveOnceFromChoice}
          onClose={() => setShowSaveChoice(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          t={t}
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHelp && (
        <HelpModal
          t={t}
          language={language}
          onCheckUpdates={checkForUpdates}
          onClose={() => setShowHelp(false)}
        />
      )}

      {updateInfo && (
        <UpdateModal
          t={t}
          info={updateInfo}
          onDownloadAndQuit={handleDownloadAndQuit}
          onClose={() => setUpdateInfo(null)}
        />
      )}
    </div>
  );
}

export default App;
