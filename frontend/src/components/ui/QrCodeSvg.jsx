import { useMemo } from 'react';
import { generateQrMatrix } from '../../utils/qrCode';

export function QrCodeSvg({ value, size = 180, label = 'MFA Authenticator QR Code' }) {
  const matrix = useMemo(() => (value ? generateQrMatrix(value) : []), [value]);

  if (!value || matrix.length === 0) return null;
  const n = matrix.length;
  const quiet = 4;
  const total = n + quiet * 2;

  return (
    <div
      style={{
        display: 'inline-flex',
        padding: 10,
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid var(--cs-border)',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
      >
        <rect width={total} height={total} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((cell, c) =>
            cell ? <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0f172a" /> : null
          )
        )}
      </svg>
    </div>
  );
}
