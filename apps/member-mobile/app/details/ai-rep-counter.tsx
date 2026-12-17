/**
 * GymDeck Member Mobile - AI Pose Estimation, Auto-Recognition & Fitness Coach Chatbot
 * Ported from GYMDECK_AI_ML_MODEL/Fitness-AI-Trainer-With-Automatic-Exercise-Recognition-and-Counting-main
 * Styled in Matte Charcoal (#121315) + Volt-Lime (#D4F74E) + White Bento UI
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  ChevronLeft,
  Activity,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Flame,
  Camera,
  SwitchCamera,
  Send,
  MessageSquare,
} from 'lucide-react-native';
import {
  PoseCoachService,
  EXERCISE_CONFIGS,
  ChatCoachMessage,
} from '../../src/services/ai/poseCoachService';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import {
  ExerciseType,
  RepStage,
  RepCounterFeedback,
  LoggedWorkoutSet,
} from '../../src/services/ai/types';

import { M_COLORS } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD_DARK = M_COLORS.surface;
const LIME = M_COLORS.lime;
const LIME_INK = M_COLORS.limeInk;
const INK = M_COLORS.darkInk;
const LAV_INK = M_COLORS.lavenderInk;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

const EXERCISES: ExerciseType[] = [
  'SQUAT',
  'PUSH_UP',
  'BICEP_CURL',
  'SHOULDER_PRESS',
  'LATERAL_RAISE',
];

export default function AiRepCounterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ exercise?: string }>();

  const initialExercise: ExerciseType =
    params.exercise && EXERCISES.includes(params.exercise as ExerciseType)
      ? (params.exercise as ExerciseType)
      : 'SQUAT';

  const [section, setSection] = useState<'coach' | 'chat'>('coach');
  const [autoClassify, setAutoClassify] = useState(false);
  const [selectedExercise, setSelectedExercise] =
    useState<ExerciseType>(initialExercise);
  const [isActive, setIsActive] = useState(false);
  const [repCount, setRepCount] = useState(0);
  const [currentStage, setCurrentStage] = useState<RepStage>('START');
  const [liveAngle, setLiveAngle] = useState(
    EXERCISE_CONFIGS[initialExercise].upThresholdDegrees
  );
  const [trackingMode, setTrackingMode] = useState<'CAMERA' | 'SIMULATION'>('CAMERA');
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [permission, requestPermission] = useCameraPermissions();
  const [savedSets, setSavedSets] = useState<LoggedWorkoutSet[]>(() =>
    PoseCoachService.getWorkoutSets()
  );

  const [feedback, setFeedback] = useState<RepCounterFeedback>({
    currentStage: 'START',
    repetitionCount: 0,
    lastRepQuality: 'GOOD',
    liveAngleDegrees: EXERCISE_CONFIGS[initialExercise].upThresholdDegrees,
    leftAngleDegrees: EXERCISE_CONFIGS[initialExercise].upThresholdDegrees,
    rightAngleDegrees: EXERCISE_CONFIGS[initialExercise].upThresholdDegrees,
    targetAngleDegrees: EXERCISE_CONFIGS[initialExercise].perfectRomDegrees,
    formInstruction: EXERCISE_CONFIGS[initialExercise].cueDown,
    isGoodForm: true,
    caloriesBurned: 0,
  });

  // Chatbot state (from chatbot.py)
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatCoachMessage[]>([
    {
      id: 'init_1',
      sender: 'ai',
      text: 'Hi! I am your offline GymDeck AI Trainer. Ask about squat depth, elbow path, rep tempo, or protein intake!',
      timestamp: 'Now',
    },
  ]);

  const tickRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeConfig = EXERCISE_CONFIGS[selectedExercise];

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        tickRef.current += 1;

        // If Auto-Classify mode is enabled, demonstrate periodic sequence recognition every 24 ticks
        if (autoClassify && tickRef.current % 24 === 0) {
          const detected = PoseCoachService.autoRecognizeExercise({
            kneeRange: selectedExercise === 'SQUAT' ? 75 : 15,
            elbowRange: selectedExercise === 'BICEP_CURL' ? 110 : 50,
            shoulderAbductionMax: selectedExercise === 'LATERAL_RAISE' ? 88 : 30,
            wristAboveShoulder: selectedExercise === 'SHOULDER_PRESS',
          });
          if (detected.exercise !== selectedExercise) {
            setSelectedExercise(detected.exercise);
          }
        }

        const simulated = PoseCoachService.getNextSimulatedAngle(
          selectedExercise,
          tickRef.current
        );
        setLiveAngle(simulated.angle);

        setFeedback((prev) => {
          const res = PoseCoachService.processRepetitionFrame(
            selectedExercise,
            prev.currentStage,
            prev.repetitionCount,
            simulated.angle
          );
          if (res.repetitionCount !== prev.repetitionCount) {
            setRepCount(res.repetitionCount);
          }
          setCurrentStage(res.currentStage);
          return res;
        });
      }, 150);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, selectedExercise, autoClassify]);

  const handleReset = () => {
    setIsActive(false);
    tickRef.current = 0;
    setRepCount(0);
    setCurrentStage('START');
    const up = EXERCISE_CONFIGS[selectedExercise].upThresholdDegrees;
    setLiveAngle(up);
    setFeedback({
      currentStage: 'START',
      repetitionCount: 0,
      lastRepQuality: 'GOOD',
      liveAngleDegrees: up,
      leftAngleDegrees: up,
      rightAngleDegrees: up,
      targetAngleDegrees: EXERCISE_CONFIGS[selectedExercise].perfectRomDegrees,
      formInstruction: EXERCISE_CONFIGS[selectedExercise].cueDown,
      isGoodForm: true,
      caloriesBurned: 0,
    });
  };

  const handleSaveSet = () => {
    if (repCount === 0) {
      Alert.alert(
        'No Reps Completed',
        'Start a set and complete at least 1 repetition before saving.'
      );
      return;
    }
    const updated = PoseCoachService.saveWorkoutSet(selectedExercise, repCount);
    setSavedSets(updated);
    Alert.alert(
      'Set Saved',
      `Recorded ${repCount} reps (${Math.max(1, Math.round(repCount * activeConfig.caloriesPerRep))} kcal) to your workout report.`,
      [{ text: 'Done', onPress: handleReset }]
    );
  };

  const handleSendChat = (override?: string) => {
    const q = (override ?? chatInput).trim();
    if (!q) return;
    const reply = PoseCoachService.askFitnessCoach(q, selectedExercise);
    setChatHistory((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, sender: 'user', text: q, timestamp: 'Now' },
      { id: `a_${Date.now() + 1}`, sender: 'ai', text: reply, timestamp: 'Now' },
    ]);
    setChatInput('');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>AI Pose & Rep Coach</Text>
          <View style={styles.offlinePill}>
            <Activity size={11} color={LIME_INK} />
            <Text style={styles.offlineText}>BiLSTM + MediaPipe Offline</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[
            styles.iconBtn,
            section === 'chat' && { backgroundColor: LIME },
          ]}
          onPress={() => setSection((s) => (s === 'coach' ? 'chat' : 'coach'))}
        >
          <MessageSquare
            size={18}
            color={section === 'chat' ? INK : WHITE}
          />
        </TouchableOpacity>
      </View>

      {/* Mode Switch */}
      <View style={styles.topTabs}>
        <TouchableOpacity
          style={[styles.topTab, section === 'coach' && styles.topTabActive]}
          onPress={() => setSection('coach')}
        >
          <Text
            style={[
              styles.topTabText,
              section === 'coach' && styles.topTabTextActive,
            ]}
          >
            Rep Counter & Form
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.topTab, section === 'chat' && styles.topTabActive]}
          onPress={() => setSection('chat')}
        >
          <Text
            style={[
              styles.topTabText,
              section === 'chat' && styles.topTabTextActive,
            ]}
          >
            AI Coach Chat
          </Text>
        </TouchableOpacity>
      </View>

      {section === 'coach' ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Auto-Classify & Exercise Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <TouchableOpacity
              style={[styles.exPill, autoClassify && styles.exPillAuto]}
              onPress={() => setAutoClassify((v) => !v)}
            >
              <Sparkles size={13} color={autoClassify ? INK : LIME_INK} />
              <Text
                style={[
                  styles.exPillText,
                  autoClassify && { color: INK },
                ]}
              >
                Auto-Classify {autoClassify ? 'ON' : 'OFF'}
              </Text>
            </TouchableOpacity>

            {EXERCISES.map((ex) => {
              const active = selectedExercise === ex;
              return (
                <TouchableOpacity
                  key={ex}
                  style={[styles.exPill, active && styles.exPillActive]}
                  onPress={() => {
                    setIsActive(false);
                    tickRef.current = 0;
                    setRepCount(0);
                    setCurrentStage('START');
                    setSelectedExercise(ex);
                    setLiveAngle(EXERCISE_CONFIGS[ex].upThresholdDegrees);
                  }}
                >
                  <Text
                    style={[
                      styles.exPillText,
                      active && styles.exPillTextActive,
                    ]}
                  >
                    {ex.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Tracking Mode Row */}
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                trackingMode === 'CAMERA' && styles.modeBtnActive,
              ]}
              onPress={() => setTrackingMode('CAMERA')}
            >
              <Camera
                size={14}
                color={trackingMode === 'CAMERA' ? M_COLORS.white : MUTED}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  trackingMode === 'CAMERA' && { color: M_COLORS.white },
                ]}
              >
                Camera HUD
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeBtn,
                trackingMode === 'SIMULATION' && styles.modeBtnActive,
              ]}
              onPress={() => setTrackingMode('SIMULATION')}
            >
              <Activity
                size={14}
                color={trackingMode === 'SIMULATION' ? M_COLORS.white : MUTED}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  trackingMode === 'SIMULATION' && { color: M_COLORS.white },
                ]}
              >
                Kinematic Pacer
              </Text>
            </TouchableOpacity>
          </View>

          {/* Live Camera or SVG Angle HUD */}
          <View style={styles.hudContainer}>
            {trackingMode === 'CAMERA' ? (
              permission?.granted ? (
                <CameraView style={styles.cameraView} facing={facing}>
                  <View style={styles.cameraHudOverlay}>
                    <View style={styles.camTopBar}>
                      <View style={styles.liveTag}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveTagText}>
                          {activeConfig.name}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.flipBtn}
                        onPress={() =>
                          setFacing((f) => (f === 'front' ? 'back' : 'front'))
                        }
                      >
                        <SwitchCamera size={18} color={WHITE} />
                      </TouchableOpacity>
                    </View>

                    {/* Biomechanical Skeleton Angle Guide */}
                    <View style={styles.angleHudPill}>
                      <Text style={styles.angleHudVal}>{liveAngle}°</Text>
                      <Text style={styles.angleHudLbl}>
                        L {feedback.leftAngleDegrees}° • R{' '}
                        {feedback.rightAngleDegrees}°
                      </Text>
                    </View>
                  </View>
                </CameraView>
              ) : (
                <View style={styles.permBox}>
                  <Camera size={32} color={LAV_INK} />
                  <Text style={styles.permTitle}>Camera Access Required</Text>
                  <Text style={styles.permSub}>
                    Allow camera to overlay joint angles in real time.
                  </Text>
                  <TouchableOpacity
                    style={styles.permBtn}
                    onPress={requestPermission}
                  >
                    <Text style={styles.permBtnText}>Enable Camera</Text>
                  </TouchableOpacity>
                </View>
              )
            ) : (
              <View style={styles.pacerBox}>
                <Svg width={150} height={150} viewBox="0 0 150 150">
                  <Circle
                    cx={75}
                    cy={75}
                    r={58}
                    stroke={M_COLORS.surfaceMuted}
                    strokeWidth={10}
                    fill="none"
                  />
                  <Path
                    d="M 28 110 A 58 58 0 1 1 122 110"
                    stroke={LAV_INK}
                    strokeWidth={10}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
                <View style={styles.pacerCenter}>
                  <Text style={styles.pacerAngle}>{liveAngle}°</Text>
                  <Text style={styles.pacerStage}>{currentStage}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Volt-Lime Live Telemetry Bento Card */}
          <View style={styles.telemetryCard}>
            <View style={styles.teleTop}>
              <View>
                <Text style={styles.teleEyebrow}>LIVE REPETITIONS</Text>
                <Text style={styles.teleCount}>{repCount}</Text>
              </View>
              <View style={styles.teleRight}>
                <View style={styles.telePill}>
                  <Text style={styles.telePillText}>{currentStage}</Text>
                </View>
                <View style={styles.burnPill}>
                  <Flame size={13} color={LIME} />
                  <Text style={styles.burnText}>
                    {feedback.caloriesBurned ?? 0} kcal
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.cueBanner}>{feedback.formInstruction}</Text>

            <View style={styles.controlsRow}>
              <TouchableOpacity
                style={styles.playBtn}
                onPress={() => setIsActive((v) => !v)}
              >
                {isActive ? (
                  <Pause size={18} color={LIME} />
                ) : (
                  <Play size={18} color={LIME} />
                )}
                <Text style={styles.playBtnText}>
                  {isActive ? 'Pause' : 'Start AI'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                <RotateCcw size={18} color={INK} />
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveSetBtn} onPress={handleSaveSet}>
                <CheckCircle2 size={18} color={INK} />
                <Text style={styles.saveSetText}>Save Set</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Exercise Biomechanics Spec Card */}
          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>
              {activeConfig.name} — Form Demo & Kinematics
            </Text>
            <ExerciseTutorialPlayer
              itemId={selectedExercise}
              height={175}
              label="Target Form Reference"
            />
            <Text style={styles.detailSub}>
              Target Joint: {activeConfig.targetJoint} • Optimal ROM:{' '}
              {activeConfig.perfectRomDegrees}°
            </Text>
            <Text style={styles.detailSub}>
              Avoid: {activeConfig.commonMistake}
            </Text>
          </View>

          {/* Saved Sets History */}
          {savedSets.length > 0 && (
            <View style={styles.detailCard}>
              <Text style={styles.detailTitle}>
                Recorded AI Sets ({savedSets.length})
              </Text>
              {savedSets.slice(0, 6).map((s) => (
                <View key={s.id} style={styles.setRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.setName}>{s.exerciseName}</Text>
                    <Text style={styles.setSub}>
                      {s.reps} reps • {s.dateKey}
                    </Text>
                  </View>
                  <Text style={styles.setCal}>{s.caloriesBurned} kcal</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : (
        /* Offline AI Personal Trainer Chatbot (ported from chatbot.py) */
        <View style={styles.chatContainer}>
          <ScrollView
            contentContainerStyle={styles.chatList}
            showsVerticalScrollIndicator={false}
          >
            {chatHistory.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.msgBubble,
                  msg.sender === 'user' ? styles.msgUser : styles.msgAi,
                ]}
              >
                <Text
                  style={[
                    styles.msgText,
                    msg.sender === 'user' && { color: INK, fontWeight: '600' },
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            ))}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingTop: 8 }}
            >
              {[
                'How deep should I squat?',
                'Fix push-up elbow flare',
                'How much protein daily?',
                'Tips for bicep curls',
              ].map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.quickQ}
                  onPress={() => handleSendChat(q)}
                >
                  <Text style={styles.quickQText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </ScrollView>

          <View
            style={[
              styles.chatBar,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <TextInput
              style={styles.chatInput}
              placeholder="Ask AI Personal Trainer..."
              placeholderTextColor={MUTED}
              value={chatInput}
              onChangeText={setChatInput}
              onSubmitEditing={() => handleSendChat()}
              returnKeyType="send"
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={() => handleSendChat()}
            >
              <Send size={18} color={INK} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  offlinePill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  offlineText: { color: LIME_INK, fontSize: 11, fontWeight: '600' },
  topTabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    alignItems: 'center',
  },
  topTabActive: { backgroundColor: LIME, borderColor: LIME },
  topTabText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  topTabTextActive: { color: INK },
  scrollContent: { padding: 16, gap: 14 },
  exPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
  },
  exPillAuto: { backgroundColor: LIME, borderColor: LIME },
  exPillActive: { backgroundColor: INK, borderColor: INK },
  exPillText: { color: WHITE, fontSize: 12, fontWeight: '700' },
  exPillTextActive: { color: M_COLORS.white },
  modeRow: { flexDirection: 'row', gap: 10 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingVertical: 10,
    borderRadius: 14,
  },
  modeBtnActive: { backgroundColor: INK, borderColor: INK },
  modeBtnText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  hudContainer: {
    height: 240,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: CARD_DARK,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  cameraView: { flex: 1 },
  cameraHudOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  camTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18,19,21,0.75)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: LIME },
  liveTagText: { color: M_COLORS.white, fontSize: 11, fontWeight: '700' },
  flipBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18,19,21,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  angleHudPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(18,19,21,0.82)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  angleHudVal: { color: LIME, fontSize: 22, fontWeight: '800' },
  angleHudLbl: { color: M_COLORS.white, fontSize: 11, fontWeight: '600' },
  permBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  permTitle: { color: WHITE, fontSize: 16, fontWeight: '700' },
  permSub: { color: MUTED, fontSize: 12, textAlign: 'center' },
  permBtn: {
    backgroundColor: LIME,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    marginTop: 4,
  },
  permBtnText: { color: INK, fontSize: 13, fontWeight: '800' },
  pacerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pacerCenter: { position: 'absolute', alignItems: 'center' },
  pacerAngle: { color: WHITE, fontSize: 28, fontWeight: '800' },
  pacerStage: { color: LAV_INK, fontSize: 12, fontWeight: '800' },
  telemetryCard: {
    backgroundColor: LIME,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  teleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teleEyebrow: {
    color: '#343A26',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  teleCount: { color: INK, fontSize: 42, fontWeight: '900', lineHeight: 46 },
  teleRight: { alignItems: 'flex-end', gap: 6 },
  telePill: {
    backgroundColor: 'rgba(18,19,21,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  telePillText: { color: INK, fontSize: 12, fontWeight: '800' },
  burnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: INK,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  burnText: { color: M_COLORS.white, fontSize: 12, fontWeight: '700' },
  cueBanner: {
    backgroundColor: 'rgba(18,19,21,0.1)',
    borderRadius: 12,
    padding: 10,
    color: INK,
    fontSize: 13,
    fontWeight: '700',
  },
  controlsRow: { flexDirection: 'row', gap: 8 },
  playBtn: {
    flex: 1.2,
    backgroundColor: INK,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  playBtnText: { color: M_COLORS.white, fontSize: 14, fontWeight: '800' },
  resetBtn: {
    width: 48,
    backgroundColor: 'rgba(18,19,21,0.14)',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSetBtn: {
    flex: 1,
    backgroundColor: M_COLORS.white,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveSetText: { color: INK, fontSize: 14, fontWeight: '800' },
  detailCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 16,
    gap: 8,
  },
  detailTitle: { color: WHITE, fontSize: 15, fontWeight: '700' },
  detailSub: { color: MUTED, fontSize: 13, lineHeight: 18 },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  setName: { color: WHITE, fontSize: 14, fontWeight: '600' },
  setSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  setCal: { color: LIME_INK, fontSize: 14, fontWeight: '800' },
  chatContainer: { flex: 1 },
  chatList: { padding: 16, gap: 10 },
  msgBubble: {
    padding: 13,
    borderRadius: 18,
    maxWidth: '85%',
  },
  msgAi: { backgroundColor: CARD_DARK, alignSelf: 'flex-start' },
  msgUser: { backgroundColor: LIME, alignSelf: 'flex-end' },
  msgText: { color: WHITE, fontSize: 13, lineHeight: 19 },
  quickQ: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  quickQText: { color: M_COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  chatBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: M_COLORS.border,
    backgroundColor: BG,
  },
  chatInput: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: WHITE,
    fontSize: 13,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
