import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ChevronRight, Search } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { GymMemberSummary } from '../../types';
import { Avatar } from './Avatar';

export interface MemberSearchDropdownProps {
  query: string;
  members: GymMemberSummary[];
  isSearching: boolean;
  onSelectMember: (member: GymMemberSummary) => void;
  onClose: () => void;
}

/**
 * Floating search results popover for the header SearchBar.
 * Displays real member profile photos, member codes, phone numbers,
 * and an architectural bottom notch.
 */
export const MemberSearchDropdown: React.FC<MemberSearchDropdownProps> = ({
  query,
  members,
  isSearching,
  onSelectMember,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const trimmedQuery = query.trim();
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.22)' : '#E2E8F0';
  const notchFill = colors.surface;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          shadowOpacity: isDark ? 0.45 : 0.16,
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View
        style={[
          styles.cardBody,
          {
            backgroundColor: colors.surface,
            borderColor,
          },
        ]}
      >
        {/* Header Bar */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
              borderBottomColor: colors.borderSubtle,
            },
          ]}
        >
          <Text style={[styles.headerTitle, { color: colors.textSecondary }]}>
            SEARCH RESULTS
          </Text>
        </View>

        {/* Body */}
        {isSearching ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.stateText, { color: colors.textSecondary, marginTop: 8 }]}>
              Searching member directory...
            </Text>
          </View>
        ) : members.length > 0 ? (
          <ScrollView
            style={styles.resultsScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {members.map((member, index) => (
              <TouchableOpacity
                key={member.id}
                style={[
                  styles.resultRow,
                  index < members.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.borderSubtle,
                  },
                ]}
                onPress={() => onSelectMember(member)}
                delayPressIn={0}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Open ${member.fullName}`}
              >
                <Avatar
                  name={member.fullName}
                  photoUrl={member.profilePhotoUrl}
                  gender={member.gender}
                  size="md"
                  showStatusDot={false}
                />

                <View style={styles.memberMetaCol}>
                  <Text
                    style={[styles.memberName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {member.fullName}
                  </Text>

                  <View style={styles.subMetaRow}>
                    <View
                      style={[
                        styles.codeBadge,
                        {
                          backgroundColor: isDark
                            ? 'rgba(148, 163, 184, 0.14)'
                            : '#F1F5F9',
                        },
                      ]}
                    >
                      <Text style={[styles.codeText, { color: colors.textSecondary }]}>
                        {member.memberCode}
                      </Text>
                    </View>
                    {Boolean(member.phone) && (
                      <Text
                        style={[styles.phoneText, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {member.phone}
                      </Text>
                    )}
                  </View>
                </View>

                <ChevronRight size={16} color={colors.textMuted} strokeWidth={2.2} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.stateContainer}>
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: isDark ? 'rgba(148, 163, 184, 0.12)' : '#F1F5F9' },
              ]}
            >
              <Search size={18} color={colors.textMuted} strokeWidth={2} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No members found
            </Text>
            <Text style={[styles.stateText, { color: colors.textMuted }]} numberOfLines={2}>
              No matches for "{trimmedQuery}"
            </Text>
          </View>
        )}
      </View>

      {/* Precision Sculpted Bottom Notch */}
      <TouchableOpacity
        style={styles.bottomNotchWrap}
        onPress={onClose}
        activeOpacity={0.85}
        hitSlop={{ top: 4, bottom: 10, left: 16, right: 16 }}
        accessibilityRole="button"
        accessibilityLabel="Dismiss search results"
      >
        <Svg width={128} height={15} viewBox="0 0 128 15">
          <Path
            d="M 2,0 L 126,0 C 110,0 105,13 90,13 L 38,13 C 23,13 18,0 2,0 Z"
            fill={notchFill}
          />
          <Path
            d="M 2,0.5 C 18,0.5 23,13 38,13 L 90,13 C 105,13 110,0.5 126,0.5"
            fill="none"
            stroke={borderColor}
            strokeWidth={1}
          />
        </Svg>
        <View
          style={[
            styles.notchHandlePill,
            {
              backgroundColor: isDark
                ? 'rgba(148, 163, 184, 0.42)'
                : 'rgba(100, 116, 139, 0.34)',
            },
          ]}
        />
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    zIndex: 40,
    alignItems: 'center',
    overflow: 'visible',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 28,
    elevation: 12,
  },
  cardBody: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  resultsScroll: {
    maxHeight: 296,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  memberMetaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  codeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  phoneText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  stateContainer: {
    paddingHorizontal: 18,
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  stateText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  bottomNotchWrap: {
    marginTop: -1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notchHandlePill: {
    position: 'absolute',
    top: 4.5,
    width: 30,
    height: 3.5,
    borderRadius: 2,
  },
});
