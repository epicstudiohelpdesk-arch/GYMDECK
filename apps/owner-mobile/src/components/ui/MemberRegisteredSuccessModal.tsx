/**
 * GymDeck Owner Mobile - Member Registered Success Modal
 *
 * Professional, clean & compact bottom-sheet modal:
 * - Slides smoothly from bottom to top
 * - Square close button with 5px curved corners
 * - Concise, uncluttered typography and design
 * - Displays member details (Name, Contact, Plan/Membership status)
 * - Clear primary call-to-actions (View Profile / Done)
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  TouchableWithoutFeedback,
  Modal,
  Easing,
  Image,
} from 'react-native';
import { Check, X, User, Phone, ShieldCheck } from 'lucide-react-native';

export interface MemberSuccessData {
  memberId?: string;
  fullName: string;
  phone?: string;
  planName?: string;
  profilePhotoUrl?: string | null;
  isEdit?: boolean;
}

export interface MemberRegisteredSuccessModalProps {
  visible: boolean;
  data: MemberSuccessData | null;
  isDark?: boolean;
  inline?: boolean;
  onClose: () => void;
  onDismissed?: () => void;
  onViewProfile?: (memberId: string) => void;
}

export const MemberRegisteredSuccessModal: React.FC<MemberRegisteredSuccessModalProps> = ({
  visible,
  data,
  isDark = false,
  inline = false,
  onClose,
  onDismissed,
  onViewProfile,
}) => {
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(380)).current;
  const [isRendered, setIsRendered] = useState(visible);
  const [renderedData, setRenderedData] = useState<MemberSuccessData | null>(data);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    if (data) {
      setRenderedData(data);
      setAvatarLoadError(false);
    }
  }, [data]);

  useEffect(() => {
    if (visible) {
      setIsRendered(true);
      backdropAnim.setValue(0);
      sheetTranslateY.setValue(380);
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          damping: 22,
          stiffness: 220,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isRendered) {
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 380,
          duration: 250,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setIsRendered(false);
          setRenderedData(null);
          if (onDismissed) {
            setTimeout(() => {
              onDismissed();
            }, 80);
          }
        }
      });
    }
  }, [visible]);

  if (!isRendered) return null;

  const activeData = data || renderedData;
  const isEdit = activeData?.isEdit ?? false;
  const memberName = activeData?.fullName?.trim() || 'Member';
  const phone = activeData?.phone?.trim();
  const plan = activeData?.planName?.trim();
  const profilePhotoUrl = activeData?.profilePhotoUrl?.trim() || null;

  const content = (
      <View
        style={[
          styles.modalRoot,
          inline && [StyleSheet.absoluteFill, { zIndex: 99999, elevation: 99999 }],
        ]}
      >
        {/* Backdrop */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            { opacity: backdropAnim },
          ]}
        >
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        {/* Bottom Sheet Card */}
        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          {/* Subtle Pull Indicator */}
          <View style={styles.pullIndicatorWrapper}>
            <View
              style={[
                styles.pullIndicator,
                { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
              ]}
            />
          </View>

          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.badgeIconBox,
                  { backgroundColor: '#059669' },
                ]}
              >
                <Check
                  size={19}
                  color="#FFFFFF"
                  strokeWidth={2.8}
                />
              </View>
              <View style={styles.headerTextCol}>
                <Text
                  style={[
                    styles.title,
                    { color: isDark ? '#F8FAFC' : '#0F172A' },
                  ]}
                  numberOfLines={1}
                >
                  {isEdit ? 'Profile Updated' : 'Member Enrolled'}
                </Text>
                <Text
                  style={[
                    styles.caption,
                    { color: isDark ? '#94A3B8' : '#475569' },
                  ]}
                >
                  Active & Synced to Roster
                </Text>
              </View>
            </View>

            {/* Square Close Button with 5px curved corners */}
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[
                styles.squareCloseBtn,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                  borderColor: isDark ? '#334155' : '#CBD5E1',
                },
              ]}
              activeOpacity={0.7}
            >
              <X
                size={15}
                color={isDark ? '#CBD5E1' : '#334155'}
                strokeWidth={2.5}
              />
            </TouchableOpacity>
          </View>

          {/* Member Card Summary */}
          <View
            style={[
              styles.memberSummaryBox,
              {
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#CBD5E1',
              },
            ]}
          >
            <View style={styles.summaryTop}>
              <View
                style={[
                  styles.avatarCircle,
                  {
                    backgroundColor: isDark ? '#334155' : '#E2E8F0',
                    borderColor: isDark ? '#475569' : '#CBD5E1',
                  },
                ]}
              >
                {profilePhotoUrl && !avatarLoadError ? (
                  <Image
                    source={{ uri: profilePhotoUrl }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                    onError={() => setAvatarLoadError(true)}
                  />
                ) : (
                  <User
                    size={22}
                    color={isDark ? '#94A3B8' : '#64748B'}
                    strokeWidth={2.2}
                  />
                )}
              </View>
              <View style={styles.summaryInfo}>
                <Text
                  style={[
                    styles.summaryName,
                    { color: isDark ? '#FFFFFF' : '#0F172A' },
                  ]}
                  numberOfLines={1}
                >
                  {memberName}
                </Text>
                <View style={styles.summaryTags}>
                  <View
                    style={[
                      styles.tagBadge,
                      { backgroundColor: '#059669' },
                    ]}
                  >
                    <Text style={styles.tagBadgeText}>
                      Active
                    </Text>
                  </View>
                  {phone ? (
                    <View style={styles.inlinePhoneWrap}>
                      <Phone
                        size={12}
                        color={isDark ? '#94A3B8' : '#475569'}
                        strokeWidth={2.3}
                      />
                      <Text
                        style={[
                          styles.summaryContactText,
                          { color: isDark ? '#E2E8F0' : '#1E293B' },
                        ]}
                        numberOfLines={1}
                      >
                        {phone}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {plan ? (
              <View
                style={[
                  styles.summaryPlanRow,
                  { borderTopColor: isDark ? '#334155' : '#E2E8F0' },
                ]}
              >
                <ShieldCheck
                  size={14}
                  color={isDark ? '#34D399' : '#059669'}
                  strokeWidth={2.3}
                />
                <Text
                  style={[
                    styles.summaryPlanText,
                    { color: isDark ? '#CBD5E1' : '#334155' },
                  ]}
                  numberOfLines={1}
                >
                  {plan}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            {onViewProfile && activeData?.memberId ? (
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#CBD5E1',
                  },
                ]}
                onPress={() => {
                  onClose();
                  if (activeData.memberId) {
                    onViewProfile(activeData.memberId);
                  }
                }}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.secondaryBtnText,
                    { color: isDark ? '#F1F5F9' : '#0F172A' },
                  ]}
                >
                  View Profile
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: isDark ? '#FFFFFF' : '#0F172A',
                  flex: 1,
                },
              ]}
              onPress={onClose}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: isDark ? '#0F172A' : '#FFFFFF' },
                ]}
              >
                Done
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
  );

  if (inline) {
    return content;
  }

  return (
    <Modal
      visible={isRendered}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheetContainer: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 22,
  },
  pullIndicatorWrapper: {
    alignItems: 'center',
    paddingVertical: 5,
  },
  pullIndicator: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  badgeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberSummaryBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 16,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  summaryTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 5,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  tagBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inlinePhoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  summaryContactText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  summaryPlanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summaryPlanText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
