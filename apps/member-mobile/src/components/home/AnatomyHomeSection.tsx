import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  ArrowRight,
  Compass,
  Dumbbell,
  Play,
  PlusCircle,
  Rotate3d,
  TrendingUp,
} from 'lucide-react-native';
import type { ExerciseDbItem } from '../../services/ai/types';
import { Anatomy3DViewer } from '../Anatomy3DViewer';
import type { AnatomyMeshInfo } from '../../assets/anatomyMeshMap';
import type { TrackerMuscleId } from '../BodyTrackerHero';
import { M_COLORS, M_RADII } from '../../theme/memberTheme';
import {
  ANATOMY_FILTER_CHIPS,
  MUSCLE_ANATOMY_META,
  getExercisesForMuscleGroup,
  resolveMuscleMeta,
} from './anatomyHomeData';

const BODY_TRACKER_FALLBACK = require('../../../assets/images/body-tracker-anatomy.png');
const CHEST_FOCUS_FALLBACK = require('../../../assets/images/chest-focus-anatomy.png');
const STONE_ANATOMY_FALLBACK = require('../../../assets/images/stone-anatomy.png');

interface AnatomyHomeSectionProps {
  width: number;
  selectedMuscle: TrackerMuscleId;
  onSelectMuscleId: (id: TrackerMuscleId) => void;
  onInteractionChange: (active: boolean) => void;
  onOpenExerciseDetail: (ex: ExerciseDbItem) => void;
  onOpenExerciseLibrary: (bodyPart: ExerciseDbItem['bodyPart']) => void;
  onOpenAddToWorkout: (ex: ExerciseDbItem) => void;
  onOpenFullAtlas: () => void;
}

const TRACKER_PILLS: Array<{ label: string; chip: string; mintActive?: boolean }> = [
  { label: 'Torso', chip: 'Abdominals', mintActive: true },
  { label: 'Chest', chip: 'Chest' },
  { label: 'Back', chip: 'Back' },
  { label: 'Legs', chip: 'Quadriceps' },
];

