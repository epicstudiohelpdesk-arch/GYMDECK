import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import {
  Scale,
  Ruler,
  Camera,
  ChevronRight,
  Lock,
} from 'lucide-react-native';
import type { BodyMeasurement, WeightLog } from '../../types';
import type { TransformationMediaRecord } from '../../services/media/TransformationMediaService';
import { M_COLORS, M_FONT, M_RADII } from '../../theme/memberTheme';

interface BodyProgressSectionProps {
  latestWeight: WeightLog | null;
  heightCm: number | null;
  latestMeasurement: BodyMeasurement | null;
  transformationPhotos: TransformationMediaRecord[];
  onOpenBodyAnalytics: () => void;
  onOpenTransformation: () => void;
}

export const BodyProgressSection = React.memo(function BodyProgressSection({
  latestWeight,
  heightCm,
  latestMeasurement,
  transformationPhotos,
  onOpenBodyAnalytics,
  onOpenTransformation,
}: BodyProgressSectionProps) {
  const weightKg = latestWeight?.weightKg ?? null;
  const computedBmi =
    latestWeight?.bmi ??
    (weightKg && heightCm && heightCm > 0
      ? Math.round((weightKg / Math.pow(heightCm / 100, 2)) * 10) / 10
      : null);

  const hasAnalytics =
    weightKg !== null ||
    heightCm !== null ||
    latestMeasurement !== null;

  const validPhotos = transformationPhotos.filter((p) => !p.isMissing);
  const latestPhoto = validPhotos[0] || null;
  const previousPhoto = validPhotos[1] || null;

  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>BODY METRICS & TRANSFORMATION</Text>
      <Text style={styles.heading}>Your Progress</Text>

      {/* A. Body Analytics (Image 2 Warm Bone Tactile Card) */}
      <View style={styles.boneCard}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Scale size={16} color={M_COLORS.coral} strokeWidth={2.2} />
            <Text style={styles.boneCardTitle}>Body Analytics</Text>
          </View>
          <TouchableOpacity
            style={styles.linkRow}
            onPress={onOpenBodyAnalytics}
            activeOpacity={0.78}
          >
            <Text style={styles.linkText}>View History</Text>
            <ChevronRight size={14} color={M_COLORS.coral} strokeWidth={2.3} />
          </TouchableOpacity>
        </View>

        {hasAnalytics ? (
          <>
            <View style={styles.primaryMetricsRow}>
              <View style={styles.boneStatBox}>
                <Text style={styles.boneStatLabel}>Weight</Text>
                <Text style={[styles.boneStatValue, M_FONT.tabular]}>
                  {weightKg !== null ? `${weightKg} kg` : '—'}
                </Text>
              </View>
              <View style={styles.boneStatBox}>
                <Text style={styles.boneStatLabel}>Height</Text>
                <Text style={[styles.boneStatValue, M_FONT.tabular]}>
                  {heightCm !== null ? `${heightCm} cm` : '—'}
                </Text>
              </View>
              <View style={styles.boneStatBox}>
                <Text style={styles.boneStatLabel}>BMI</Text>
                <Text style={[styles.boneStatValue, M_FONT.tabular]}>
                  {computedBmi !== null ? `${computedBmi}` : '—'}
                </Text>
              </View>
            </View>

            {latestMeasurement && (
              <View style={styles.measureRow}>
                {latestMeasurement.chestCm !== undefined && (
                  <View style={styles.measurePill}>
                    <Ruler size={11} color={M_COLORS.coral} />
                    <Text style={styles.measureText}>
                      Chest {latestMeasurement.chestCm} cm
                    </Text>
                  </View>
                )}
                {latestMeasurement.waistCm !== undefined && (
                  <View style={styles.measurePill}>
                    <Ruler size={11} color={M_COLORS.coral} />
                    <Text style={styles.measureText}>
                      Waist {latestMeasurement.waistCm} cm
                    </Text>
                  </View>
                )}
                {latestMeasurement.armsCm !== undefined && (
                  <View style={styles.measurePill}>
                    <Ruler size={11} color={M_COLORS.coral} />
                    <Text style={styles.measureText}>
                      Arms {latestMeasurement.armsCm} cm
                    </Text>
                  </View>
                )}
                {latestMeasurement.thighsCm !== undefined && (
                  <View style={styles.measurePill}>
                    <Ruler size={11} color={M_COLORS.coral} />
                    <Text style={styles.measureText}>
                      Thighs {latestMeasurement.thighsCm} cm
                    </Text>
                  </View>
                )}
              </View>
            )}
          </>
        ) : (
          <View style={styles.boneEmptyBlock}>
            <Text style={styles.boneEmptyTitle}>Start recording your body measurements.</Text>
            <Text style={styles.boneEmptySub}>
              Log your weight and tape measurements to track real changes over time.
            </Text>
            <TouchableOpacity
              style={styles.boneEmptyBtn}
              onPress={onOpenBodyAnalytics}
              activeOpacity={0.82}
            >
              <Text style={styles.boneEmptyBtnText}>Record Measurements</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* B. Body Transformation (Private Local Photos on Dark Charcoal Card) */}
      <View style={[styles.darkCard, { marginTop: 12 }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Camera size={16} color={M_COLORS.lavenderInk} strokeWidth={2} />
            <Text style={styles.darkCardTitle}>Body Transformation</Text>
          </View>
          <View style={styles.privatePill}>
            <Lock size={10} color={M_COLORS.lavenderInk} />
            <Text style={styles.privateText}>Private</Text>
          </View>
        </View>

        {latestPhoto ? (
          <View style={styles.photoCompareWrap}>
            <View style={styles.photoGrid}>
              {previousPhoto && (
                <View style={styles.photoSlot}>
                  <Image
                    source={{ uri: previousPhoto.uri }}
                    style={styles.photoImg}
                    resizeMode="cover"
                  />
                  <Text style={styles.photoCaption}>
                    {previousPhoto.milestone || 'Previous'}
                  </Text>
                </View>
              )}
              <View style={styles.photoSlot}>
                <Image
                  source={{ uri: latestPhoto.uri }}
                  style={styles.photoImg}
                  resizeMode="cover"
                />
                <Text style={styles.photoCaption}>
                  {latestPhoto.milestone || 'Latest'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.compareBtn}
              onPress={onOpenTransformation}
              activeOpacity={0.82}
            >
              <Text style={styles.compareBtnText}>
                {previousPhoto ? 'Compare Timeline' : 'Open Transformation Timeline'}
              </Text>
              <ChevronRight size={14} color={M_COLORS.darkInk} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.darkEmptyBlock}>
            <Text style={styles.darkEmptyTitle}>Keep a private visual log.</Text>
            <Text style={styles.darkEmptySub}>
              Transformation photos stay stored privately on your device for side-by-side comparison.
            </Text>
            <TouchableOpacity
              style={styles.darkEmptyBtn}
              onPress={onOpenTransformation}
              activeOpacity={0.82}
            >
              <Text style={styles.darkEmptyBtnText}>Add Progress Photo</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
    paddingHorizontal: 18,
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
    marginBottom: 12,
  },
  boneCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  boneCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.coral,
  },
  primaryMetricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  boneStatBox: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  boneStatLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: M_COLORS.boneMuted,
  },
  boneStatValue: {
    fontSize: 16,
    fontWeight: '900',
    color: M_COLORS.boneInk,
    marginTop: 3,
  },
  measureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  measurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.78)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
  },
  measureText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.boneInk,
  },
  boneEmptyBlock: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  boneEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.boneInk,
  },
  boneEmptySub: {
    fontSize: 12.5,
    color: M_COLORS.boneMuted,
    marginTop: 3,
    lineHeight: 18,
  },
  boneEmptyBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: M_COLORS.boneInk,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  boneEmptyBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.boneSoft,
  },
  darkCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  darkCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: M_COLORS.lavenderMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  privateText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: M_COLORS.lavenderInk,
  },
  photoCompareWrap: {
    gap: 10,
  },
  photoGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  photoSlot: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  photoImg: {
    width: '100%',
    height: 132,
  },
  photoCaption: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.text,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: M_COLORS.surfaceElevated,
  },
  compareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: M_RADII.pill,
    backgroundColor: M_COLORS.lavender,
  },
  compareBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
  darkEmptyBlock: {
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 16,
    padding: 14,
  },
  darkEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  darkEmptySub: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  darkEmptyBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: M_COLORS.lavender,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: M_RADII.pill,
  },
  darkEmptyBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: M_COLORS.darkInk,
  },
});
