/**
 * GymDeck Member Mobile - Clean Minimalist Body-Metrics Onboarding (3 Steps)
 * 1. Birthday Wheel Picker
 * 2. Height Interactive Ruler + Studio Athlete Silhouette
 * 3. Current Weight Horizontal Ruler + Live BMI Bar -> "Start Journey"
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { ChevronLeft } from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { authService } from '../../src/services/api';
import { FastAppStorage } from '../../src/services/storage';
import { GenderStep, OnboardingGender } from '../../src/components/onboarding/GenderStep';
import { BirthdayStep } from '../../src/components/onboarding/BirthdayStep';
import { HeightStep } from '../../src/components/onboarding/HeightStep';
import { WeightStep } from '../../src/components/onboarding/WeightStep';

const BG = '#F7F8FA';
const INK = '#111318';
const TOTAL_STEPS = 4;

function formatDob(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export default function OnboardingSetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, setUser, setOnboarded } = useAuthStore();

  const [step, setStep] = useState(0);

  // Step 1: Gender
  const [gender, setGender] = useState<OnboardingGender>('male');

  // Step 2: Birthday
  const [birthday, setBirthday] = useState({
    day: 20,
    monthIndex: 2, // Mar
    year: 1998,
  });

  // Step 3: Height
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [heightCm, setHeightCm] = useState<number>(175);

  // Step 4: Weight
  const [weightUnit, setWeightUnit] = useState<'lbs' | 'kg'>('kg');
  const [weightKg, setWeightKg] = useState<number>(68.0);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFinish = async () => {
    if (saving) return;
    setErrorMsg(null);
    setSaving(true);

    const payload = {
      gender,
      heightCm: Math.round(heightCm),
      weightKg: Math.round(weightKg * 10) / 10,
      units: weightUnit === 'kg' ? ('metric' as const) : ('imperial' as const),
      dob: formatDob(birthday.year, birthday.monthIndex, birthday.day),
    };

    try {
      await authService.completeOnboarding(payload);
      FastAppStorage.setString(
        'member_onboarding_profile_v1',
        JSON.stringify({
          name: user?.fullName || 'Member',
          ...payload,
          completedAt: new Date().toISOString(),
        })
      );
      if (user) {
        setUser({ ...user, onboardingCompleted: true });
      }
      setOnboarded(true);
      router.replace('/(main)/(tabs)');
    } catch {
      setErrorMsg('Could not save your metrics. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top + 8, 20) }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header: Circular Back Button + Centered Segmented Dashes */}
      <View style={styles.topBar}>
        {step > 0 ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              setErrorMsg(null);
              setStep(step - 1);
            }}
            activeOpacity={0.75}
            accessibilityLabel="Previous step"
          >
            <ChevronLeft size={20} color={INK} strokeWidth={2.2} />
          </TouchableOpacity>
        ) : (
          <View style={styles.topSpacer} />
        )}

        <View style={styles.progressDashes}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => {
            const filled = i <= step;
            return (
              <View
                key={i}
                style={[styles.dash, filled ? styles.dashActive : styles.dashIdle]}
              />
            );
          })}
        </View>

        <View style={styles.topSpacer} />
      </View>

      {errorMsg && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {/* Main Step Canvas */}
      <View style={styles.contentWrap}>
        {step === 0 && (
          <Animated.View key="step-0" entering={FadeInRight.duration(260)} style={styles.stepPane}>
            <GenderStep gender={gender} onChange={setGender} />
          </Animated.View>
        )}

        {step === 1 && (
          <Animated.View key="step-1" entering={FadeInRight.duration(260)} style={styles.stepPane}>
            <BirthdayStep
              day={birthday.day}
              monthIndex={birthday.monthIndex}
              year={birthday.year}
              onChange={setBirthday}
            />
          </Animated.View>
        )}

        {step === 2 && (
          <Animated.View key="step-2" entering={FadeInRight.duration(260)} style={styles.stepPane}>
            <HeightStep
              gender={gender}
              heightCm={heightCm}
              unit={heightUnit}
              onChangeUnit={setHeightUnit}
              onChangeHeightCm={setHeightCm}
            />
          </Animated.View>
        )}

        {step === 3 && (
          <Animated.View key="step-3" entering={FadeInRight.duration(260)} style={styles.stepPane}>
            <WeightStep
              weightKg={weightKg}
              heightCm={heightCm}
              unit={weightUnit}
              onChangeUnit={setWeightUnit}
              onChangeWeightKg={setWeightKg}
            />
          </Animated.View>
        )}
      </View>

      {/* Bottom Solid Black Pill CTA */}
      <View style={[styles.footer, { paddingBottom: Math.max(18, insets.bottom + 10) }]}>
        {step < TOTAL_STEPS - 1 ? (
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => {
              setErrorMsg(null);
              setStep(step + 1);
            }}
            activeOpacity={0.88}
          >
            <Text style={styles.ctaText}>Next</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.ctaButton, saving && { opacity: 0.78 }]}
            onPress={handleFinish}
            disabled={saving}
            activeOpacity={0.88}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.ctaText}>Start Journey</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#ECEEF3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSpacer: {
    width: 42,
    height: 42,
  },
  progressDashes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dash: {
    height: 4,
    borderRadius: 999,
  },
  dashActive: {
    width: 24,
    backgroundColor: INK,
  },
  dashIdle: {
    width: 18,
    backgroundColor: '#D4D8E0',
  },
  errorBanner: {
    marginHorizontal: 20,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  contentWrap: {
    flex: 1,
  },
  stepPane: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
    backgroundColor: BG,
  },
  ctaButton: {
    height: 56,
    borderRadius: 999,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
