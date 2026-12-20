/**
 * GymDeck Owner Mobile - Coming Soon Overlay
 *
 * Deep semi-transparent dark layer covering the non-scrollable viewable area
 * with the clean transparent "WORKING" vector illustration and refined,
 * compact "COMING SOON" typography centered underneath.
 */

import React from 'react';
import { View, Text, Image, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout } from '../../theme/spacing';

const WORKING_ILLUSTRATION = require('../../../assets/working-coming-soon.png');
const ILLUSTRATION_ASPECT = 455 / 1079;

interface ComingSoonCutoutOverlayProps {
  /** Height of fixed header above this view (defaults to 184 for Home/Finance tabs) */
  headerOffset?: number;
  // Kept optional so existing callers don't break
  notchLabel?: string;
  tagline?: string;
  accentColor?: string;
  headline?: string;
  highlights?: string[];
  icon?: React.ReactNode;
}

export const ComingSoonCutoutOverlay: React.FC<ComingSoonCutoutOverlayProps> = ({
  headerOffset = 184,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const viewportHeight = Math.max(windowHeight - (insets.top + headerOffset), 440);
  const imgWidth = Math.min(windowWidth - 36, 356);
  const imgHeight = Math.round(imgWidth * ILLUSTRATION_ASPECT);

  return (
    <View style={[styles.overlayRoot, { height: viewportHeight }]} pointerEvents="box-none">
      {/* Deep semi-transparent dark layer over the entire viewable page */}
      <View
        style={[
          styles.darkOverlay,
          { paddingBottom: layout.bottomNavHeight + Math.max(insets.bottom, 14) },
        ]}
        pointerEvents="auto"
      >
        {/* Subtle ambient coral radial glow behind the vector */}
        <View style={styles.ambientGlowWrap} pointerEvents="none">
          <Svg width={windowWidth} height={300}>
            <Defs>
              <RadialGradient id="workingGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#EA4303" stopOpacity="0.16" />
                <Stop offset="60%" stopColor="#EA4303" stopOpacity="0.04" />
                <Stop offset="100%" stopColor="#04070D" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#workingGlow)" />
          </Svg>
        </View>

        <View style={styles.centerComposition}>
          <Image
            source={WORKING_ILLUSTRATION}
            style={{ width: imgWidth, height: imgHeight }}
            resizeMode="contain"
          />

          <Text style={styles.comingSoonText}>COMING SOON</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  darkOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(4, 7, 13, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  ambientGlowWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerComposition: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonText: {
    marginTop: 18,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: 6,
    color: 'rgba(248, 250, 252, 0.92)',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});

export default ComingSoonCutoutOverlay;
