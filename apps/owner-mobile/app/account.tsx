/**
 * GymDeck Owner Mobile - Account Profile Screen
 *
 * Executive, clean profile & session management experience:
 * - Elevated Owner Identity Hero Card with avatar, verified status, and tenant badge
 * - Grouped Credentials & Tenant Details card with structured icon enclosures
 * - Quick navigation link to Security & Devices
 * - Confirmation-gated Sign Out action preserving authStore.logout()
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Share,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../src/theme';
import { useAuthStore } from '../src/store/authStore';
import { ConfirmationDialog } from '../src/components/ui/ConfirmationDialog';
import { usePullToRefresh } from '../src/hooks/usePullToRefresh';
import { getQRMatrix, isFinderModule, QR_QUIET_ZONE } from '../src/utils/qrMatrix';
import {
  ArrowLeft,
  User,
  Mail,
  Building2,
  LogOut,
  CheckCircle2,
  Phone,
  ShieldCheck,
  ChevronRight,
  BadgeCheck,
  QrCode,
  Share2,
  Maximize2,
  X,
} from 'lucide-react-native';

export default function AccountScreen() {
  const router = useRouter();
  const { colors, typography, radii, shadows, isDark } = useTheme();
  const { user, logout } = useAuthStore();
  const [logoutDialogVisible, setLogoutDialogVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const { refreshing, onRefresh } = usePullToRefresh();

  const fullName = user?.fullName || 'Gym Owner';
  const email = user?.email || 'owner@gymdeck.com';
  const role = user?.role || 'OWNER';
  const gymName = user?.gymName || 'Flagship Gym';
  const gymCode = user?.gymCode || 'GD-HQ';
  const phone = user?.phoneNumber || 'Not provided';
  const initial = fullName.trim().charAt(0).toUpperCase();

  const gymOnboardingQrPayload = useMemo(
    () =>
      JSON.stringify({
        type: 'GYMDECK_GYM_LINK',
        version: 1,
        gymCode,
        gymId: user?.gymId || null,
        gymName,
      }),
    [gymCode, user?.gymId, gymName]
  );

  const qrMatrix = useMemo(() => getQRMatrix(gymOnboardingQrPayload), [gymOnboardingQrPayload]);

  const handleShareGymCode = async () => {
    try {
      await Share.share({
        message: `Join ${gymName} on GymDeck!\nUse Gym Code: ${gymCode}`,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleLogout = async () => {
    setLogoutDialogVisible(false);
    await logout();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Sticky Header */}
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.full },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back to More"
        >
          <ArrowLeft size={18} color={colors.textPrimary} strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={styles.headerTextCol}>
          <Text style={[typography.screenTitle, { color: colors.textPrimary }]}>Account Profile</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Owner identity, tenant & active session
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Executive Identity Hero Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: isDark ? '#0F172A' : '#0F172A',
              borderColor: isDark ? '#1E293B' : '#1E293B',
              borderRadius: radii.xl,
            },
            shadows.medium,
          ]}
        >
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: 'rgba(234, 67, 3, 0.18)', borderColor: 'rgba(234, 67, 3, 0.45)' },
              ]}
            >
              <Text style={[typography.display, { color: '#FB923C', fontSize: 24 }]}>{initial}</Text>
            </View>

            <View style={styles.heroIdentityCol}>
              <Text style={[typography.sectionTitle, { color: '#F8FAFC', fontSize: 18 }]} numberOfLines={1}>
                {fullName}
              </Text>
              <Text style={[typography.caption, { color: '#94A3B8', marginTop: 2 }]} numberOfLines={1}>
                {email}
              </Text>
              <View style={styles.heroBadgeRow}>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{role}</Text>
                </View>
                <View style={styles.verifiedBadge}>
                  <BadgeCheck size={12} color="#34D399" />
                  <Text style={styles.verifiedBadgeText}>Verified Admin</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.heroFooterStrip}>
            <View style={styles.heroFooterItem}>
              <Building2 size={14} color="#94A3B8" />
              <Text style={styles.heroFooterText} numberOfLines={1}>
                {gymName}
              </Text>
            </View>
            <View style={styles.heroCodePill}>
              <Text style={styles.heroCodeText}>{gymCode}</Text>
            </View>
          </View>
        </View>

        {/* Section: Owner Credentials */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>OWNER CREDENTIALS</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
        >
          <InfoRow
            icon={<User size={16} color={colors.primary} />}
            iconBg={colors.primarySoft}
            label="Full Name"
            value={fullName}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <InfoRow
            icon={<Mail size={16} color={colors.info} />}
            iconBg={colors.infoBg}
            label="Login Email"
            value={email}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <InfoRow
            icon={<Phone size={16} color={colors.success} />}
            iconBg={colors.successBg}
            label="Contact Phone"
            value={phone}
          />
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <InfoRow
            icon={<Building2 size={16} color={colors.warning} />}
            iconBg={colors.warningBg}
            label="Gym Tenant"
            value={`${gymName} (${gymCode})`}
          />

          {/* Scannable Member Onboarding QR at bottom portion of Gym Tenant row */}
          {qrMatrix && (
            <View
              style={[
                styles.tenantQrSection,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderTopColor: colors.borderSubtle,
                },
              ]}
            >
              <TouchableOpacity
                style={[styles.qrThumbFrame, shadows.low]}
                onPress={() => setQrModalVisible(true)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Enlarge Gym Onboarding QR Code"
              >
                <QrMatrixSvg matrix={qrMatrix} size={84} />
              </TouchableOpacity>

              <View style={styles.qrMetaCol}>
                <View style={styles.qrTitleRow}>
                  <QrCode size={13} color={colors.primary} />
                  <Text style={[styles.qrEyebrow, { color: colors.primary }]}>
                    MEMBER ONBOARDING QR
                  </Text>
                </View>

                <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 3, lineHeight: 16 }]}>
                  Members scan this during signup to auto-fill gym details & link their Member ID.
                </Text>

                <View style={styles.qrActionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.qrActionChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderSubtle,
                        borderRadius: radii.sm,
                      },
                    ]}
                    onPress={() => setQrModalVisible(true)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Enlarge QR Code"
                  >
                    <Maximize2 size={12} color={colors.textPrimary} />
                    <Text style={[typography.captionBold, { color: colors.textPrimary, fontSize: 11 }]}>
                      Enlarge
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.qrActionChip,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primaryBorder,
                        borderRadius: radii.sm,
                      },
                    ]}
                    onPress={handleShareGymCode}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel="Share Gym Code"
                  >
                    <Share2 size={12} color={colors.primary} />
                    <Text style={[typography.captionBold, { color: colors.primary, fontSize: 11 }]}>
                      Share {gymCode}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Section: Account Security Shortcut */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SECURITY & ACCESS</Text>
        <TouchableOpacity
          style={[
            styles.card,
            styles.linkRow,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle, borderRadius: radii.lg },
            shadows.low,
          ]}
          onPress={() => router.push('/security' as any)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Open Security & Devices"
        >
          <View style={[styles.iconBox, { backgroundColor: colors.successBg }]}>
            <ShieldCheck size={17} color={colors.success} />
          </View>
          <View style={styles.linkTextCol}>
            <Text style={[typography.cardTitle, { color: colors.textPrimary }]}>Security & Devices</Text>
            <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              Inspect active JWT session, device platform & RBAC scopes
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Section: Session Management */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SESSION</Text>
        <TouchableOpacity
          style={[
            styles.logoutBtn,
            {
              backgroundColor: colors.dangerBg,
              borderColor: colors.dangerBorder,
              borderRadius: radii.lg,
            },
          ]}
          onPress={() => setLogoutDialogVisible(true)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Sign out of GymDeck"
        >
          <LogOut size={17} color={colors.danger} />
          <Text style={[typography.bodyBold, { color: colors.dangerText, marginLeft: 8 }]}>
            Sign out of GymDeck
          </Text>
        </TouchableOpacity>
        <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center', marginTop: 10 }]}>
          Signing out clears local session tokens from this device.
        </Text>
      </ScrollView>

      <ConfirmationDialog
        visible={logoutDialogVisible}
        onClose={() => setLogoutDialogVisible(false)}
        onConfirm={handleLogout}
        title="Sign out?"
        message="You'll need to sign in again to access this gym."
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        isDestructive={true}
      />

      {/* Full-Screen Scannable QR Preview Modal */}
      <Modal
        visible={qrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setQrModalVisible(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.modalCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                    borderRadius: radii.xl,
                  },
                  shadows.medium,
                ]}
              >
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>
                      {gymName}
                    </Text>
                    <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                      Scan in Member App to auto-fill gym details
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.modalCloseBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderSubtle,
                        borderRadius: radii.full,
                      },
                    ]}
                    onPress={() => setQrModalVisible(false)}
                    accessibilityRole="button"
                    accessibilityLabel="Close QR code preview"
                  >
                    <X size={16} color={colors.textPrimary} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.modalQrContainer, shadows.low]}>
                  {qrMatrix && <QrMatrixSvg matrix={qrMatrix} size={220} />}
                </View>

                <View
                  style={[
                    styles.modalCodeBox,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderSubtle,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>GYM CODE</Text>
                  <Text style={[typography.sectionTitle, { color: colors.textPrimary, letterSpacing: 1.5, marginTop: 2 }]}>
                    {gymCode}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.modalShareBtn,
                    { backgroundColor: colors.primary, borderRadius: radii.md },
                  ]}
                  onPress={handleShareGymCode}
                  activeOpacity={0.8}
                >
                  <Share2 size={16} color={colors.textOnPrimary} />
                  <Text style={[typography.button, { color: colors.textOnPrimary, marginLeft: 8, fontSize: 14 }]}>
                    Share Gym Code
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

