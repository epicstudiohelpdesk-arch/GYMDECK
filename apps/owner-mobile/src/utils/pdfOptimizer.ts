/**
 * GymDeck Owner Mobile - Offline Structural PDF Compression & Optimization Engine
 *
 * Mirrors the desktop Rust `PdfOptimizer` pipeline in pure TypeScript:
 * 1. Parse PDF object graph (`pdf-lib`)
 * 2. Strip trailer `/Info` & catalog `/Metadata` / `/PieceInfo`
 * 3. Safe resource stream deduplication (content + dict equality)
 * 4. Lossless `/FlateDecode` level-9 stream recompression (`pako`)
 * 5. Compressed Cross-Reference Stream (`useObjectStreams: true`) reconstruction
 */

import * as FileSystem from 'expo-file-system/legacy';
import pako from 'pako';
import { PDFDocument, PDFName, PDFRawStream, PDFRef } from 'pdf-lib';

export interface PdfOptimizationResult {
  uri: string;
  originalSize: number;
  optimizedSize: number;
  savedPercent: number;
  wasOptimized: boolean;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = globalThis.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode.apply(null, Array.from(chunk)));
  }
  return globalThis.btoa(parts.join(''));
}

function fnv1aHash(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function stripMetadataAndPrivacyInfo(pdfDoc: PDFDocument): void {
  try {
    delete (pdfDoc.context.trailerInfo as any).Info;
  } catch {
    // Ignore trailer cleanup errors
  }

  try {
    pdfDoc.catalog.delete(PDFName.of('Metadata'));
    pdfDoc.catalog.delete(PDFName.of('PieceInfo'));
  } catch {
    // Ignore catalog cleanup errors
  }
}

function buildStreamSignature(stream: PDFRawStream): string {
  const dict = stream.dict;
  const subtype = dict.get(PDFName.of('Subtype'))?.toString() || '';
  const width = dict.get(PDFName.of('Width'))?.toString() || '';
  const height = dict.get(PDFName.of('Height'))?.toString() || '';
  const colorSpace = dict.get(PDFName.of('ColorSpace'))?.toString() || '';
  const bbox = dict.get(PDFName.of('BBox'))?.toString() || '';
  const matrix = dict.get(PDFName.of('Matrix'))?.toString() || '';
  const filter = dict.get(PDFName.of('Filter'))?.toString() || '';
  const resources = dict.get(PDFName.of('Resources'))?.toString() || '';
  return [
    stream.contents.length,
    fnv1aHash(stream.contents),
    subtype,
    width,
    height,
    colorSpace,
    bbox,
    matrix,
    filter,
    resources,
  ].join('|');
}

function optimizeStreams(pdfDoc: PDFDocument): void {
  const seenBySig = new Map<string, { ref: PDFRef; stream: PDFRawStream }>();
  const refRemap = new Map<PDFRef, PDFRef>();

  for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;

    const dict = obj.dict;
    const filterObj = dict.get(PDFName.of('Filter'));
    const filterStr = filterObj?.toString() || '';
    const isImage = dict.get(PDFName.of('Subtype'))?.toString() === '/Image';
    const hasMask = Boolean(dict.get(PDFName.of('SMask')) || dict.get(PDFName.of('Mask')) || dict.get(PDFName.of('ImageMask')));

    // Phase 4: Lossless Flate level-9 recompression for uncompressed or Flate streams
    if (!hasMask && (!filterObj || filterStr === '/FlateDecode')) {
      try {
        const rawBytes =
          filterStr === '/FlateDecode' ? pako.inflate(obj.contents) : obj.contents;
        const deflated = pako.deflate(rawBytes, { level: 9 });
        if (deflated.length < obj.contents.length) {
          const updatedStream = PDFRawStream.of(dict, deflated);
          dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
          dict.set(PDFName.of('Length'), pdfDoc.context.obj(deflated.length));
          pdfDoc.context.assign(ref, updatedStream);
        }
      } catch {
        // Keep original stream if inflate/deflate fails
      }
    }

    // Phase 3: Strict structural deduplication (only when bytes + layout dict match)
    if (!isImage && obj.contents.length > 64) {
      const currentObj = pdfDoc.context.lookup(ref);
      if (currentObj instanceof PDFRawStream) {
        const sig = buildStreamSignature(currentObj);
        const existing = seenBySig.get(sig);
        if (existing && bytesEqual(existing.stream.contents, currentObj.contents)) {
          refRemap.set(ref, existing.ref);
        } else {
          seenBySig.set(sig, { ref, stream: currentObj });
        }
      }
    }
  }

  // Apply safe deduplicated reference swaps in page content arrays if any
  if (refRemap.size > 0) {
    for (const page of pdfDoc.getPages()) {
      const contentsRef = page.node.get(PDFName.of('Contents'));
      if (contentsRef instanceof PDFRef && refRemap.has(contentsRef)) {
        page.node.set(PDFName.of('Contents'), refRemap.get(contentsRef)!);
      }
    }
  }
}

export async function optimizePdfFile(uri: string): Promise<PdfOptimizationResult> {
  try {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const originalBytes = base64ToUint8Array(base64);
    const originalSize = originalBytes.length;

    if (originalSize === 0) {
      return { uri, originalSize: 0, optimizedSize: 0, savedPercent: 0, wasOptimized: false };
    }

    // Phase 1: Parse object graph
    const pdfDoc = await PDFDocument.load(originalBytes, {
      updateMetadata: false,
      ignoreEncryption: true,
    });

    // Phase 2: Strip metadata & privacy info
    stripMetadataAndPrivacyInfo(pdfDoc);

    // Phase 3 & 4: Stream recompression + safe deduplication
    optimizeStreams(pdfDoc);

    // Phase 5: Reconstruct with compressed Cross-Reference Stream
    const optimizedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });

    if (optimizedBytes.length >= originalSize) {
      return {
        uri,
        originalSize,
        optimizedSize: originalSize,
        savedPercent: 0,
        wasOptimized: false,
      };
    }

    const cacheBase = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
    const outPath = `${cacheBase}gymdeck_opt_${Date.now()}.pdf`;
    await FileSystem.writeAsStringAsync(outPath, uint8ArrayToBase64(optimizedBytes), {
      encoding: FileSystem.EncodingType.Base64,
    });

    const savedPercent = Math.round(((originalSize - optimizedBytes.length) / originalSize) * 100);
    return {
      uri: outPath,
      originalSize,
      optimizedSize: optimizedBytes.length,
      savedPercent,
      wasOptimized: true,
    };
  } catch (err) {
    console.warn('[PdfOptimizer] Bypassing optimization, keeping original PDF:', err);
    return {
      uri,
      originalSize: 0,
      optimizedSize: 0,
      savedPercent: 0,
      wasOptimized: false,
    };
  }
}
