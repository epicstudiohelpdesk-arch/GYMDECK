/**
 * GymDeck Member Mobile - Exact Body Tracker & Focused Muscle Hero
 * Matches the two-state anatomical Body Tracker design:
 *  - Overview Mode ("Body Tracker"): warm porcelain canvas, Settings button,
 *    "Best" coral wave curve, full 3D striated ecorche anatomy with target dots,
 *    and staggered green + frosted glass muscle recovery cards.
 *  - Focus Mode (e.g. "Chest"): stone monochrome anatomy with highlighted orange
 *    muscle fibers, angled black leader line to target dot, remaining % goal,
 *    and "All Results ->" link.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Polyline,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  Settings,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronUp,
  Shirt,
  Footprints,
  Shield,
  Activity,
  Dumbbell,
} from 'lucide-react-native';
import { Anatomy3DViewer } from './Anatomy3DViewer';
import type { AnatomyMeshInfo } from '../assets/anatomyMeshMap';

export type TrackerMuscleId = 'Torso' | 'Legs' | 'Back' | 'Chest' | 'Scapula';

export interface MuscleRecoveryItem {
  id: TrackerMuscleId;
  label: string;
  hoursLabel: string;
  percent: number;
  remainingPercent: number;
  trend: 'up' | 'down';
  dotX: number; // % in anatomy box
  dotY: number; // % in anatomy box
}

export const MUSCLE_RECOVERY_ITEMS: MuscleRecoveryItem[] = [
  {
    id: 'Torso',
    label: 'Torso',
    hoursLabel: '48 Hour',
    percent: 22,
    remainingPercent: 38,
    trend: 'up',
    dotX: 59,
    dotY: 57,
  },
  {
    id: 'Legs',
    label: 'Legs',
    hoursLabel: '48 Hour',
    percent: 14,
    remainingPercent: 64,
    trend: 'down',
    dotX: 70,
    dotY: 75,
  },
  {
    id: 'Back',
    label: 'Back',
    hoursLabel: '48 Hour',
    percent: 18,
    remainingPercent: 45,
    trend: 'up',
    dotX: 38,
    dotY: 42,
  },
  {
    id: 'Chest',
    label: 'Chest',
    hoursLabel: '48 Hour',
    percent: 34,
    remainingPercent: 52,
    trend: 'up',
    dotX: 67,
    dotY: 36,
  },
  {
    id: 'Scapula',
    label: 'Scapula',
    hoursLabel: '48 Hour',
    percent: 26,
    remainingPercent: 41,
    trend: 'up',
    dotX: 39,
    dotY: 34,
  },
];

const BODY_TRACKER_IMAGE = require('../../assets/images/body-tracker-anatomy.png');
const CHEST_FOCUS_IMAGE = require('../../assets/images/chest-focus-anatomy.png');
const STONE_ANATOMY_IMAGE = require('../../assets/images/stone-anatomy.png');

function MuscleCardIcon({ id, active }: { id: TrackerMuscleId; active: boolean }) {
  const color = active ? '#FFFFFF' : '#1E1E1D';
  switch (id) {
    case 'Torso':
      return <Shirt size={18} color={color} strokeWidth={1.8} />;
    case 'Legs':
      return <Footprints size={18} color={color} strokeWidth={1.8} />;
    case 'Back':
      return <Shield size={18} color={color} strokeWidth={1.8} />;
    case 'Chest':
      return <Dumbbell size={18} color={color} strokeWidth={1.8} />;
    case 'Scapula':
      return <Activity size={18} color={color} strokeWidth={1.8} />;
  }
}

interface BodyTrackerHeroProps {
  mode: 'tracker' | 'focus';
  selectedMuscle: TrackerMuscleId;
  bestDateLabel: string;
  onSelectMuscle: (id: TrackerMuscleId) => void;
  onToggleMode: (next: 'tracker' | 'focus') => void;
  onOpenSettings: () => void;
  onOpenAllResults: (muscle: TrackerMuscleId) => void;
  onInteractionChange?: (active: boolean) => void;
  topPadding: number;
  width: number;
}

export const BodyTrackerHero = React.memo(function BodyTrackerHero({
  mode,
  selectedMuscle,
  bestDateLabel,
  onSelectMuscle,
  onToggleMode,
  onOpenSettings,
  onOpenAllResults,
  onInteractionChange,
  topPadding,
  width,
}: BodyTrackerHeroProps) {
  const cardWidth = Math.min(width, 460);
  const [tappedDetail, setTappedDetail] = useState<AnatomyMeshInfo | null>(null);

  useEffect(() => {
    if (mode === 'tracker') {
      setTappedDetail(null);
    }
  }, [mode]);
  const activeItem =
    MUSCLE_RECOVERY_ITEMS.find((m) => m.id === selectedMuscle) ||
    MUSCLE_RECOVERY_ITEMS[3]; // Chest

  if (mode === 'focus') {
    const heroHeight = 365;
    const leaderTargetX = Math.round(cardWidth * 0.69);
    const leaderTargetY = 176;

    return (
      <View style={[styles.focusContainer, { paddingTop: topPadding }]}>
        {/* Soft Warm Pearl Background Gradient */}
        <Svg
          width={cardWidth}
          height={heroHeight + topPadding}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <SvgLinearGradient id="focusBg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#ECE7E4" />
              <Stop offset="65%" stopColor="#E5DFDC" />
              <Stop offset="100%" stopColor="#DFD9D6" />
            </SvgLinearGradient>
          </Defs>
          <Rect
            x="0"
            y="0"
            width={cardWidth}
            height={heroHeight + topPadding}
            fill="url(#focusBg)"
          />
        </Svg>

        {/* Top-Left 3-Dot Triangle Button (returns to Body Tracker Overview) */}
        <View style={styles.focusHeaderRow}>
          <TouchableOpacity
            style={styles.softSquareBtn}
            onPress={() => {
              setTappedDetail(null);
              onToggleMode('tracker');
            }}
            activeOpacity={0.8}
            accessibilityLabel="Switch to Body Tracker overview"
          >
            <Svg width={18} height={18} viewBox="0 0 18 18">
              <Circle cx="9" cy="4.5" r="1.7" fill="#1A1918" />
              <Circle cx="5" cy="12" r="1.7" fill="#1A1918" />
              <Circle cx="13" cy="12" r="1.7" fill="#1A1918" />
            </Svg>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.softSquareBtn}
            onPress={onOpenSettings}
            activeOpacity={0.8}
            accessibilityLabel="Settings"
          >
            <Settings size={18} color="#1A1918" strokeWidth={1.9} />
          </TouchableOpacity>
        </View>

        {/* 3D Stone Monochrome + Highlighted Muscle Anatomy on Right */}
        <View style={styles.focusBodyStage}>
          <View style={styles.focusAnatomyImg}>
            <Anatomy3DViewer
              mode="focus"
              selectedMuscle={selectedMuscle}
              selectedGroup={tappedDetail?.group ?? null}
              selectedBaseLabel={tappedDetail?.baseLabel ?? tappedDetail?.label ?? null}
              width={Math.round(cardWidth * 0.82)}
              height={390}
              fallbackImage={
                selectedMuscle === 'Chest'
                  ? CHEST_FOCUS_IMAGE
                  : STONE_ANATOMY_IMAGE
              }
              onSelectMuscle={(muscle, detail) => {
                setTappedDetail(detail ?? null);
                onSelectMuscle(muscle);
              }}
              onInteractionChange={onInteractionChange}
            />
          </View>

          {/* Dynamic Coral Radial Glow for non-Chest muscles */}
          {selectedMuscle !== 'Chest' && (
            <View
              pointerEvents="none"
              style={[
                styles.nonChestGlow,
                {
                  left: `${activeItem.dotX - 6}%`,
                  top: `${activeItem.dotY - 10}%`,
                },
              ]}
            />
          )}

          {/* Crisp Angled Leader Line + Target Dot (default Chest card view) */}
          {!tappedDetail && selectedMuscle === 'Chest' && (
            <Svg
              width={cardWidth}
              height={300}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Polyline
                points={`${Math.round(cardWidth * 0.36)},94 ${Math.round(
                  cardWidth * 0.56,
                )},94 ${leaderTargetX},${leaderTargetY}`}
                fill="none"
                stroke="#2C2A29"
                strokeWidth={1.3}
              />
              <Circle
                cx={leaderTargetX}
                cy={leaderTargetY}
                r={10}
                fill="rgba(255,255,255,0.65)"
              />
              <Circle
                cx={leaderTargetX}
                cy={leaderTargetY}
                r={4.5}
                fill="#1E2022"
              />
            </Svg>
          )}

          {/* Left Typography Overlay: Muscle Title, Goal %, All Results */}
          <View style={styles.focusTextCol} pointerEvents="box-none">
            <Text style={styles.focusMuscleTitle}>
              {tappedDetail ? tappedDetail.group : activeItem.label}
            </Text>
            <Text style={styles.focusGoalSub}>
              {tappedDetail ? `${tappedDetail.label}\n` : ''}
              {activeItem.remainingPercent}% Remaining To Reach{'\n'}The Goal !
            </Text>
            {activeItem.id === 'Torso' && (
              <View style={styles.subGroupRow}>
                <TouchableOpacity
                  style={[
                    styles.subGroupPill,
                    (tappedDetail?.group ?? 'Abdominals') === 'Abdominals' &&
                      styles.subGroupPillActive,
                  ]}
                  onPress={() =>
                    setTappedDetail({
                      group: 'Abdominals',
                      label: 'Rectus abdominis muscle',
                      baseLabel: 'Rectus abdominis muscle',
                      trackerId: 'Torso',
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.subGroupPillText,
                      (tappedDetail?.group ?? 'Abdominals') === 'Abdominals' &&
                        styles.subGroupPillTextActive,
                    ]}
                  >
                    Abs
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.subGroupPill,
                    tappedDetail?.group === 'Obliques' &&
                      styles.subGroupPillActive,
                  ]}
                  onPress={() =>
                    setTappedDetail({
                      group: 'Obliques',
                      label: 'External abdominal oblique muscle',
                      baseLabel: 'External abdominal oblique muscle',
                      trackerId: 'Torso',
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.subGroupPillText,
                      tappedDetail?.group === 'Obliques' &&
                        styles.subGroupPillTextActive,
                    ]}
                  >
                    Obliques
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            <TouchableOpacity
              style={styles.allResultsBtn}
              onPress={() => onOpenAllResults(activeItem.id)}
              activeOpacity={0.75}
            >
              <Text style={styles.allResultsText}>All Results</Text>
              <ArrowRight size={13} color="#E06443" strokeWidth={2.2} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Bottom Center Notch Chevron to Toggle Back to Body Tracker */}
        <TouchableOpacity
          style={styles.notchToggleBtn}
          onPress={() => {
            setTappedDetail(null);
            onToggleMode('tracker');
          }}
          activeOpacity={0.8}
          accessibilityLabel="Expand Body Tracker view"
        >
          <ChevronUp size={14} color="#3B3937" strokeWidth={2.2} />
          <ChevronUp
            size={14}
            color="#3B3937"
            strokeWidth={2.2}
            style={{ marginTop: -8 }}
          />
        </TouchableOpacity>
      </View>
    );
  }

  // OVERVIEW MODE ("Body Tracker")
  const overviewHeight = 520;
  const torsoItem = MUSCLE_RECOVERY_ITEMS[0];
  const legsItem = MUSCLE_RECOVERY_ITEMS[1];
  const backItem = MUSCLE_RECOVERY_ITEMS[2];
  const chestItem = MUSCLE_RECOVERY_ITEMS[3];
  const scapulaItem = MUSCLE_RECOVERY_ITEMS[4];

  const renderFloatingCard = (item: MuscleRecoveryItem, isGreen: boolean) => {
    const isUp = item.trend === 'up';
    return (
      <TouchableOpacity
        key={item.id}
        activeOpacity={0.88}
        onPress={() => {
          setTappedDetail(
            item.id === 'Torso'
              ? {
                  group: 'Abdominals',
                  label: 'Rectus abdominis muscle',
                  baseLabel: 'Rectus abdominis muscle',
                  trackerId: 'Torso',
                }
              : null,
          );
          onSelectMuscle(item.id);
          onToggleMode('focus');
        }}
        style={[
          styles.floatCard,
          isGreen ? styles.floatCardGreen : styles.floatCardGlass,
        ]}
      >
        {isGreen && (
          <Svg
            width="100%"
            height="100%"
            style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
          >
            <Defs>
              <SvgLinearGradient id="greenCardGrad" x1="0" y1="0" x2="0.2" y2="1">
                <Stop offset="0%" stopColor="#83EA85" />
                <Stop offset="100%" stopColor="#46C152" />
              </SvgLinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              rx={20}
              fill="url(#greenCardGrad)"
            />
          </Svg>
        )}

        <View style={styles.floatCardTop}>
          <MuscleCardIcon id={item.id} active={isGreen} />
          <Text
            style={[
              styles.floatCardTitle,
              isGreen && { color: '#FFFFFF' },
            ]}
          >
            {item.label}
          </Text>
        </View>

        <View style={styles.floatCardBottom}>
          <View style={styles.hourRow}>
            <Text
              style={[
                styles.hourText,
                isGreen && { color: 'rgba(255,255,255,0.95)' },
              ]}
            >
              {item.hoursLabel}
            </Text>
            {isUp ? (
              <ArrowUp
                size={13}
                color={isGreen ? '#FFFFFF' : '#46C152'}
                strokeWidth={2.5}
              />
            ) : (
              <ArrowDown size={13} color="#E2873A" strokeWidth={2.5} />
            )}
          </View>
          <Text
            style={[
              styles.pctText,
              isGreen
                ? { color: 'rgba(255,255,255,0.92)' }
                : { color: isUp ? '#46C152' : '#E2873A' },
            ]}
          >
            {item.percent}%
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.trackerContainer, { paddingTop: topPadding }]}>
      {/* Warm Alabaster-Porcelain Studio Gradient */}
      <Svg
        width={cardWidth}
        height={overviewHeight + topPadding}
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <SvgLinearGradient id="trackerBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#EFE9E6" />
            <Stop offset="50%" stopColor="#F5F1EE" />
            <Stop offset="100%" stopColor="#EAE4E1" />
          </SvgLinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width={cardWidth}
          height={overviewHeight + topPadding}
          fill="url(#trackerBg)"
        />
      </Svg>

      {/* Top Header: "Body Tracker" + Settings Button */}
      <View style={styles.trackerHeader}>
        <Text style={styles.trackerTitle}>Body Tracker</Text>
        <TouchableOpacity
          style={styles.softSquareBtn}
          onPress={onOpenSettings}
          activeOpacity={0.8}
          accessibilityLabel="Open settings"
        >
          <Settings size={18} color="#1A1918" strokeWidth={1.9} />
        </TouchableOpacity>
      </View>

      {/* Progress Trend Curve + "Best" Floating Pill */}
      <View style={styles.curveArea}>
        <Svg width={cardWidth} height={110} style={StyleSheet.absoluteFill}>
          <Defs>
            <SvgLinearGradient id="curveGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#E06443" stopOpacity="0" />
              <Stop offset="30%" stopColor="#E06443" stopOpacity="0.85" />
              <Stop offset="65%" stopColor="#E06443" stopOpacity="1" />
              <Stop offset="100%" stopColor="#E06443" stopOpacity="0" />
            </SvgLinearGradient>
          </Defs>
          <Path
            d={`M 0 92 C ${Math.round(cardWidth * 0.24)} 96, ${Math.round(
              cardWidth * 0.28,
            )} 26, ${Math.round(cardWidth * 0.44)} 26 C ${Math.round(
              cardWidth * 0.62,
            )} 26, ${Math.round(cardWidth * 0.72)} 64, ${cardWidth} 52`}
            fill="none"
            stroke="url(#curveGrad)"
            strokeWidth={2.5}
          />
          {/* Target Ring on Curve Peak */}
          <Circle
            cx={Math.round(cardWidth * 0.44)}
            cy={26}
            r={9}
            fill="rgba(255,255,255,0.85)"
          />
          <Circle
            cx={Math.round(cardWidth * 0.44)}
            cy={26}
            r={5.5}
            fill="#FFFFFF"
            stroke="#E06443"
            strokeWidth={3}
          />
        </Svg>

        {/* "Best" Floating Pill */}
        <TouchableOpacity
          style={[styles.bestBadge, { left: Math.round(cardWidth * 0.14) }]}
          activeOpacity={0.85}
          onPress={() => onOpenAllResults(selectedMuscle)}
        >
          <View style={styles.bestTopRow}>
            <TrendingUp size={13} color="#46C152" strokeWidth={2.5} />
            <Text style={styles.bestTitle}>Best</Text>
          </View>
          <Text style={styles.bestDate}>{bestDateLabel}</Text>
        </TouchableOpacity>
      </View>

      {/* Main Muscle Anatomy Figure + Hotspot Dots + Staggered Floating Cards */}
      <View style={[styles.anatomyStage, { height: 430 }]}>
        {/* Centered-Right Interactive 3D Biological Ecorche Anatomy */}
        <View style={styles.anatomyImageWrap}>
          <Anatomy3DViewer
            mode="tracker"
            selectedMuscle={selectedMuscle}
            selectedGroup={tappedDetail?.group ?? null}
            selectedBaseLabel={tappedDetail?.baseLabel ?? tappedDetail?.label ?? null}
            width={Math.round(cardWidth * 0.92)}
            height={465}
            fallbackImage={BODY_TRACKER_IMAGE}
            onSelectMuscle={(muscle, detail) => {
              setTappedDetail(detail ?? null);
              onSelectMuscle(muscle);
              onToggleMode('focus');
            }}
            onInteractionChange={onInteractionChange}
          />

          {/* Target Hotspot Dots */}
          {MUSCLE_RECOVERY_ITEMS.slice(0, 4).map((spot) => (
            <TouchableOpacity
              key={`dot_${spot.id}`}
              activeOpacity={0.85}
              onPress={() => {
                setTappedDetail(
                  spot.id === 'Torso'
                    ? {
                        group: 'Abdominals',
                        label: 'Rectus abdominis muscle',
                        baseLabel: 'Rectus abdominis muscle',
                        trackerId: 'Torso',
                      }
                    : null,
                );
                onSelectMuscle(spot.id);
                onToggleMode('focus');
              }}
              style={[
                styles.anatomyDotTouch,
                { left: `${spot.dotX}%`, top: `${spot.dotY}%` },
              ]}
            >
              <View style={styles.anatomyDotOuter}>
                <View style={styles.anatomyDotInner} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Staggered Floating Muscle Cards (Bottom Left & Right) */}
        <View style={styles.staggeredOverlay} pointerEvents="box-none">
          <View style={styles.colLeft}>
            {renderFloatingCard(torsoItem, selectedMuscle === 'Torso')}
            {renderFloatingCard(backItem, selectedMuscle === 'Back')}
          </View>

          <View style={styles.colMid}>
            {renderFloatingCard(legsItem, selectedMuscle === 'Legs')}
            {renderFloatingCard(scapulaItem, selectedMuscle === 'Scapula')}
          </View>

          <View style={styles.colRight}>
            {renderFloatingCard(chestItem, selectedMuscle === 'Chest')}
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  trackerContainer: {
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 16,
  },
  trackerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    marginBottom: 8,
  },
  trackerTitle: {
    color: '#1A1918',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  softSquareBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#8B7E77',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 10,
      },
      android: { elevation: 3 },
    }),
  },
  curveArea: {
    height: 82,
    position: 'relative',
    justifyContent: 'center',
  },
  bestBadge: {
    position: 'absolute',
    top: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#8B7E77',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.12,
        shadowRadius: 12,
      },
      android: { elevation: 3 },
    }),
  },
  bestTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bestTitle: {
    color: '#1A1918',
    fontSize: 13.5,
    fontWeight: '800',
  },
  bestDate: {
    color: '#8E8884',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  anatomyStage: {
    position: 'relative',
    width: '100%',
    marginTop: -24,
  },
  anatomyImageWrap: {
    position: 'absolute',
    right: -28,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anatomyDotTouch: {
    position: 'absolute',
    width: 30,
    height: 30,
    marginLeft: -15,
    marginTop: -15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anatomyDotOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.18,
        shadowRadius: 4,
      },
      android: { elevation: 3 },
    }),
  },
  anatomyDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E242B',
  },
  staggeredOverlay: {
    position: 'absolute',
    left: 16,
    right: 14,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  colLeft: {
    flex: 1,
    gap: 10,
  },
  colMid: {
    flex: 1,
    gap: 10,
    marginBottom: -8,
  },
  colRight: {
    flex: 0.92,
    marginBottom: 14,
  },
  floatCard: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#6C5E56',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.14,
        shadowRadius: 14,
      },
      android: { elevation: 5 },
    }),
  },
  floatCardGreen: {
    backgroundColor: '#54CE60',
  },
  floatCardGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  floatCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 12,
  },
  floatCardTitle: {
    color: '#1E1E1D',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  floatCardBottom: {
    gap: 2,
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hourText: {
    color: '#2B2A29',
    fontSize: 12,
    fontWeight: '700',
  },
  pctText: {
    fontSize: 11,
    fontWeight: '700',
  },
  // FOCUS VIEW STYLES
  focusContainer: {
    position: 'relative',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
    paddingBottom: 14,
  },
  focusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 4,
    zIndex: 10,
  },
  focusBodyStage: {
    height: 318,
    position: 'relative',
    justifyContent: 'center',
  },
  focusAnatomyImg: {
    position: 'absolute',
    right: -42,
    top: -22,
  },
  nonChestGlow: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(232, 106, 60, 0.42)',
  },
  focusTextCol: {
    paddingLeft: 22,
    maxWidth: '58%',
    zIndex: 5,
    marginTop: 12,
  },
  focusMuscleTitle: {
    color: '#1C1B1A',
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  focusGoalSub: {
    color: '#5C5855',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    marginTop: 6,
  },
  allResultsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  subGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  subGroupPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(30, 30, 29, 0.12)',
  },
  subGroupPillActive: {
    backgroundColor: '#E86538',
    borderColor: '#E86538',
  },
  subGroupPillText: {
    color: '#2B2A29',
    fontSize: 12,
    fontWeight: '700',
  },
  subGroupPillTextActive: {
    color: '#FFFFFF',
  },
  allResultsText: {
    color: '#5C5855',
    fontSize: 12.5,
    fontWeight: '600',
  },
  notchToggleBtn: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 20,
  },
});
