import React, { useMemo } from 'react';
// @ts-expect-error Untyped pure-JS ISO/IEC 18004 QR engine
import qrcode from './qrLib';

export const QrCodeSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 192 }) => {
  const matrix = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const rows: boolean[][] = [];
    for (let r = 0; r < count; r += 1) {
      const row: boolean[] = [];
      for (let c = 0; c < count; c += 1) {
        row.push(Boolean(qr.isDark(r, c)));
      }
      rows.push(row);
    }
    return rows;
  }, [value]);

  const n = matrix.length;
  const quiet = 4;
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
            <rect
              key={`${r}-${c}`}
              x={c + quiet}
              y={r + quiet}
              width={1}
              height={1}
              fill="#000000"
            />
          ) : null
        )
      )}
    </svg>
  );
};
