/**
 * GymDeck Member Mobile - Editorial Welcome Screen
 *
 * - Safe-area responsive scaling across all device screen sizes
 * - Ethnocentric-Regular GYMDECK branding header + professional slogan
 * - Faded gym equipment background silhouettes
 * - Dual volt-lime S-curve ribbons (2nd curve cleanly behind 1st curve)
 * - Transparent B&W runner cutout layered on top with 3 short, thick volt-lime
 *   accent lines locked directly above the runner's head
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, {
  Path,
  Defs,
  LinearGradient,
  RadialGradient,
  Pattern,
  Stop,
  Text as SvgText,
  TextPath,
  Circle,
  Rect,
  G,
  Line,
} from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';

const RUNNER_IMAGE = require('../../assets/images/welcome-runner.png');

export default function WelcomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Compute safe usable bounds so every component scales cleanly on any device
  const topPad = Math.max(insets.top + 8, 22);
  const bottomPad = Math.max(insets.bottom + 10, 20);
  const safeHeight = Math.max(height - topPad - bottomPad, 520);
  const safeWidth = Math.min(width, 460);

  const scale = Math.min(Math.max(safeHeight / 760, 0.78), 1.15);
  const hScale = Math.min(Math.max(safeWidth / 390, 0.85), 1.15);

  const stageHeight = Math.round(safeHeight * 0.56);
  const runnerWidth = Math.min(safeWidth * 0.74, stageHeight * 0.72);
  const runnerHeight = Math.round(runnerWidth * 1.24);

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: topPad,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <StatusBar barStyle="light-content" />

      {/* Subtle Faded Grid + Gym Equipment Background Layer */}
      <Svg
        width={width}
        height={height}
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={styles.bgEquipmentLayer}
        pointerEvents="none"
      >
        <Defs>
          <Pattern id="bgGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <Path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(255, 255, 255, 0.048)"
              strokeWidth="1"
            />
          </Pattern>
          <RadialGradient id="gridGlow" cx="50%" cy="44%" r="55%">
            <Stop offset="0%" stopColor="#D4F74E" stopOpacity="0.065" />
            <Stop offset="65%" stopColor="#D4F74E" stopOpacity="0.015" />
            <Stop offset="100%" stopColor="#121315" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="edgeVignette" cx="50%" cy="46%" r="62%">
            <Stop offset="35%" stopColor="#121315" stopOpacity="0" />
            <Stop offset="100%" stopColor="#121315" stopOpacity="0.82" />
          </RadialGradient>
        </Defs>

        {/* Architectural Faded Grid */}
        <Rect x={0} y={0} width={390} height={844} fill="url(#bgGrid)" />

        {/* Soft Volt-Lime Ambient Center Glow */}
        <Rect x={0} y={0} width={390} height={844} fill="url(#gridGlow)" />

        {/* Subtle Edge Vignette so Grid Fades Out Smoothly */}
        <Rect x={0} y={0} width={390} height={844} fill="url(#edgeVignette)" />

        {/* Accent Crosshair Plus Marks at Grid Intersections */}
        <G stroke="rgba(212, 247, 78, 0.14)" strokeWidth={1.2} strokeLinecap="round">
          <Line x1={60} y1={160} x2={68} y2={160} />
          <Line x1={64} y1={156} x2={64} y2={164} />
          <Line x1={316} y1={288} x2={324} y2={288} />
          <Line x1={320} y1={284} x2={320} y2={292} />
          <Line x1={92} y1={544} x2={100} y2={544} />
          <Line x1={96} y1={540} x2={96} y2={548} />
        </G>

        {/* Top-Right Tilted Dumbbell */}
        <G transform="translate(278, 84) rotate(-26)" opacity={0.07}>
          <Rect x={0} y={14} width={76} height={10} rx={4} fill="#FFFFFF" />
          <Rect x={6} y={2} width={12} height={34} rx={4} fill="#FFFFFF" />
          <Rect x={20} y={6} width={8} height={26} rx={3} fill="#FFFFFF" />
          <Rect x={48} y={6} width={8} height={26} rx={3} fill="#FFFFFF" />
          <Rect x={58} y={2} width={12} height={34} rx={4} fill="#FFFFFF" />
        </G>

        {/* Upper-Left Weight Plate Ring */}
        <G transform="translate(-26, 168)" opacity={0.045}>
          <Circle cx={60} cy={60} r={54} stroke="#FFFFFF" strokeWidth={8} fill="none" />
          <Circle cx={60} cy={60} r={34} stroke="#FFFFFF" strokeWidth={2} fill="none" />
          <Circle cx={60} cy={60} r={12} stroke="#FFFFFF" strokeWidth={4} fill="none" />
        </G>

        {/* Mid-Right Kettlebell Silhouette */}
        <G transform="translate(304, 468) rotate(12)" opacity={0.06}>
          <Path
            d="M 18 20 C 18 6, 42 6, 42 20"
            stroke="#D4F74E"
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
          />
          <Circle cx={30} cy={42} r={22} fill="#D4F74E" />
        </G>

        {/* Bottom-Left Barbell & Plates */}
        <G transform="translate(18, 578) rotate(-14)" opacity={0.05}>
          <Rect x={0} y={18} width={120} height={6} rx={3} fill="#FFFFFF" />
          <Rect x={10} y={4} width={10} height={34} rx={3} fill="#FFFFFF" />
          <Rect x={23} y={8} width={7} height={26} rx={2} fill="#FFFFFF" />
          <Rect x={90} y={8} width={7} height={26} rx={2} fill="#FFFFFF" />
          <Rect x={100} y={4} width={10} height={34} rx={3} fill="#FFFFFF" />
        </G>
      </Svg>

      {/* Top-Left Brand Header in Ethnocentric Font + Slogan */}
      <View style={[styles.topBrand, { paddingHorizontal: Math.round(22 * hScale) }]}>
        <Text
          style={[
            styles.brandTitle,
            {
              fontSize: Math.round(20 * scale),
              letterSpacing: 2.2,
            },
          ]}
        >
          GYM<Text style={styles.brandTitleAccent}>DECK</Text>
        </Text>
        <Text
          style={[
            styles.brandSlogan,
            {
              fontSize: Math.round(10 * scale),
              letterSpacing: 2.4,
            },
          ]}
        >
          TRAIN SMART. LIVE STRONG.
        </Text>
      </View>

      {/* Center Hero Stage */}
      <View style={[styles.heroStage, { height: stageHeight }]}>
        {/* Dual Volt-Lime Curves (2nd behind, 1st in front with text) */}
        <Svg
          width={width}
          height={stageHeight}
          viewBox="0 0 390 480"
          preserveAspectRatio="xMidYMid meet"
          style={[StyleSheet.absoluteFill, { overflow: 'visible' }]}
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
            <Path
              id="ribbonTextPath"
              d="M 220 368 C 264 322, 272 256, 254 190 C 238 132, 254 72, 322 52 C 350 44, 376 44, 400 46"
            />
          </Defs>

          {/* 2nd Curve (behind 1st curve, no text) */}
          <Path
            d="M -30 226 C 38 248, 92 278, 168 256 C 248 234, 318 172, 420 162"
            stroke="url(#ribbonBack)"
            strokeWidth={50}
            strokeLinecap="round"
            fill="none"
          />

          {/* 1st Curve (in front of 2nd curve, left attached, rising cleanly on right) */}
          <Path
            d="M -35 248 C 5 225, 42 252, 56 300 C 78 378, 146 418, 208 374 C 268 332, 276 256, 252 184 C 232 124, 250 62, 324 44 C 354 36, 386 38, 418 42"
            stroke="url(#ribbonFront)"
            strokeWidth={56}
            strokeLinecap="round"
            fill="none"
          />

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

        {/* Runner Cutout + 3 Short Thick Lines Locked Directly Above Head (Topmost Layer) */}
        <View
          style={[
            styles.runnerLayer,
            {
              width: runnerWidth,
              height: runnerHeight,
              left: Math.max((width - safeWidth) / 2 - width * 0.01, -6),
              bottom: Math.round(stageHeight * 0.04),
            },
          ]}
          pointerEvents="none"
        >
          {/* 3 Vertically Short & Slightly Thick Volt-Lime Lines Above Head */}
          <Svg
            width={44}
            height={20}
            viewBox="0 0 44 20"
            style={[
              styles.headSparks,
              {
                left: Math.round(runnerWidth * 0.56),
                top: -Math.round(14 * scale),
              },
            ]}
          >
            <Path
              d="M 8 17 L 5 6"
              stroke="#D4F74E"
              strokeWidth={4.4}
              strokeLinecap="round"
            />
            <Path
              d="M 21 15 L 21 3"
              stroke="#D4F74E"
              strokeWidth={4.4}
              strokeLinecap="round"
            />
            <Path
              d="M 34 17 L 38 7"
              stroke="#D4F74E"
              strokeWidth={4.4}
              strokeLinecap="round"
            />
          </Svg>

          <Image
            source={RUNNER_IMAGE}
            style={{ width: runnerWidth, height: runnerHeight }}
            resizeMode="contain"
            accessibilityLabel="Athletic runner in motion"
          />
        </View>

        {/* Bottom-Right Handwritten Callout */}
        <View
          style={[
            styles.rightCallout,
            {
              right: Math.round(20 * hScale),
              bottom: Math.round(stageHeight * 0.05),
            },
          ]}
        >
          <Text style={[styles.rightCalloutText, { fontSize: Math.round(13.5 * scale) }]}>More</Text>
          <Text style={[styles.rightCalloutText, { fontSize: Math.round(13.5 * scale) }]}>Energy</Text>
          <Text style={[styles.rightCalloutText, { fontSize: Math.round(13.5 * scale) }]}>Happier</Text>
          <Text style={[styles.rightCalloutText, { fontSize: Math.round(13.5 * scale) }]}>You</Text>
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
      <View style={[styles.bottomSection, { paddingHorizontal: Math.round(22 * hScale) }]}>
        <Text
          style={[
            styles.headline,
            {
              fontSize: Math.round(39 * scale),
              lineHeight: Math.round(43 * scale),
            },
          ]}
        >
          Track{'\n'}Your <Text style={styles.headlineAccent}>Progress</Text>
        </Text>

        <Text
          style={[
            styles.subtitle,
            {
              fontSize: Math.round(15 * scale),
              lineHeight: Math.round(21 * scale),
              marginTop: Math.round(8 * scale),
              marginBottom: Math.round(18 * scale),
            },
          ]}
        >
          Build better habits, one activity at a time.
        </Text>

        <TouchableOpacity
          style={[styles.ctaButton, { height: Math.round(54 * scale) }]}
          onPress={() => router.replace('/(auth)/login')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Get started"
        >
          <Text style={[styles.ctaText, { fontSize: Math.round(16.5 * scale) }]}>Get started</Text>
          <ArrowRight size={20} color="#111318" strokeWidth={2.2} style={{ marginLeft: 10 }} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121315',
    justifyContent: 'space-between',
  },
  bgEquipmentLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
  },
  topBrand: {
    zIndex: 10,
    alignSelf: 'flex-start',
  },
  brandTitle: {
    fontFamily: 'Ethnocentric-Regular',
    color: '#FFFFFF',
  },
  brandTitleAccent: {
    color: '#D4F74E',
  },
  brandSlogan: {
    color: '#A1A1AA',
    fontWeight: '600',
    marginTop: 4,
  },
  heroStage: {
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'visible',
  },
  runnerLayer: {
    position: 'absolute',
    zIndex: 20,
    elevation: 20,
    overflow: 'visible',
  },
  headSparks: {
    position: 'absolute',
    zIndex: 21,
  },
  rightCallout: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 5,
    transform: [{ rotate: '-4deg' }],
  },
  rightCalloutText: {
    color: '#E4E4E7',
    fontWeight: '500',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  bottomSection: {
    zIndex: 10,
  },
  headline: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  headlineAccent: {
    color: '#D4F74E',
  },
  subtitle: {
    color: '#A1A1AA',
    maxWidth: 300,
  },
  ctaButton: {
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
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
