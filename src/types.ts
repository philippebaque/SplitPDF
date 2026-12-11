export type SupportedLanguage = "en" | "fr" | "es" | "it" | "de";

export type ThumbnailSize = "sm" | "md" | "lg";

export interface PdfFileInfo {
  sessionId: string;
  fileName: string;
  originalPath: string;
  originalSize: number;
  pageCount: number;
}

export interface AppSettings {
  defaultSaveDir: string | null;
  filenameSuffix: string | null;
  overwriteExisting: boolean;
  language: SupportedLanguage | null;
}

export interface SaveResult {
  savedPath: string;
  bytesWritten: number;
  pageCount: number;
}
