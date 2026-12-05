/**
 * GymDeck Member Mobile - Matte Charcoal & Volt-Lime Auth Header
 * Seamlessly matches the Welcome screen's #121315 + #D4F74E athletic identity.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Dumbbell } from 'lucide-react-native';

interface CurvedAuthHeaderProps {
  title: string;
  subtitle: string;
  showBack?: boolean;
  onBack?: () => void;
}

export const CurvedAuthHeader: React.FC<CurvedAuthHeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBack,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 12, 26) }]}>
      {/* Subtle Volt-Lime Ambient Glow */}
      <View style={styles.decorWrapper} pointerEvents="none">
        <View style={styles.voltOrbTopRight} />
        <View style={styles.voltRingTopRight} />
      </View>

      {/* Top Navigation / Brand Row */}
      <View style={styles.topRow}>
        {showBack ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onBack}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color="#F4F4F5" strokeWidth={2.2} />
          </TouchableOpacity>
        ) : (
          <View style={styles.brandRow}>
            <View style={styles.brandIconBox}>
              <Dumbbell size={16} color="#111318" strokeWidth={2.4} />
            </View>
            <Text style={styles.brandName}>GymDeck</Text>
          </View>
        )}

        <View style={styles.memberPill}>
          <View style={styles.memberDot} />
          <Text style={styles.memberPillText}>MEMBER</Text>
        </View>
      </View>

      {/* Bold Editorial Headline */}
      <View style={styles.headlineBlock}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#121315',
    paddingHorizontal: 22,
    paddingBottom: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  decorWrapper: {
    ...StyleSheet.absoluteFill,
  },
  voltOrbTopRight: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#D4F74E',
    opacity: 0.08,
    top: -95,
    right: -65,
  },
  voltRingTopRight: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.14)',
    top: -55,
    right: -35,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    zIndex: 2,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#272A30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#D4F74E',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  memberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 247, 78, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  memberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D4F74E',
  },
  memberPillText: {
    color: '#D4F74E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  headlineBlock: {
    zIndex: 2,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 14,
    color: '#A1A1AA',
    marginTop: 6,
    lineHeight: 20,
  },
});
