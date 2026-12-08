/**
 * GymDeck Member Mobile - Transformation Media Storage Service
 * Copies ImagePicker assets into persistent app document storage (`Paths.document/transformation`),
 * reconstructs paths dynamically on launch (surviving iOS container UUID changes), and keeps photos private.
 */

import type * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { FastAppStorage } from '../storage/FastAppStorage';

export interface TransformationMediaRecord {
  id: string;
  fileName: string;
  uri: string;
  date: string;
  milestone: string;
  width?: number;
  height?: number;
  isPrivate: true;
  isMissing?: boolean;
}

const STORAGE_KEY = 'member_transformation_photos_v1';
const DIR_NAME = 'transformation';

function getTransformDir(): Directory {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function readRecords(): TransformationMediaRecord[] {
  const raw = FastAppStorage.getString(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records: TransformationMediaRecord[]) {
  FastAppStorage.setString(STORAGE_KEY, JSON.stringify(records));
}

function resolveExtension(uri: string): string {
  const clean = uri.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.heic')) return 'heic';
  if (clean.endsWith('.webp')) return 'webp';
  return 'jpg';
}

export const TransformationMediaService = {
  /** Reconstructs live document-directory URIs and verifies file presence cleanly. */
  listPhotos(): TransformationMediaRecord[] {
    const records = readRecords();
    let dir: Directory | null = null;
    try {
      dir = getTransformDir();
    } catch {
      return records.map((r) => ({ ...r, isMissing: true }));
    }

    return records.map((r) => {
      const fileName = r.fileName || `${r.id}.jpg`;
      try {
        const file = new File(dir, fileName);
        return {
          ...r,
          fileName,
          uri: file.uri,
          isPrivate: true,
          isMissing: !file.exists,
        };
      } catch {
        return { ...r, fileName, isMissing: true };
      }
    });
  },

  /** Validates and copies a captured/picked asset into persistent private storage. */
  async persistAsset(
    asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>,
    milestone?: string
  ): Promise<TransformationMediaRecord> {
    if (!asset?.uri) {
      throw new Error('Selected image asset has no URI.');
    }

    const dir = getTransformDir();
    const id = `tf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ext = resolveExtension(asset.uri);
    const fileName = `${id}.${ext}`;
    const destFile = new File(dir, fileName);

    const srcFile = new File(asset.uri);
    await srcFile.copy(destFile);

    if (!destFile.exists) {
      throw new Error('Failed to verify copied image in document storage.');
    }

    const current = readRecords();
    const record: TransformationMediaRecord = {
      id,
      fileName,
      uri: destFile.uri,
      date: new Date().toISOString().slice(0, 10),
      milestone: milestone?.trim() || `Check-in #${current.length + 1}`,
      width: asset.width,
      height: asset.height,
      isPrivate: true,
    };
    writeRecords([record, ...current]);
    return record;
  },

  /** Safely deletes both stored file and metadata record. */
  deletePhoto(id: string): TransformationMediaRecord[] {
    const current = readRecords();
    const target = current.find((r) => r.id === id);
    if (target) {
      try {
        const dir = getTransformDir();
        const file = new File(dir, target.fileName || `${target.id}.jpg`);
        if (file.exists) {
          file.delete();
        }
      } catch {
        // Ignore filesystem delete errors cleanly
      }
    }
    const next = current.filter((r) => r.id !== id);
    writeRecords(next);
    return this.listPhotos();
  },

  /** Removes any unreferenced image files inside the transformation directory. */
  cleanupOrphans(): number {
    let removed = 0;
    try {
      const dir = getTransformDir();
      const referenced = new Set(
        readRecords().map((r) => r.fileName || `${r.id}.jpg`)
      );
      for (const entry of dir.list()) {
        if (entry instanceof File && !referenced.has(entry.name)) {
          entry.delete();
          removed += 1;
        }
      }
    } catch {
      return removed;
    }
    return removed;
  },
};
