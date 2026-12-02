/**
 * Pure TypeScript Byte-mode QR Code SVG renderer (Versions 1-10, ECC Level M).
 * Renders scannable TOTP `otpauth://` URIs locally with zero network requests.
 */

import React, { useMemo } from 'react';

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(ecCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j += 1) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = [...data, ...new Array<number>(ecCount).fill(0)];
  for (let i = 0; i < data.length; i += 1) {
    const coef = res[i]!;
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j]! ^= gfMul(gen[j]!, coef);
      }
    }
  }
  return res.slice(data.length);
}

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: Array<{ count: number; dataCount: number }>;
  alignCenters: number[];
}

// Error correction Level M specs for Versions 1..10 (covers up to ~213 UTF-8 bytes)
const VERSION_SPECS: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, ecPerBlock: 10, blocks: [{ count: 1, dataCount: 16 }], alignCenters: [] },
  { version: 2, size: 25, dataCodewords: 28, ecPerBlock: 16, blocks: [{ count: 1, dataCount: 28 }], alignCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, ecPerBlock: 26, blocks: [{ count: 1, dataCount: 44 }], alignCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, ecPerBlock: 18, blocks: [{ count: 2, dataCount: 32 }], alignCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, ecPerBlock: 24, blocks: [{ count: 2, dataCount: 43 }], alignCenters: [6, 30] },
  { version: 6, size: 41, dataCodewords: 108, ecPerBlock: 16, blocks: [{ count: 4, dataCount: 27 }], alignCenters: [6, 34] },
  { version: 7, size: 45, dataCodewords: 124, ecPerBlock: 18, blocks: [{ count: 4, dataCount: 31 }], alignCenters: [6, 22, 38] },
  { version: 8, size: 49, dataCodewords: 154, ecPerBlock: 22, blocks: [{ count: 2, dataCount: 38 }, { count: 2, dataCount: 39 }], alignCenters: [6, 24, 42] },
  { version: 9, size: 53, dataCodewords: 182, ecPerBlock: 22, blocks: [{ count: 3, dataCount: 36 }, { count: 2, dataCount: 37 }], alignCenters: [6, 26, 46] },
  { version: 10, size: 57, dataCodewords: 216, ecPerBlock: 26, blocks: [{ count: 4, dataCount: 43 }, { count: 1, dataCount: 44 }], alignCenters: [6, 28, 50] },
];

function encodeQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  const spec = VERSION_SPECS.find((v) => {
    const headerBits = v.version <= 9 ? 12 : 20;
    return Math.ceil((headerBits + bytes.length * 8 + 4) / 8) <= v.dataCodewords;
  });

  if (!spec) {
    throw new Error('URI exceeds supported QR capacity');
  }

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxDataBits = spec.dataCodewords * 8;
  pushBits(0, Math.min(4, maxDataBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | (bits[i + j] ?? 0);
    dataBytes.push(byte);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < spec.dataCodewords) {
    dataBytes.push(pads[padIdx % 2]!);
    padIdx += 1;
  }

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const grp of spec.blocks) {
    for (let c = 0; c < grp.count; c += 1) {
      const slice = dataBytes.slice(offset, offset + grp.dataCount);
      offset += grp.dataCount;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
    }
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]!);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const ec of ecBlocks) interleaved.push(ec[i]!);
  }

  const bitStream: number[] = [];
  for (const byte of interleaved) {
    for (let b = 7; b >= 0; b -= 1) bitStream.push((byte >>> b) & 1);
  }

  const n = spec.size;
  const grid: Array<Array<number | null>> = Array.from({ length: n }, () => new Array(n).fill(null));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setModule = (r: number, c: number, val: number, isFunc = true) => {
    grid[r]![c] = val;
    if (isFunc) reserved[r]![c] = true;
  };

  const placeFinder = (row: number, col: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const on =
          r >= 0 &&
          r <= 6 &&
          c >= 0 &&
          c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setModule(rr, cc, on ? 1 : 0);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (const r of spec.alignCenters) {
    for (const c of spec.alignCenters) {
      if (reserved[r]![c]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setModule(r + dr, c + dc, on ? 1 : 0);
        }
      }
    }
  }

  for (let i = 8; i < n - 8; i += 1) {
    if (!reserved[6]![i]) setModule(6, i, i % 2 === 0 ? 1 : 0);
    if (!reserved[i]![6]) setModule(i, 6, i % 2 === 0 ? 1 : 0);
  }
  setModule(n - 8, 8, 1);

  // Reserve format info bits (use mask 0: Level M (00) + mask 000 -> format bits 101010000010010)
  const formatBits = [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0];
  for (let i = 0; i < 15; i += 1) {
    const bit = formatBits[i]!;
    if (i < 6) setModule(8, i, bit);
    else if (i < 8) setModule(8, i + 1, bit);
    else setModule(8, n - 15 + i, bit);

    if (i < 8) setModule(n - 1 - i, 8, bit);
    else if (i === 8) setModule(7, 8, bit);
    else setModule(14 - i, 8, bit);
  }

  // Reserve version info if version >= 7 (0x07C94 / 0x085BC / 0x09A99 / 0x0A4D3)
  if (spec.version >= 7) {
    const VERSION_BITS: Record<number, number> = {
      7: 0x07c94,
      8: 0x085bc,
      9: 0x09a99,
      10: 0x0a4d3,
    };
    const vBits = VERSION_BITS[spec.version]!;
    for (let i = 0; i < 18; i += 1) {
      const bit = (vBits >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = (i % 3) + n - 11;
      setModule(r, c, bit);
      setModule(c, r, bit);
    }
  }

  // Place data bits using mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < n; i += 1) {
      const r = up ? n - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (reserved[r]![c]) continue;
        const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx]! : 0;
        bitIdx += 1;
        const masked = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
        grid[r]![c] = masked;
      }
    }
    up = !up;
  }

  return grid.map((row) => row.map((cell) => cell === 1));
}

export const QrCodeSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 176 }) => {
  const matrix = useMemo(() => encodeQrMatrix(value), [value]);
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label="TOTP Authenticator QR Code"
      className="rounded border border-central-border bg-white"
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0F172A" />
          ) : null
        )
      )}
    </svg>
  );
};
