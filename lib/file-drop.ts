'use client';

import { MAX_BATCH_FILES } from './drop-utils';

const MAX_DIRECTORY_DEPTH = 8;
const IGNORED_FILE_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function readFileEntry(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(
      (file) => resolve(file),
      (err) => reject(err)
    );
  });
}

function readAllDirectoryEntries(
  reader: FileSystemDirectoryReader
): Promise<{ entries: FileSystemEntry[]; failed: boolean }> {
  return new Promise((resolve) => {
    const all: FileSystemEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve({ entries: all, failed: false });
            return;
          }
          all.push(...batch);
          readBatch();
        },
        () => resolve({ entries: all, failed: true })
      );
    };
    readBatch();
  });
}

export interface ExtractedDropFiles {
  files: File[];
  truncated: boolean;
  depthLimited: boolean;
  readFailed: boolean;
}

/**
 * Extracts all files from a drag-and-drop DataTransfer, including recursively
 * traversing dropped folders via `webkitGetAsEntry()` with depth and count caps.
 */
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer,
  maxFiles: number = MAX_BATCH_FILES
): Promise<ExtractedDropFiles> {
  const files: File[] = [];
  let truncated = false;
  let depthLimited = false;
  let readFailed = false;

  const items = Array.from(dataTransfer.items ?? []);
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const walk = async (entry: FileSystemEntry, depth: number): Promise<void> => {
      if (files.length >= maxFiles) {
        truncated = true;
        return;
      }
      if (entry.isFile) {
        if (IGNORED_FILE_NAMES.has(entry.name)) return;
        let file: File;
        try {
          file = await readFileEntry(entry as FileSystemFileEntry);
        } catch {
          readFailed = true;
          return;
        }
        if (files.length >= maxFiles) {
          truncated = true;
          return;
        }
        files.push(file);
        return;
      }
      if (entry.isDirectory) {
        if (depth >= MAX_DIRECTORY_DEPTH) {
          depthLimited = true;
          return;
        }
        const { entries: children, failed } = await readAllDirectoryEntries(
          (entry as FileSystemDirectoryEntry).createReader()
        );
        if (failed) {
          readFailed = true;
        }
        for (const child of children) {
          if (files.length >= maxFiles) {
            truncated = true;
            return;
          }
          await walk(child, depth + 1);
        }
      }
    };

    for (const entry of entries) {
      if (files.length >= maxFiles) {
        truncated = true;
        break;
      }
      await walk(entry, 0);
    }

    return { files, truncated, depthLimited, readFailed };
  }

  const rawFiles = Array.from(dataTransfer.files ?? []).filter(
    (f) => !IGNORED_FILE_NAMES.has(f.name)
  );
  if (rawFiles.length > maxFiles) {
    return {
      files: rawFiles.slice(0, maxFiles),
      truncated: true,
      depthLimited: false,
      readFailed: false,
    };
  }
  return { files: rawFiles, truncated: false, depthLimited: false, readFailed: false };
}
