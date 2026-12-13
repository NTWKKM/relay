'use client';

import { MAX_BATCH_FILES } from './drop-utils';

const MAX_DIRECTORY_DEPTH = 8;
const IGNORED_FILE_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function readFileEntry(entry: FileSystemFileEntry): Promise<File | null> {
  return new Promise((resolve) => {
    entry.file(
      (file) => resolve(file),
      () => resolve(null)
    );
  });
}

function readAllDirectoryEntries(
  reader: FileSystemDirectoryReader
): Promise<FileSystemEntry[]> {
  return new Promise((resolve) => {
    const all: FileSystemEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve(all);
            return;
          }
          all.push(...batch);
          readBatch();
        },
        () => resolve(all)
      );
    };
    readBatch();
  });
}

export interface ExtractedDropFiles {
  files: File[];
  truncated: boolean;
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
        const file = await readFileEntry(entry as FileSystemFileEntry);
        if (file) {
          if (files.length >= maxFiles) {
            truncated = true;
            return;
          }
          files.push(file);
        }
        return;
      }
      if (entry.isDirectory) {
        if (depth >= MAX_DIRECTORY_DEPTH) return;
        const children = await readAllDirectoryEntries(
          (entry as FileSystemDirectoryEntry).createReader()
        );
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

    return { files, truncated };
  }

  const rawFiles = Array.from(dataTransfer.files ?? []).filter(
    (f) => !IGNORED_FILE_NAMES.has(f.name)
  );
  if (rawFiles.length > maxFiles) {
    return { files: rawFiles.slice(0, maxFiles), truncated: true };
  }
  return { files: rawFiles, truncated: false };
}
