import React, { useId, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

const FLUTE_WIDTH = 12;

/**
 * Architectural vertical fluted charcoal background with warm burnt-amber
 * grazing spotlights (top-right & bottom-left), matching the dark ribbed
 * architectural header aesthetic.
 */
export const FlutedHeaderBackground: React.FC = () => {
  const { width } = useWindowDimensions();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const fluteIndices = useMemo(() => {
    const count = Math.ceil(Math.max(width, 320) / FLUTE_WIDTH) + 1;
    return Array.from({ length: count }, (_, i) => i);
  }, [width]);

  const ids = {
    topRight: `fluteAmberTopRight_${uid}`,
    midRight: `fluteAmberMidRight_${uid}`,
    botLeft: `fluteAmberBotLeft_${uid}`,
    botRight: `fluteAmberBotRight_${uid}`,
    vignette: `fluteVignette_${uid}`,
    rib: `fluteRibShade_${uid}`,
  };

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {/* Top-right warm bronze/copper spotlight above & behind profile avatar */}
          <RadialGradient id={ids.topRight} cx="95%" cy="6%" r="46%">
            <Stop offset="0%" stopColor="#CE6C36" stopOpacity="0.46" />
            <Stop offset="40%" stopColor="#984A22" stopOpacity="0.28" />
            <Stop offset="75%" stopColor="#542611" stopOpacity="0.10" />
            <Stop offset="100%" stopColor="#191614" stopOpacity="0" />
          </RadialGradient>

          {/* Subtle right-edge warm wash behind QR action button */}
          <RadialGradient id={ids.midRight} cx="100%" cy="48%" r="34%">
            <Stop offset="0%" stopColor="#B05222" stopOpacity="0.22" />
            <Stop offset="55%" stopColor="#6C3014" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#191614" stopOpacity="0" />
          </RadialGradient>

          {/* Bottom-left warm burnt-sienna bloom rising behind primary tabs */}
          <RadialGradient id={ids.botLeft} cx="8%" cy="94%" r="52%">
            <Stop offset="0%" stopColor="#CC6A30" stopOpacity="0.46" />
            <Stop offset="38%" stopColor="#944820" stopOpacity="0.28" />
            <Stop offset="72%" stopColor="#522610" stopOpacity="0.11" />
            <Stop offset="100%" stopColor="#191614" stopOpacity="0" />
          </RadialGradient>

          {/* Bottom-right subtle warm corner catchlight */}
          <RadialGradient id={ids.botRight} cx="96%" cy="96%" r="30%">
            <Stop offset="0%" stopColor="#B05426" stopOpacity="0.26" />
            <Stop offset="55%" stopColor="#662E14" stopOpacity="0.10" />
            <Stop offset="100%" stopColor="#191614" stopOpacity="0" />
          </RadialGradient>

          {/* Vertical 3D cylindrical flute rib shading */}
          <LinearGradient id={ids.rib} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#080605" stopOpacity="0.36" />
            <Stop offset="16%" stopColor="#120E0B" stopOpacity="0.16" />
            <Stop offset="36%" stopColor="#FFE4CC" stopOpacity="0.05" />
            <Stop offset="52%" stopColor="#FFEBDC" stopOpacity="0.085" />
            <Stop offset="68%" stopColor="#FFE0C6" stopOpacity="0.04" />
            <Stop offset="84%" stopColor="#0E0A08" stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#080605" stopOpacity="0.36" />
          </LinearGradient>

          {/* Soft vertical depth vignette for crisp status-bar contrast */}
          <LinearGradient id={ids.vignette} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0.14" />
            <Stop offset="26%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="86%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.10" />
          </LinearGradient>
        </Defs>

        {/* Rich Charcoal-Espresso Base */}
        <Rect x="0" y="0" width="100%" height="100%" fill="#191614" />

        {/* Layered Warm Copper / Burnt-Sienna Ambient Blooms */}
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.topRight})`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.midRight})`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.botLeft})`} />
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.botRight})`} />

        {/* Architectural Vertical Fluted Ribbing */}
        {fluteIndices.map((idx) => (
          <Rect
            key={idx}
            x={idx * FLUTE_WIDTH}
            y="0"
            width={FLUTE_WIDTH}
            height="100%"
            fill={`url(#${ids.rib})`}
          />
        ))}

        {/* Subtle Top/Bottom Depth Vignette */}
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${ids.vignette})`} />
      </Svg>
    </View>
  );
};
