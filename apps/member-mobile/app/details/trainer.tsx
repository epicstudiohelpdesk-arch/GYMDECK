/**
 * GymDeck Member Mobile — Assigned Trainer Profile Screen
 * Lavender Hero Coach Card + Warm Bone Credentials Box + Volt-Lime PT CTA
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Award, CheckCircle2, Sparkles, ChevronRight } from 'lucide-react-native';
import { useTrainer } from '../../src/hooks';
import { GradientPanel, MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

export default function TrainerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data: trainer, isLoading } = useTrainer();

  if (isLoading && !trainer) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
      </View>
    );
  }

  const name = trainer?.name || 'GymDeck Coach';
  const specialization = trainer?.specialization || 'Strength & Conditioning';
  const experienceYears = trainer?.experienceYears ?? 0;
  const bio = trainer?.bio;
  const certifications = Array.isArray(trainer?.certifications) ? trainer.certifications : [];

  const initials =
    name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'GC';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="COACH"
        title="Assigned Trainer"
        topInset={insets.top}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 34) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <GradientPanel
          colors={[M_COLORS.lavender, M_COLORS.lavenderEnd]}
          borderRadius={M_RADII.xl}
          style={styles.heroCard}
        >
          <View style={styles.avatarRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>

            <View style={styles.trainerDetails}>
              <Text style={styles.trainerName}>{name}</Text>
              <Text style={styles.specializationText}>{specialization}</Text>
              <View style={styles.expBadge}>
                <Award size={13} color={M_COLORS.darkInk} />
                <Text style={styles.expText}>
                  {experienceYears} Years Coaching Experience
                </Text>
              </View>
            </View>
          </View>

          {bio ? (
            <View style={styles.bioBox}>
              <Text style={styles.bioText}>{bio}</Text>
            </View>
          ) : null}
        </GradientPanel>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Sparkles size={16} color={M_COLORS.coral} />
            <Text style={styles.sectionTitle}>Accreditations & Credentials</Text>
          </View>

          <View style={styles.boneCertCard}>
            {certifications.length > 0 ? (
              certifications.map((cert, idx) => (
                <View key={idx} style={styles.certItem}>
                  <CheckCircle2 size={16} color={M_COLORS.mintDeep} style={{ marginTop: 2 }} />
                  <Text style={styles.certText}>{cert}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.certText}>
                No trainer assigned yet. Ask your gym front desk to link a coach.
              </Text>
            )}
          </View>
        </View>

        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={() => router.push('/details/pt-packages' as any)}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>View 1-on-1 PT Packages</Text>
          <ChevronRight size={17} color={M_COLORS.darkInk} strokeWidth={2.4} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: M_COLORS.bg,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  heroCard: {
    padding: 20,
    marginBottom: 22,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: M_COLORS.darkInk,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: M_COLORS.lime,
    fontSize: 22,
    fontWeight: '900',
  },
  trainerDetails: {
    flex: 1,
    gap: 3,
  },
  trainerName: {
    fontSize: 20,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  specializationText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: 'rgba(18, 19, 21, 0.78)',
  },
  expBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.52)',
    borderRadius: M_RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
  },
  expText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: M_COLORS.darkInk,
  },
  bioBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(18, 19, 21, 0.14)',
  },
  bioText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '500',
    color: 'rgba(18, 19, 21, 0.85)',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  boneCertCard: {
    backgroundColor: M_COLORS.bone,
    borderColor: M_COLORS.boneBorder,
    borderWidth: 1,
    borderRadius: M_RADII.lg,
    padding: 16,
    gap: 10,
  },
  certItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  certText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: M_COLORS.boneInk,
    lineHeight: 19,
  },
  ctaBtn: {
    backgroundColor: M_COLORS.lime,
    borderRadius: M_RADII.pill,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
});