interface InfoRowProps {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, iconBg, label, value }) => {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.infoTextCol}>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[typography.bodyBold, { color: colors.textPrimary, marginTop: 2 }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <CheckCircle2 size={15} color={colors.textMuted} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTextCol: {
    marginLeft: 12,
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 110,
  },
  heroCard: {
    padding: 18,
    borderWidth: 1,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIdentityCol: {
    marginLeft: 14,
    flex: 1,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  roleBadge: {
    backgroundColor: 'rgba(234, 67, 3, 0.2)',
    borderColor: 'rgba(234, 67, 3, 0.4)',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleBadgeText: {
    color: '#FB923C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 4,
  },
  verifiedBadgeText: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '600',
  },
  heroFooterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  heroFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  heroFooterText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  heroCodePill: {
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  heroCodeText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 22,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  divider: {
    height: 1,
    marginLeft: 62,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  linkTextCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1,
  },
  tenantQrSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderTopWidth: 1,
    gap: 14,
  },
  qrThumbFrame: {
    backgroundColor: '#FFFFFF',
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  qrMetaCol: {
    flex: 1,
  },
  qrTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  qrEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  qrActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  qrActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    gap: 5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 18,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  modalQrContainer: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalCodeBox: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
    borderWidth: 1,
    marginTop: 16,
  },
  modalShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 13,
    marginTop: 14,
  },
});

