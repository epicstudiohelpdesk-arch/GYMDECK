/**
 * GymDeck Member Mobile - Dark Volt-Lime Segmented Auth Switcher
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export type AuthTab = 'login' | 'signup';

interface AuthSegmentedTabsProps {
  activeTab: AuthTab;
  onTabChange: (tab: AuthTab) => void;
}

export const AuthSegmentedTabs: React.FC<AuthSegmentedTabsProps> = ({ activeTab, onTabChange }) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'login' && styles.activeTab]}
        onPress={() => onTabChange('login')}
        activeOpacity={0.85}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'login' }}
      >
        <Text style={[styles.tabText, activeTab === 'login' ? styles.activeTabText : styles.inactiveTabText]}>
          Sign In
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, activeTab === 'signup' && styles.activeTab]}
        onPress={() => onTabChange('signup')}
        activeOpacity={0.85}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'signup' }}
      >
        <Text style={[styles.tabText, activeTab === 'signup' ? styles.activeTabText : styles.inactiveTabText]}>
          Create Account
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
    height: 50,
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: '#D4F74E',
  },
  tabText: {
    fontSize: 14,
    letterSpacing: -0.1,
  },
  activeTabText: {
    fontWeight: '700',
    color: '#111318',
  },
  inactiveTabText: {
    fontWeight: '500',
    color: '#A1A1AA',
  },
});
