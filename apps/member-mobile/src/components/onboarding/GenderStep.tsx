import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import Svg, { Circle, Line, Path, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  FadeOutLeft,
  FadeOutRight,
  SlideInLeft,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Check } from 'lucide-react-native';

export type OnboardingGender = 'male' | 'female';

const FEMALE_ATHLETE_IMAGE = require('../../../assets/onboarding-athlete.png');
const MALE_ATHLETE_IMAGE = require('../../../assets/onboarding-athlete-male.png');
const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface GenderStepProps {
  gender: OnboardingGender;
  onChange: (gender: OnboardingGender) => void;
}

const MaleSymbol: React.FC<{ active: boolean }> = ({ active }) => {
  const stroke = active ? '#FFFFFF' : '#6B7280';
  return (
    <Svg width={24} height={24} viewBox="0 0 28 28" fill="none">
      <Circle cx={11.5} cy={16.5} r={6} stroke={stroke} strokeWidth={2.2} />
      <Line x1={16} y1={12} x2={22} y2={6} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M16.5 6H22V11.5" stroke={stroke} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

const FemaleSymbol: React.FC<{ active: boolean }> = ({ active }) => {
  const stroke = active ? '#FFFFFF' : '#6B7280';
  return (
    <Svg width={24} height={24} viewBox="0 0 28 28" fill="none">
      <Circle cx={14} cy={11} r={6} stroke={stroke} strokeWidth={2.2} />
      <Line x1={14} y1={17} x2={14} y2={24} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
      <Line x1={10.5} y1={21} x2={17.5} y2={21} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
};

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

export const GenderStep: React.FC<GenderStepProps> = ({ gender, onChange }) => {
  // Spring values for playful tilted cards
  const maleActive = useSharedValue(gender === 'male' ? 1 : 0);
  const femaleActive = useSharedValue(gender === 'female' ? 1 : 0);
  const floatY = useSharedValue(0);

  useEffect(() => {
    maleActive.value = withSpring(gender === 'male' ? 1 : 0, {
      damping: 12,
      stiffness: 170,
    });
    femaleActive.value = withSpring(gender === 'female' ? 1 : 0, {
      damping: 12,
      stiffness: 170,
    });
  }, [gender, maleActive, femaleActive]);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1500 }),
        withTiming(0, { duration: 1500 })
      ),
      -1,
      true
    );
  }, [floatY]);

  // Left card tilted counter-clockwise; right card tilted clockwise (opposite tilt)
  const maleCardAnim = useAnimatedStyle(() => {
    const scale = 0.94 + maleActive.value * 0.1;
    const deg = -7 + maleActive.value * 2.5; // -7deg idle -> -4.5deg active
    const translateY = (1 - maleActive.value) * 6;
    return {
      transform: [
        { translateY },
        { rotate: `${deg}deg` },
        { scale },
      ],
    };
  });

  const femaleCardAnim = useAnimatedStyle(() => {
    const scale = 0.94 + femaleActive.value * 0.1;
    const deg = 7 - femaleActive.value * 2.5; // +7deg idle -> +4.5deg active
    const translateY = (1 - femaleActive.value) * 6;
    return {
      transform: [
        { translateY },
        { rotate: `${deg}deg` },
        { scale },
      ],
    };
  });

  const figureFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>What’s your Gender?</Text>
        <Text style={styles.subtitle}>
          This helps us personalize your body metrics and fitness baseline
        </Text>
      </View>

      {/* Playfully Opposite-Tilted Male & Female Cards */}
      <View style={styles.cardsRow}>
        {/* Left: Male Card (counter-clockwise tilt) */}
        <AnimatedTouchable
          style={[styles.card, gender === 'male' && styles.cardActive, maleCardAnim]}
          onPress={() => onChange('male')}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityState={{ selected: gender === 'male' }}
        >
          <View style={styles.cardTopRow}>
            <View style={[styles.symbolBadge, gender === 'male' && styles.symbolBadgeActive]}>
              <MaleSymbol active={gender === 'male'} />
            </View>
            <View style={[styles.checkCircle, gender === 'male' && styles.checkCircleActive]}>
              {gender === 'male' && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
            </View>
          </View>
          <Text style={[styles.cardLabel, gender === 'male' && styles.cardLabelActive]}>
            Male
          </Text>
        </AnimatedTouchable>

        {/* Right: Female Card (clockwise opposite tilt) */}
        <AnimatedTouchable
          style={[styles.card, gender === 'female' && styles.cardActive, femaleCardAnim]}
          onPress={() => onChange('female')}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityState={{ selected: gender === 'female' }}
        >
          <View style={styles.cardTopRow}>
            <View style={[styles.symbolBadge, gender === 'female' && styles.symbolBadgeActive]}>
              <FemaleSymbol active={gender === 'female'} />
            </View>
            <View style={[styles.checkCircle, gender === 'female' && styles.checkCircleActive]}>
              {gender === 'female' && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
            </View>
          </View>
          <Text style={[styles.cardLabel, gender === 'female' && styles.cardLabelActive]}>
            Female
          </Text>
        </AnimatedTouchable>
      </View>

      {/* Interactive Character Entrance Stage (Right entry for Male, Left entry for Female) */}
      <View style={styles.stageContainer}>
        {/* Soft Ambient Spotlight Pad behind Athlete */}
        <Svg width={240} height={240} viewBox="0 0 240 240" style={styles.auraSvg} pointerEvents="none">
          <Defs>
            <RadialGradient id="stageAura" cx="50%" cy="55%" r="50%">
              <Stop offset="0%" stopColor="#9D8DF2" stopOpacity="0.2" />
              <Stop offset="65%" stopColor="#9D8DF2" stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#F7F8FA" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={120} cy={120} r={118} fill="url(#stageAura)" />
        </Svg>

        <View style={styles.floorShadow} pointerEvents="none" />

        {gender === 'male' ? (
          <Animated.View
            key="athlete-male"
            entering={SlideInRight.springify().damping(15).stiffness(135)}
            exiting={FadeOutRight.duration(160)}
            style={styles.figureWrap}
            pointerEvents="none"
          >
            <Animated.View style={[styles.figureInner, figureFloatStyle]}>
              <Image
                source={MALE_ATHLETE_IMAGE}
                style={styles.maleImage}
                resizeMode="contain"
              />
            </Animated.View>
          </Animated.View>
        ) : (
          <Animated.View
            key="athlete-female"
            entering={SlideInLeft.springify().damping(15).stiffness(135)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.figureWrap}
            pointerEvents="none"
          >
            <Animated.View style={[styles.figureInner, figureFloatStyle]}>
              <Image
                source={FEMALE_ATHLETE_IMAGE}
                style={styles.femaleImage}
                resizeMode="contain"
              />
            </Animated.View>
          </Animated.View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 14,
    overflow: 'hidden',
  },
  headerBlock: {
    alignItems: 'center',
    paddingHorizontal: 28,
    marginBottom: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111318',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#7A818E',
    textAlign: 'center',
    lineHeight: 20,
  },

  // Tilted Cards
  cardsRow: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    zIndex: 5,
  },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#E8EBF0',
    paddingHorizontal: 16,
    paddingVertical: 16,
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
  },
  cardActive: {
    borderColor: '#111318',
    shadowOpacity: 0.14,
    shadowRadius: 18,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  symbolBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F1F3F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolBadgeActive: {
    backgroundColor: '#111318',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#D4D8E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: '#8B7CF6',
    borderColor: '#8B7CF6',
  },
  cardLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
  },
  cardLabelActive: {
    color: '#111318',
    fontWeight: '700',
  },

  // Side-entering Figure Stage
  stageContainer: {
    flex: 1,
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
    position: 'relative',
  },
  auraSvg: {
    position: 'absolute',
    bottom: 20,
  },
  floorShadow: {
    position: 'absolute',
    bottom: 8,
    width: 110,
    height: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 19, 24, 0.08)',
  },
  figureWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  figureInner: {
    height: '92%',
    maxHeight: 330,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  maleImage: {
    height: '100%',
    aspectRatio: 185 / 600,
  },
  femaleImage: {
    height: '100%',
    aspectRatio: 164 / 600,
  },
});
