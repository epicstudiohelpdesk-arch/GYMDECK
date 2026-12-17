/**
 * GymDeck Member Mobile — PT Packages & Sessions Screen
 * Volt-Lime Active Package Card + Lavender Session Cards on Obsidian Shell
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserCheck, Calendar, Clock } from 'lucide-react-native';
import { usePTPackage, usePTSessions } from '../../src/hooks';
import { GradientPanel, MemberSubHeader } from '../../src/components/common/MemberChrome';
import { M_COLORS, M_FONT, M_RADII } from '../../src/theme/memberTheme';

export default function PTPackagesScreen() {
  const insets = useSafeAreaInsets();
  const { data: ptPkg, isLoading: pkgLoading } = usePTPackage();
  const { data: sessions } = usePTSessions();

  if (pkgLoading && !ptPkg) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={M_COLORS.lavenderInk} />
      </View>
    );
  }

  const sessionList = sessions || [];
  const progressRatio = ptPkg && ptPkg.totalSessions > 0 ? ptPkg.usedSessions / ptPkg.totalSessions : 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <MemberSubHeader
        eyebrow="COACHING"
        title="Personal Training"
        topInset={insets.top}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 20, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {ptPkg && (
          <GradientPanel
            colors={[M_COLORS.lime, M_COLORS.limeEnd]}
            borderRadius={M_RADII.xl}
            style={styles.pkgCard}
          >
            <View style={styles.pkgTopRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.pkgLabel}>ACTIVE PACKAGE</Text>
                <Text style={styles.pkgName}>{ptPkg.packageName}</Text>
                <Text style={styles.trainerSub}>Coach: {ptPkg.trainerName}</Text>
              </View>

              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{ptPkg.status}</Text>
              </View>
            </View>

            <View style={styles.sessionsCountRow}>
              <View>
                <Text style={[styles.bigRemaining, M_FONT.tabular]}>
                  {ptPkg.remainingSessions}
                </Text>
                <Text style={styles.countLabel}>Remaining Sessions</Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.usedCount, M_FONT.tabular]}>
                  {ptPkg.usedSessions} / {ptPkg.totalSessions}
                </Text>
                <Text style={styles.countLabel}>Completed Sessions</Text>
              </View>
            </View>

            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.min(100, Math.round(progressRatio * 100))}%` },
                ]}
              />
            </View>
          </GradientPanel>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Training Session History</Text>

          {sessionList.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyCircle}>
                <UserCheck size={26} color={M_COLORS.darkInk} />
              </View>
              <Text style={styles.emptyTitle}>No PT Sessions</Text>
              <Text style={styles.emptyDesc}>
                No personal training session logs recorded yet.
              </Text>
            </View>
          ) : (
            <View style={styles.sessionsList}>
              {sessionList.map((sess) => {
                const isScheduled = sess.status === 'SCHEDULED';
                return (
                  <View
                    key={sess.id}
                    style={[
                      styles.sessionCard,
                      isScheduled && { borderColor: M_COLORS.lavender },
                    ]}
                  >
                    <View style={styles.sessionHeaderRow}>
                      <Text style={styles.focusTitle}>{sess.focusArea}</Text>
                      <View
                        style={[
                          styles.sessBadge,
                          isScheduled ? styles.sessBadgeScheduled : styles.sessBadgeDone,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sessBadgeText,
                            { color: isScheduled ? M_COLORS.darkInk : M_COLORS.limeInk },
                          ]}
                        >
                          {sess.status}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.sessionMeta}>
                      <View style={styles.metaItem}>
                        <Calendar size={13} color={M_COLORS.textSecondary} />
                        <Text style={styles.metaText}>{sess.date}</Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Clock size={13} color={M_COLORS.textSecondary} />
                        <Text style={styles.metaText}>
                          {sess.startTime} ({sess.durationMinutes}m)
                        </Text>
                      </View>
                    </View>

                    {sess.notes ? (
                      <View style={styles.notesBox}>
                        <Text style={styles.notesText}>Note: {sess.notes}</Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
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
  pkgCard: {
    padding: 20,
    marginBottom: 22,
  },
  pkgTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  pkgLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: 'rgba(18, 19, 21, 0.72)',
  },
  pkgName: {
    fontSize: 21,
    fontWeight: '900',
    color: M_COLORS.darkInk,
    marginTop: 2,
  },
  trainerSub: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(18, 19, 21, 0.78)',
    marginTop: 2,
  },
  statusPill: {
    backgroundColor: M_COLORS.darkInk,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: M_RADII.pill,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: M_COLORS.lime,
  },
  sessionsCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  bigRemaining: {
    fontSize: 34,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  usedCount: {
    fontSize: 18,
    fontWeight: '900',
    color: M_COLORS.darkInk,
  },
  countLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(18, 19, 21, 0.68)',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(18, 19, 21, 0.16)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: M_COLORS.darkInk,
    borderRadius: 4,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptyCard: {
    backgroundColor: M_COLORS.surface,
    borderRadius: M_RADII.lg,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 26,
    alignItems: 'center',
  },
  emptyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: M_COLORS.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  emptyDesc: {
    fontSize: 13,
    color: M_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
  },
  sessionsList: {
    gap: 12,
  },
  sessionCard: {
    backgroundColor: M_COLORS.surface,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: M_RADII.lg,
    padding: 16,
  },
  sessionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  focusTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: M_COLORS.text,
  },
  sessBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: M_RADII.pill,
  },
  sessBadgeScheduled: {
    backgroundColor: M_COLORS.lavender,
  },
  sessBadgeDone: {
    backgroundColor: M_COLORS.limeSoft,
  },
  sessBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: M_COLORS.textSecondary,
  },
  notesBox: {
    marginTop: 10,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 10,
  },
  notesText: {
    fontSize: 12.5,
    color: M_COLORS.textSecondary,
    lineHeight: 17,
  },
});
