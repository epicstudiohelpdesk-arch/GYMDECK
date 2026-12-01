import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

export interface QrScannerIconProps {
  size?: number;
  color?: string;
}

/**
 * Precision 24x24 grid-snapped QR Scanner vector icon.
 * Pairs sleek rounded viewfinder corner brackets with three crisp QR finder
 * frames and a balanced 5-module data matrix for razor-sharp legibility at small sizes.
 */
export const QrScannerIcon: React.FC<QrScannerIconProps> = ({
  size = 22,
  color = '#000000',
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* 4 Crisp Rounded Viewfinder Corner Brackets */}
      <Path
        d="M2.5 6.8V4.7A2.2 2.2 0 0 1 4.7 2.5H6.8"
        stroke={color}
        strokeWidth={1.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.2 2.5H19.3A2.2 2.2 0 0 1 21.5 4.7V6.8"
        stroke={color}
        strokeWidth={1.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M2.5 17.2V19.3A2.2 2.2 0 0 0 4.7 21.5H6.8"
        stroke={color}
        strokeWidth={1.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.2 21.5H19.3A2.2 2.2 0 0 0 21.5 19.3V17.2"
        stroke={color}
        strokeWidth={1.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3 Authentic QR Finder Frames (Top-Left, Top-Right, Bottom-Left) */}
      <Rect
        x="5.4"
        y="5.4"
        width="4.8"
        height="4.8"
        rx="1.2"
        stroke={color}
        strokeWidth={1.8}
      />
      <Rect
        x="13.8"
        y="5.4"
        width="4.8"
        height="4.8"
        rx="1.2"
        stroke={color}
        strokeWidth={1.8}
      />
      <Rect
        x="5.4"
        y="13.8"
        width="4.8"
        height="4.8"
        rx="1.2"
        stroke={color}
        strokeWidth={1.8}
      />

      {/* Bottom-Right QR Data Matrix Modules */}
      <Rect x="13" y="13" width="2.2" height="2.2" rx="0.6" fill={color} />
      <Rect x="17.2" y="13" width="2.2" height="2.2" rx="0.6" fill={color} />
      <Rect x="15.1" y="15.1" width="2.2" height="2.2" rx="0.6" fill={color} />
      <Rect x="13" y="17.2" width="2.2" height="2.2" rx="0.6" fill={color} />
      <Rect x="17.2" y="17.2" width="2.2" height="2.2" rx="0.6" fill={color} />
    </Svg>
  );
};