const QrMatrixSvg: React.FC<{ matrix: boolean[][]; size: number }> = ({ matrix, size }) => {
  const totalModules = matrix.length + QR_QUIET_ZONE * 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${totalModules} ${totalModules}`}>
      <Rect x={0} y={0} width={totalModules} height={totalModules} fill="#FFFFFF" />
      {[
        [QR_QUIET_ZONE, QR_QUIET_ZONE],
        [QR_QUIET_ZONE + matrix.length - 7, QR_QUIET_ZONE],
        [QR_QUIET_ZONE, QR_QUIET_ZONE + matrix.length - 7],
      ].map(([ex, ey], idx) => (
        <React.Fragment key={`eye-${idx}`}>
          <Rect x={ex} y={ey} width={7} height={7} rx={1.6} fill="#0F172A" />
          <Rect x={ex + 1} y={ey + 1} width={5} height={5} rx={1.1} fill="#FFFFFF" />
          <Rect x={ex + 2} y={ey + 2} width={3} height={3} rx={0.7} fill="#0F172A" />
        </React.Fragment>
      ))}
      {matrix.map((row, r) =>
        row.map((dark, c) => {
          if (!dark || isFinderModule(r, c, matrix.length)) return null;
          return (
            <Rect
              key={`m-${r}-${c}`}
              x={QR_QUIET_ZONE + c}
              y={QR_QUIET_ZONE + r}
              width={1}
              height={1}
              rx={0.22}
              fill="#0F172A"
            />
          );
        })
      )}
    </Svg>
  );
};
