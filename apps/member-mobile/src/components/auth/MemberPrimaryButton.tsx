/**
 * GymDeck Member Mobile - Volt-Lime Primary Action Button
 * Matches the Welcome screen's "Get started ->" CTA button.
 */

import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';

interface MemberPrimaryButtonProps {
  label: string;
  onPress: () => void;
  isSubmitting?: boolean;
  disabled?: boolean;
}

export const MemberPrimaryButton: React.FC<MemberPrimaryButtonProps> = ({
  label,
  onPress,
  isSubmitting = false,
  disabled = false,
}) => {
  return (
    <TouchableOpacity
      style={[styles.button, (disabled || isSubmitting) && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled || isSubmitting}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {isSubmitting ? (
        <View style={styles.row}>
          <ActivityIndicator size="small" color="#111318" />
          <Text style={[styles.label, { marginLeft: 8 }]}>Please wait...</Text>
        </View>
      ) : (
        <View style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <ArrowRight size={19} color="#111318" strokeWidth={2.2} style={{ marginLeft: 9 }} />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#D4F74E',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: '#D4F74E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: '#111318',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