export const AnatomyHomeSection = React.memo(function AnatomyHomeSection({
  width,
  selectedMuscle,
  onSelectMuscleId,
  onInteractionChange,
  onOpenExerciseDetail,
  onOpenExerciseLibrary,
  onOpenAddToWorkout,
  onOpenFullAtlas,
}: AnatomyHomeSectionProps) {
  const [viewerMode, setViewerMode] = useState<'tracker' | 'focus'>('tracker');
  const [selectedDetail, setSelectedDetail] = useState<AnatomyMeshInfo | null>(null);

  const stageWidth = Math.max(width - 36, 280);
  const activeMeta = useMemo(
    () => resolveMuscleMeta(selectedDetail?.group, selectedMuscle),
    [selectedDetail?.group, selectedMuscle],
  );

  const activeGroup = selectedDetail?.group ?? activeMeta.group;
  const relatedExercises = useMemo(
    () => getExercisesForMuscleGroup(activeGroup, 6),
    [activeGroup],
  );

  const handleSelectChip = (groupName: string) => {
    const meta = MUSCLE_ANATOMY_META[groupName];
    if (!meta) return;
    setSelectedDetail({
      group: meta.group,
      label: meta.subdivisions[0] || meta.group,
      baseLabel: meta.subdivisions[0] || meta.group,
      trackerId: meta.trackerId,
    });
    onSelectMuscleId(meta.trackerId);
    setViewerMode('focus');
  };

  const handleSelect3DMesh = (trackerId: TrackerMuscleId, detail?: AnatomyMeshInfo) => {
    setSelectedDetail(detail ?? null);
    onSelectMuscleId(trackerId);
    setViewerMode('focus');
  };

  const fallbackImage =
    viewerMode === 'tracker'
      ? BODY_TRACKER_FALLBACK
      : activeGroup === 'Chest'
        ? CHEST_FOCUS_FALLBACK
        : STONE_ANATOMY_FALLBACK;

  return (
    <View style={styles.section}>
      {/* Editorial Dark Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.eyebrow}>BODY TRACKER · 3D ANATOMY</Text>
          <Text style={styles.heading}>Understand your muscles.</Text>
          <Text style={styles.subheading}>
            Tap any anatomical group on the 3D body to inspect subdivisions & exercises.
          </Text>
        </View>
        <TouchableOpacity
          style={styles.atlasLinkBtn}
          onPress={onOpenFullAtlas}
          activeOpacity={0.78}
        >
          <Compass size={14} color={M_COLORS.darkInk} strokeWidth={2.2} />
          <Text style={styles.atlasLinkText}>Full Atlas</Text>
        </TouchableOpacity>
      </View>

      {/* Tactile Warm Bone Anatomical Stage (Image 2 Hero inside Dark Shell) */}
      <View style={styles.stageCard}>
        <View style={styles.stageTopControls}>
          <View style={styles.hintPill}>
            <Rotate3d size={13} color={M_COLORS.coral} strokeWidth={2.2} />
            <Text style={styles.hintText}>Tap muscle · Drag 360°</Text>
          </View>

          <View style={styles.modeSwitch}>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                viewerMode === 'tracker' && styles.modeBtnActive,
              ]}
              onPress={() => {
                setSelectedDetail(null);
                setViewerMode('tracker');
              }}
              activeOpacity={0.82}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  viewerMode === 'tracker' && styles.modeBtnTextActive,
                ]}
              >
                Body Tracker
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                viewerMode === 'focus' && styles.modeBtnActive,
              ]}
              onPress={() => setViewerMode('focus')}
              activeOpacity={0.82}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  viewerMode === 'focus' && styles.modeBtnTextActive,
                ]}
              >
                Focus
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Corner Focus Callout Strip (Non-overlapping with 3D model meshes) */}
        <View style={styles.boneCalloutBar}>
          <View style={styles.bestCalloutPill}>
            <TrendingUp size={13} color={M_COLORS.coral} strokeWidth={2.4} />
            <Text style={styles.bestCalloutText}>
              {viewerMode === 'focus' ? activeGroup : 'Full Muscular Map'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.allResultsLink}
            onPress={() => onOpenExerciseLibrary(activeMeta.exerciseBodyPart)}
            activeOpacity={0.78}
          >
            <Text style={styles.allResultsText}>All Results</Text>
            <ArrowRight size={13} color={M_COLORS.coral} strokeWidth={2.3} />
          </TouchableOpacity>
        </View>

        {/* UNCHANGED Interactive 3D Z-Anatomy Model Stage */}
        <View style={styles.viewerCenterWrap}>
          <Anatomy3DViewer
            mode={viewerMode}
            selectedMuscle={selectedMuscle}
            selectedGroup={selectedDetail?.group ?? null}
            selectedBaseLabel={
              selectedDetail?.baseLabel ?? selectedDetail?.label ?? null
            }
            width={stageWidth}
            height={410}
            fallbackImage={fallbackImage}
            onSelectMuscle={handleSelect3DMesh}
            onInteractionChange={onInteractionChange}
          />
        </View>

        {/* Image 2 Quick Tactile Recovery/Focus Strip (Mint + Frosted Glass Style) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.frostedDockScroll}
        >
          {TRACKER_PILLS.map((pill) => {
            const selected =
              viewerMode === 'focus' &&
              (activeGroup === pill.chip ||
                (pill.label === 'Torso' && activeGroup === 'Abdominals'));
            return (
              <TouchableOpacity
                key={pill.label}
                style={[
                  styles.frostedPill,
                  (selected || pill.mintActive) && styles.frostedPillMint,
                ]}
                onPress={() => handleSelectChip(pill.chip)}
                activeOpacity={0.82}
              >
                <Text
                  style={[
                    styles.frostedPillTitle,
                    (selected || pill.mintActive) && { color: M_COLORS.boneInk },
                  ]}
                >
                  {pill.label}
                </Text>
                <Text style={styles.frostedPillSub}>Tap to focus</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Full Muscle Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {ANATOMY_FILTER_CHIPS.map((chip) => {
            const isActive = viewerMode === 'focus' && activeGroup === chip;
            return (
              <TouchableOpacity
                key={chip}
                style={[styles.chip, isActive && styles.chipActive]}
                onPress={() => handleSelectChip(chip)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                  {chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Selected Muscle Breakdown & Play-Button Exercise Cards */}
      <View style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <View style={styles.infoTitleWrap}>
            <Text style={styles.selectedEyebrow}>SELECTED MUSCLE FOCUS</Text>
            <Text style={styles.selectedTitle}>{activeGroup}</Text>
            {selectedDetail?.label && selectedDetail.label !== activeGroup && (
              <Text style={styles.selectedSubPart}>{selectedDetail.label}</Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.exploreExercisesBtn}
            onPress={() => onOpenExerciseLibrary(activeMeta.exerciseBodyPart)}
            activeOpacity={0.8}
          >
            <Text style={styles.exploreExercisesText}>
              All {activeMeta.exerciseBodyPart}
            </Text>
            <ArrowRight size={13} color={M_COLORS.darkInk} strokeWidth={2.3} />
          </TouchableOpacity>
        </View>

        <Text style={styles.functionText}>{activeMeta.primaryFunction}</Text>

        <View style={styles.subdivisionsRow}>
          {activeMeta.subdivisions.slice(0, 4).map((sub) => (
            <View key={sub} style={styles.subdivisionTag}>
              <Text style={styles.subdivisionText}>{sub}</Text>
            </View>
          ))}
        </View>

        <View style={styles.relatedHeader}>
          <Text style={styles.relatedHeading}>Your Workouts</Text>
          <Text style={styles.relatedCount}>{relatedExercises.length} matched</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.exercisesScroll}
        >
          {relatedExercises.map((ex) => (
            <View key={ex.id} style={styles.exCard}>
              <TouchableOpacity
                style={styles.exMainTouch}
                onPress={() => onOpenExerciseDetail(ex)}
                activeOpacity={0.84}
              >
                <View style={styles.exBadgeRow}>
                  <View style={styles.exEquipBadge}>
                    <Dumbbell size={11} color={M_COLORS.coral} strokeWidth={2.2} />
                    <Text style={styles.exEquipText}>{ex.equipment}</Text>
                  </View>
                  <View style={styles.miniPlayCircle}>
                    <Play size={10} color={M_COLORS.darkInk} fill={M_COLORS.darkInk} />
                  </View>
                </View>

                <Text style={styles.exName} numberOfLines={2}>
                  {ex.name}
                </Text>
                <Text style={styles.exTarget} numberOfLines={1}>
                  {ex.targetMuscle}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addWorkoutBtn}
                onPress={() => onOpenAddToWorkout(ex)}
                activeOpacity={0.8}
              >
                <PlusCircle size={13} color={M_COLORS.lime} strokeWidth={2.1} />
                <Text style={styles.addWorkoutText}>Add to Workout</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  headerTextCol: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: M_COLORS.coral,
    marginBottom: 3,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.5,
  },
  subheading: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    lineHeight: 18,
    marginTop: 3,
  },
  atlasLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: M_COLORS.bone,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
    marginTop: 4,
  },
  atlasLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  stageCard: {
    backgroundColor: M_COLORS.bone,
    borderRadius: M_RADII.xl,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
    paddingTop: 12,
    paddingBottom: 14,
    overflow: 'hidden',
  },
  stageTopControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    gap: 8,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  hintText: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.boneInk,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: M_COLORS.boneDeep,
    borderRadius: M_RADII.pill,
    padding: 3,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
  },
  modeBtnActive: {
    backgroundColor: M_COLORS.white,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.boneMuted,
  },
  modeBtnTextActive: {
    color: M_COLORS.boneInk,
    fontWeight: '800',
  },
  boneCalloutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginTop: 8,
  },
  bestCalloutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.74)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  bestCalloutText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  allResultsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  allResultsText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.coral,
  },
  viewerCenterWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  frostedDockScroll: {
    paddingHorizontal: 14,
    paddingTop: 6,
    gap: 8,
  },
  frostedPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
    minWidth: 88,
  },
  frostedPillMint: {
    backgroundColor: '#7BE482',
    borderColor: '#5CD364',
  },
  frostedPillTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  frostedPillSub: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(26, 25, 24, 0.68)',
    marginTop: 1,
  },
  chipsScroll: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 7,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.white,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  chipActive: {
    backgroundColor: M_COLORS.coral,
    borderColor: M_COLORS.coral,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: M_COLORS.boneInk,
  },
  chipTextActive: {
    color: M_COLORS.white,
    fontWeight: '800',
  },
  infoCard: {
    marginTop: 12,
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  infoTitleWrap: {
    flex: 1,
  },
  selectedEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: M_COLORS.coral,
  },
  selectedTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: M_COLORS.text,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  selectedSubPart: {
    fontSize: 13,
    fontWeight: '700',
    color: M_COLORS.lavender,
    marginTop: 2,
  },
  exploreExercisesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.bone,
  },
  exploreExercisesText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  functionText: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    lineHeight: 18.5,
    marginTop: 8,
  },
  subdivisionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  subdivisionTag: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  subdivisionText: {
    fontSize: 11,
    fontWeight: '600',
    color: M_COLORS.offWhite,
  },
  relatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 10,
  },
  relatedHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  relatedCount: {
    fontSize: 12,
    fontWeight: '600',
    color: M_COLORS.textMuted,
  },
  exercisesScroll: {
    gap: 10,
  },
  exCard: {
    width: 196,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 12,
    justifyContent: 'space-between',
  },
  exMainTouch: {
    flex: 1,
  },
  exBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  exEquipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: M_RADII.pill,
  },
  exEquipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: M_COLORS.text,
  },
  miniPlayCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: M_COLORS.bone,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exName: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.text,
    lineHeight: 18,
  },
  exTarget: {
    fontSize: 11.5,
    fontWeight: '500',
    color: M_COLORS.textSecondary,
    marginTop: 4,
  },
  addWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: M_COLORS.bg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  addWorkoutText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.text,
  },
});
