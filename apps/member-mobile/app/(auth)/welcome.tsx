/**
 * GymDeck Member Mobile - Editorial Welcome Screen
 *
 * Refined layout matching the reference composition:
 * - Matte charcoal (#121315) canvas
 * - Slightly tilted handwritten callouts ("Small Steps Real Change" & "More Energy Happier You")
 * - Layered volt-lime S-curve ribbon cradling the B&W runner cutout
 * - Crisp curved ribbon typography ("A HEALTHIER YOU EVERYDAY.")
 * - Bold "Track Your Progress" display headline & full-width volt-lime CTA
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, {
  Path,
  Defs,
  LinearGradient,
  Stop,
  Text as SvgText,
  TextPath,
} from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';

const RUNNER_IMAGE = require('../../assets/images/welcome-runner.png');

export default function WelcomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const isCompact = height < 760;
  const stageHeight = Math.min(Math.max(height * 0.52, 350), 475);
  const runnerWidth = Math.min(width * 0.62, 260);
  const runnerHeight = runnerWidth * 1.32;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />

      {/* Top-Left Tilted Editorial Callout */}
      <View style={styles.topCallout}>
        <Text style={[styles.calloutLine, styles.calloutAccent]}>Small</Text>
        <Text style={styles.calloutLine}>Steps</Text>
        <Text style={styles.calloutLine}>Real</Text>
        <Text style={styles.calloutLine}>Change</Text>
        <Svg width={88} height={18} viewBox="0 0 88 18" style={{ marginTop: 2 }}>
          <Path
            d="M2 6 C 26 3, 56 2, 84 4"
            stroke="#D4F74E"
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M28 13 C 33 10, 38 15, 44 12"
            stroke="#D4F74E"
            strokeWidth={1.8}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </View>

      {/* Center Hero Stage */}
      <View style={[styles.heroStage, { height: stageHeight }]}>
        {/* Back Layer: Sweeping S-Curve Volt Ribbon + Curved Typography */}
        <Svg
          width={width}
          height={stageHeight}
          viewBox="0 0 390 460"
          preserveAspectRatio="xMidYMid meet"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id="ribbonBack" x1="0%" y1="50%" x2="100%" y2="35%">
              <Stop offset="0%" stopColor="#B8F227" />
              <Stop offset="55%" stopColor="#D4F74E" />
              <Stop offset="100%" stopColor="#E6FF8F" />
            </LinearGradient>
            <LinearGradient id="ribbonFront" x1="15%" y1="100%" x2="85%" y2="0%">
              <Stop offset="0%" stopColor="#D4F74E" />
              <Stop offset="40%" stopColor="#EAFF99" />
              <Stop offset="100%" stopColor="#EEFFB0" />
            </LinearGradient>
            {/* Smooth, wide S-curve path centered inside the right ribbon */}
            <Path
              id="ribbonTextPath"
              d="M 222 360 C 264 316, 272 252, 254 188 C 238 130, 254 74, 322 54 C 350 46, 376 46, 400 48"
            />
          </Defs>

          {/* Horizontal wave behind runner */}
          <Path
            d="M -30 220 C 38 242, 92 272, 168 250 C 248 228, 318 164, 420 154"
            stroke="url(#ribbonBack)"
            strokeWidth={50}
            strokeLinecap="round"
            fill="none"
          />

          {/* Cradling U-curve & rising S-curve ribbon */}
          <Path
            d="M 22 278 C 28 380, 126 420, 206 370 C 268 330, 276 250, 252 180 C 232 120, 250 64, 324 46 C 354 38, 386 40, 418 44"
            stroke="url(#ribbonFront)"
            strokeWidth={56}
            strokeLinecap="round"
            fill="none"
          />

          {/* Curved Typography centered along the S-curve */}
          <SvgText
            fill="#141517"
            fontSize="14.5"
            fontWeight="700"
            letterSpacing="1.8"
          >
            <TextPath href="#ribbonTextPath" startOffset="4%">
              A HEALTHIER   YOU   EVERYDAY.
            </TextPath>
          </SvgText>
        </Svg>

        {/* High-Contrast B&W Runner Cutout */}
        <Image
          source={RUNNER_IMAGE}
          style={[
            styles.runnerImage,
            {
              width: runnerWidth,
              height: runnerHeight,
              left: width * 0.03,
              bottom: stageHeight * 0.08,
            },
          ]}
          resizeMode="contain"
          accessibilityLabel="Athletic runner in motion"
        />

        {/* Top Layer: 3 Energy Sparks above runner head */}
        <Svg
          width={width}
          height={stageHeight}
          viewBox="0 0 390 460"
          preserveAspectRatio="xMidYMid meet"
          style={[StyleSheet.absoluteFill, { zIndex: 4 }]}
          pointerEvents="none"
        >
          <Path
            d="M 118 102 L 109 86 M 133 93 L 132 75 M 149 99 L 157 85"
            stroke="#D4F74E"
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>

        {/* Bottom-Right Handwritten Callout */}
        <View style={styles.rightCallout}>
          <Text style={styles.rightCalloutText}>More</Text>
          <Text style={styles.rightCalloutText}>Energy</Text>
          <Text style={styles.rightCalloutText}>Happier</Text>
          <Text style={styles.rightCalloutText}>You</Text>
          <Svg width={36} height={16} viewBox="0 0 36 16" style={{ marginTop: 3 }}>
            <Path
              d="M3 10 C 12 4, 22 4, 31 9 M 24 3 L 32 9 L 23 13"
              stroke="#D4F74E"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </View>
      </View>

      {/* Bottom Headline, Subtitle & Primary CTA */}
      <View style={[styles.bottomSection, isCompact && styles.bottomSectionCompact]}>
        <Text style={[styles.headline, isCompact && styles.headlineCompact]}>
          Track{'\n'}Your <Text style={styles.headlineAccent}>Progress</Text>
        </Text>

        <Text style={styles.subtitle}>
          Build better habits, one activity at a time.
        </Text>

        <TouchableOpacity
          style={styles.ctaButton}
          onPress={() => router.push('/(auth)/login')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Get started"
        >
          <Text style={styles.ctaText}>Get started</Text>
          <ArrowRight size={20} color="#111318" strokeWidth={2.2} style={{ marginLeft: 10 }} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121315',
    justifyContent: 'space-between',
  },
  topCallout: {
    paddingHorizontal: 28,
    paddingTop: 10,
    zIndex: 5,
    alignSelf: 'flex-start',
    transform: [{ rotate: '-5deg' }],
  },
  calloutLine: {
    color: '#F4F4F5',
    fontSize: 17,
    fontWeight: '500',
    fontStyle: 'italic',
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  calloutAccent: {
    color: '#D4F74E',
    fontWeight: '600',
  },
  heroStage: {
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  runnerImage: {
    position: 'absolute',
    zIndex: 3,
  },
  rightCallout: {
    position: 'absolute',
    right: 20,
    bottom: 18,
    alignItems: 'center',
    zIndex: 5,
    transform: [{ rotate: '-4deg' }],
  },
  rightCalloutText: {
    color: '#E4E4E7',
    fontSize: 14,
    fontWeight: '500',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  bottomSection: {
    paddingHorizontal: 22,
    paddingBottom: 16,
  },
  bottomSectionCompact: {
    paddingBottom: 10,
  },
  headline: {
    color: '#FFFFFF',
    fontSize: 42,
    fontWeight: '800',
    lineHeight: 46,
    letterSpacing: -1.2,
  },
  headlineCompact: {
    fontSize: 36,
    lineHeight: 40,
  },
  headlineAccent: {
    color: '#D4F74E',
  },
  subtitle: {
    color: '#A1A1AA',
    fontSize: 15.5,
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 22,
    maxWidth: 290,
  },
  ctaButton: {
    height: 56,
    borderRadius: 14,
    backgroundColor: '#D4F74E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D4F74E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  ctaText: {
    color: '#111318',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
});
