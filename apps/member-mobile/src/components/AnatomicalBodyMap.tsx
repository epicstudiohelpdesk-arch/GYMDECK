/**
 * GymDeck Member Mobile - GymMane Anatomical Muscular Physique Body Map
 * Faithful SVG renderer for MALE_BODY_SVG and FEMALE_BODY_SVG (535x462 dual layout).
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import {
  FEMALE_BODY_SVG,
  MALE_BODY_SVG,
  type BodySvgData,
} from '../services/gymmane/gymManeBodySvg';
import type { BodyMapMuscle } from '../services/gymmane/gymManeEngine';

export type BodyPhysique = 'male' | 'female';
export type BodyViewMode = 'dual' | 'front' | 'back';

export const SVG_KEY_TO_MUSCLE: Record<string, BodyMapMuscle> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearm: 'Forearms',
  abdomen: 'Abs',
  obliques: 'Obliques',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
  glutes: 'Glutes',
  back: 'Lats',
  trapezius: 'Upper Back',
  lowerback: 'Lower Back',
};

interface AnatomicalBodyMapProps {
  physique: BodyPhysique;
  viewMode: BodyViewMode;
  selectedMuscles: BodyMapMuscle[];
  onToggleMuscle?: (muscle: BodyMapMuscle) => void;
  /** Optional heatmap intensities (0..1) per BodyMapMuscle when used for analytics */
  heatMap?: Partial<Record<BodyMapMuscle, number>>;
  maxWidth: number;
}

const VIEW_BOX_MAP: Record<BodyViewMode, { viewBox: string; ratio: number }> = {
  dual: { viewBox: '0 0 535 462', ratio: 462 / 535 },
  front: { viewBox: '0 0 265 462', ratio: 462 / 265 },
  back: { viewBox: '270 0 265 462', ratio: 462 / 265 },
};

const COLOR_SILHOUETTE = '#16181D';
const COLOR_BODY_LITE = '#242830';
const COLOR_MUSCLE_IDLE = '#3B424F';
const COLOR_MUSCLE_SELECTED = '#D4F74E';
const COLOR_STROKE_IDLE = '#15171B';
const COLOR_STROKE_SELECTED = '#F1FFA8';

function resolveHeatColor(intensity: number): string {
  if (intensity <= 0) return COLOR_MUSCLE_IDLE;
  if (intensity < 0.35) return '#566932';
  if (intensity < 0.7) return '#95BC40';
  return COLOR_MUSCLE_SELECTED;
}

/** Renders GymMane's layered anatomical muscular SVG (front, back, or dual side-by-side). */
export const AnatomicalBodyMap = React.memo(function AnatomicalBodyMap({
  physique,
  viewMode,
  selectedMuscles,
  onToggleMuscle,
  heatMap,
  maxWidth,
}: AnatomicalBodyMapProps) {
  const svgData: BodySvgData = physique === 'female' ? FEMALE_BODY_SVG : MALE_BODY_SVG;
  const viewCfg = VIEW_BOX_MAP[viewMode];

  // Keep dual full width inside card; constrain single-side zoom so it stays crisp and comfortable
  const renderWidth = viewMode === 'dual' ? maxWidth : Math.min(maxWidth * 0.72, 235);
  const renderHeight = Math.round(renderWidth * viewCfg.ratio);

  const hasHeadCut = svgData.head.length > 0;
  const hasHeadInner = svgData.headInner.length > 0;
  const clipPrefix = `gm_${physique}_${viewMode}`;

  const getMuscleColors = (svgKey: string) => {
    const muscle = SVG_KEY_TO_MUSCLE[svgKey];
    if (!muscle) {
      return { fill: COLOR_MUSCLE_IDLE, stroke: COLOR_STROKE_IDLE, strokeWidth: 0.8 };
    }
    const isSelected = selectedMuscles.includes(muscle);
    if (isSelected) {
      return {
        fill: COLOR_MUSCLE_SELECTED,
        stroke: COLOR_STROKE_SELECTED,
        strokeWidth: 1.15,
      };
    }
    if (heatMap && heatMap[muscle] !== undefined) {
      return {
        fill: resolveHeatColor(heatMap[muscle] ?? 0),
        stroke: COLOR_STROKE_IDLE,
        strokeWidth: 0.85,
      };
    }
    return { fill: COLOR_MUSCLE_IDLE, stroke: COLOR_STROKE_IDLE, strokeWidth: 0.85 };
  };

  const handlePress = (svgKey: string) => {
    if (!onToggleMuscle) return;
    const muscle = SVG_KEY_TO_MUSCLE[svgKey];
    if (muscle) onToggleMuscle(muscle);
  };

  return (
    <View style={styles.container}>
      <Svg
        width={renderWidth}
        height={renderHeight}
        viewBox={viewCfg.viewBox}
      >
        {(hasHeadCut || hasHeadInner) && (
          <Defs>
            {hasHeadCut && (
              <ClipPath id={`${clipPrefix}_base`}>
                <Rect
                  x={-svgData.w}
                  y={svgData.headCut}
                  width={svgData.w * 3}
                  height={svgData.h * 2}
                />
              </ClipPath>
            )}
            {hasHeadInner && (
              <ClipPath id={`${clipPrefix}_muscles`}>
                <Rect
                  x={-svgData.w}
                  y={svgData.headCut}
                  width={svgData.w * 3}
                  height={svgData.h * 2}
                />
                {svgData.headInner.map((d, idx) => (
                  <Path key={`hi_${idx}`} d={d} />
                ))}
              </ClipPath>
            )}
          </Defs>
        )}

        {/* Base silhouette & anatomical body layer */}
        <G clipPath={hasHeadCut ? `url(#${clipPrefix}_base)` : undefined}>
          {svgData.main.map((d, idx) => (
            <Path key={`main_${idx}`} d={d} fill={COLOR_SILHOUETTE} />
          ))}
          {svgData.lite.map((d, idx) => (
            <Path key={`lite_${idx}`} d={d} fill={COLOR_BODY_LITE} />
          ))}
        </G>

        {/* Female head overlay drawn above headCut */}
        {hasHeadCut &&
          svgData.head.map((d, idx) => (
            <Path key={`head_${idx}`} d={d} fill={COLOR_BODY_LITE} />
          ))}

        {/* Interactive anatomical muscle groups */}
        <G clipPath={hasHeadInner ? `url(#${clipPrefix}_muscles)` : undefined}>
          {Object.entries(svgData.fills).map(([svgKey, paths]) => {
            const { fill, stroke, strokeWidth } = getMuscleColors(svgKey);
            return paths.map((d, idx) => (
              <Path
                key={`fill_${svgKey}_${idx}`}
                d={d}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
                onPress={onToggleMuscle ? () => handlePress(svgKey) : undefined}
              />
            ));
          })}
        </G>

        {/* Generous hit-target overlay polygons (ported from muscleHits / femaleHits) */}
        {onToggleMuscle &&
          Object.entries(svgData.hits).map(([svgKey, paths]) =>
            paths.map((d, idx) => (
              <Path
                key={`hit_${svgKey}_${idx}`}
                d={d}
                fill="transparent"
                onPress={() => handlePress(svgKey)}
              />
            ))
          )}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
