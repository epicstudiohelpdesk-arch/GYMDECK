/**
 * GymDeck Member Mobile - Gym Machine Classifier & Video Tutorial Screen
 * Ported from GYMDECK_AI_ML_MODEL/Gym-Machines-Classifier-main
 * Styled in Obsidian Charcoal (#121315) + Volt-Lime (#D5EC60) + Soft Lavender (#C7B8FA) Bento UI
 */

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Image,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  ChevronLeft,
  Camera,
  Image as ImageIcon,
  Search,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  X,
  Dumbbell,
} from 'lucide-react-native';
import { ExerciseTutorialPlayer } from '../../src/components/ai/ExerciseTutorialPlayer';
import { getTutorialFrames } from '../../src/services/ai/tutorialFrames';
import {
  GymMachineService,
  GYM_EQUIPMENT_CATALOG,
} from '../../src/services/ai/gymMachineService';
import { ExerciseDbService } from '../../src/services/ai/exerciseDbService';
import {
  GymMachineCategory,
  MachinePredictionResult,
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

const VISUAL_CUES = [
  'Lat Pulldown',
  'Cable Crossover',
  'Leg Press',
  'Pec Deck',
  'Barbell',
  'Dumbbell',
  'Kettlebell',
];

export default function AiEquipmentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<
    'All' | 'Machine' | 'Free Weight' | 'Cable'
  >('All');
  const [visualCue, setVisualCue] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [predictionResult, setPredictionResult] =
    useState<MachinePredictionResult | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<GymMachineCategory>(
    GYM_EQUIPMENT_CATALOG[4]
  );

  const [permission, requestPermission] = useCameraPermissions();
  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState(false);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const filteredMachines = GymMachineService.searchMachines(
    searchQuery,
    selectedFilter
  );

  const handleClassify = async (photoUri?: string, cueOverride?: string) => {
    setIsScanning(true);
    if (photoUri) setCapturedPhotoUri(photoUri);

    try {
      const result = await GymMachineService.classifyMachineFromImage(
        photoUri || capturedPhotoUri || 'simulated_frame',
        cueOverride ?? visualCue
      );
      setPredictionResult(result);
      setSelectedMachine(result.predictedMachine);
    } catch {
      Alert.alert('Scan Failed', 'Could not classify equipment. Try again.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleOpenCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert(
          'Camera Permission Needed',
          'Enable camera access in Settings to scan gym machines.'
        );
        return;
      }
    }
    setIsLiveCameraOpen(true);
  };

  const handleSnapLiveCamera = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      setIsLiveCameraOpen(false);
      if (photo?.uri) {
        await handleClassify(photo.uri);
      }
    } catch {
      setIsLiveCameraOpen(false);
      await handleClassify();
    }
  };

  const handleUploadGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await handleClassify(res.assets[0].uri);
    }
  };

  const relatedExercises = (selectedMachine.relatedExerciseIds || [])
    .map((id) => ExerciseDbService.getExerciseById(id))
    .filter(Boolean);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={22} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Machine Classifier AI</Text>
          <View style={styles.offlinePill}>
            <Sparkles size={11} color={LIME_INK} />
            <Text style={styles.offlineText}>16-Class Offline CNN</Text>
          </View>
        </View>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Camera + Gallery Action Cards */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: LIME }]}
            onPress={handleOpenCamera}
            activeOpacity={0.82}
          >
            <View style={[styles.actionIcon, { backgroundColor: INK }]}>
              <Camera size={22} color={LIME} />
            </View>
            <Text style={[styles.actionTitle, { color: INK }]}>Scan Camera</Text>
            <Text style={[styles.actionSub, { color: '#343A26' }]}>
              Live Viewfinder
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: M_COLORS.lavender }]}
            onPress={handleUploadGallery}
            activeOpacity={0.82}
          >
            <View style={[styles.actionIcon, { backgroundColor: M_COLORS.white }]}>
              <ImageIcon size={22} color={M_COLORS.darkInk} />
            </View>
            <Text style={[styles.actionTitle, { color: M_COLORS.darkInk }]}>Upload Photo</Text>
            <Text style={[styles.actionSub, { color: '#3F3859' }]}>
              From Library
            </Text>
          </TouchableOpacity>
        </View>

        {/* Visual Cue / Machine Classifier Helper */}
        <View style={styles.cueCard}>
          <Text style={styles.cueTitle}>Visual Cue / Machine Type (Optional)</Text>
          <View style={styles.cueRow}>
            <TextInput
              style={styles.cueInput}
              placeholder="e.g. Overhead bar, Leg sled, Pec deck..."
              placeholderTextColor={MUTED}
              value={visualCue}
              onChangeText={setVisualCue}
              returnKeyType="search"
              onSubmitEditing={() => handleClassify()}
            />
            <TouchableOpacity
              style={styles.classifyBtn}
              onPress={() => handleClassify()}
            >
              <Text style={styles.classifyBtnText}>Identify</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {VISUAL_CUES.map((cue) => (
              <TouchableOpacity
                key={cue}
                style={styles.cueChip}
                onPress={() => {
                  setVisualCue(cue);
                  handleClassify(capturedPhotoUri || undefined, cue);
                }}
              >
                <Text style={styles.cueChipText}>{cue}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {capturedPhotoUri && (
          <View style={styles.previewWrap}>
            <Image source={{ uri: capturedPhotoUri }} style={styles.previewImg} />
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => setCapturedPhotoUri(null)}
            >
              <X size={15} color={WHITE} />
            </TouchableOpacity>
          </View>
        )}

        {isScanning && (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={LAV_INK} />
            <Text style={styles.loadingText}>
              Running EfficientNet-B0 class probabilities...
            </Text>
          </View>
        )}

        {/* Top-3 Prediction Banner */}
        {predictionResult && !isScanning && (
          <View style={styles.predCard}>
            <View style={styles.predTop}>
              <View style={styles.predBadge}>
                <CheckCircle2 size={14} color={LIME} />
                <Text style={styles.predBadgeText}>
                  {predictionResult.confidence}% Match
                </Text>
              </View>
              <Text style={styles.predCanon}>
                {predictionResult.predictedMachine.canonicalKey}
              </Text>
            </View>
            <Text style={styles.predName}>
              {predictionResult.predictedMachine.name}
            </Text>
            {predictionResult.alternativeMatches &&
              predictionResult.alternativeMatches.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, marginTop: 8 }}
                >
                  {predictionResult.alternativeMatches.map((alt) => (
                    <TouchableOpacity
                      key={alt.id}
                      style={styles.altChip}
                      onPress={() => {
                        const found = GymMachineService.getMachineById(alt.id);
                        if (found) setSelectedMachine(found);
                      }}
                    >
                      <Text style={styles.altChipText}>
                        {alt.name} ({alt.confidence}%)
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
          </View>
        )}

        {/* Selected Machine Detail Card */}
        <View style={styles.detailCard}>
          <View style={styles.detailTopRow}>
            <View style={styles.typePill}>
              <Text style={styles.typePillText}>
                {selectedMachine.equipmentType}
              </Text>
            </View>
            <Text style={styles.targetText}>
              {selectedMachine.targetMuscle}
            </Text>
          </View>

          <Text style={styles.machineTitle}>{selectedMachine.name}</Text>
          <Text style={styles.machineDesc}>{selectedMachine.description}</Text>

          <ExerciseTutorialPlayer
            itemId={selectedMachine.id}
            height={210}
            label="Offline Machine Tutorial"
          />

          <Text style={styles.subHeading}>Setup & Form Steps</Text>
          {selectedMachine.instructions.map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Text style={styles.stepNum}>{i + 1}.</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}

          <View style={styles.safetyBox}>
            <ShieldAlert size={16} color="#F59E0B" />
            <Text style={styles.safetyText}>
              {selectedMachine.safetyTips.join(' ')}
            </Text>
          </View>

          {relatedExercises.length > 0 && (
            <View style={{ gap: 8, marginTop: 4 }}>
              <Text style={styles.subHeading}>Related ExerciseDB Lifts</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {relatedExercises.map((ex) => (
                  <TouchableOpacity
                    key={ex!.id}
                    style={styles.exChip}
                    onPress={() => router.push('/details/exercise-library' as any)}
                  >
                    <Dumbbell size={13} color={LAV_INK} />
                    <Text style={styles.exChipText}>{ex!.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* All 16 Equipment Catalog */}
        <View style={styles.catalogCard}>
          <Text style={styles.detailTitle}>
            16-Equipment Catalog ({filteredMachines.length})
          </Text>
          <View style={styles.searchBar}>
            <Search size={16} color={MUTED} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search machine or muscle..."
              placeholderTextColor={MUTED}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {(['All', 'Machine', 'Cable', 'Free Weight'] as const).map((f) => {
              const active = selectedFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setSelectedFilter(f)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {f}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {filteredMachines.map((m) => {
            const active = selectedMachine.id === m.id;
            const thumb = getTutorialFrames(m.id)?.[0];
            return (
              <TouchableOpacity
                key={m.id}
                style={[styles.listRow, active && styles.listRowActive]}
                onPress={() => setSelectedMachine(m)}
              >
                {thumb && (
                  <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: M_COLORS.offWhite, padding: 4, marginRight: 10, alignItems: 'center', justifyContent: 'center' }}>
                    <Image
                      source={thumb}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="contain"
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.listName}>{m.name}</Text>
                  <Text style={styles.listSub}>
                    {m.equipmentType} • {m.targetMuscle}
                  </Text>
                </View>
                <View
                  style={[
                    styles.selectBadge,
                    active && { backgroundColor: LIME },
                  ]}
                >
                  <Text
                    style={[
                      styles.selectBadgeText,
                      active && { color: INK },
                    ]}
                  >
                    {active ? 'Viewing' : 'Inspect'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Live Camera Scanner Modal */}
      <Modal
        visible={isLiveCameraOpen}
        animationType="slide"
        onRequestClose={() => setIsLiveCameraOpen(false)}
      >
        <View style={[styles.camRoot, { paddingTop: insets.top }]}>
          <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back">
            <View style={styles.camOverlay}>
              <TouchableOpacity
                style={styles.camCloseBtn}
                onPress={() => setIsLiveCameraOpen(false)}
              >
                <X size={22} color={WHITE} />
              </TouchableOpacity>
              <View style={styles.camFrame} />
              <TouchableOpacity
                style={styles.camShutter}
                onPress={handleSnapLiveCamera}
              >
                <Camera size={26} color={INK} />
              </TouchableOpacity>
            </View>
          </CameraView>
        </View>
      </Modal>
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
  iconBtnPlaceholder: { width: 40, height: 40 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { color: WHITE, fontSize: 17, fontWeight: '700' },
  offlinePill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  offlineText: { color: LIME_INK, fontSize: 11, fontWeight: '600' },
  scrollContent: { padding: 16, gap: 14 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionCard: { flex: 1, borderRadius: 22, padding: 16, gap: 8 },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 15, fontWeight: '800' },
  actionSub: { fontSize: 12, fontWeight: '600' },
  cueCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  cueTitle: { color: WHITE, fontSize: 13, fontWeight: '700' },
  cueRow: { flexDirection: 'row', gap: 8 },
  cueInput: {
    flex: 1,
    backgroundColor: M_COLORS.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: WHITE,
    fontSize: 13,
  },
  classifyBtn: {
    backgroundColor: LIME,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
  },
  classifyBtnText: { color: INK, fontSize: 13, fontWeight: '800' },
  cueChip: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  cueChipText: { color: M_COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  previewWrap: {
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImg: { width: '100%', height: 170, resizeMode: 'cover' },
  clearBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: { color: WHITE, fontSize: 13, fontWeight: '600' },
  predCard: {
    backgroundColor: LIME,
    borderRadius: 22,
    padding: 16,
    gap: 6,
  },
  predTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  predBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: INK,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  predBadgeText: { color: LIME, fontSize: 12, fontWeight: '800' },
  predCanon: { color: '#343A26', fontSize: 11, fontWeight: '700' },
  predName: { color: INK, fontSize: 19, fontWeight: '800' },
  altChip: {
    backgroundColor: 'rgba(18,19,21,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  altChipText: { color: INK, fontSize: 11, fontWeight: '700' },
  detailCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  detailTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typePill: {
    backgroundColor: M_COLORS.lavenderSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
  },
  typePillText: { color: LAV_INK, fontSize: 11, fontWeight: '800' },
  targetText: { color: MUTED, fontSize: 12, fontWeight: '600' },
  machineTitle: { color: WHITE, fontSize: 18, fontWeight: '800' },
  machineDesc: { color: M_COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  videoBtn: {
    backgroundColor: LIME,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 4,
  },
  videoBtnText: { color: INK, fontSize: 14, fontWeight: '800' },
  subHeading: { color: WHITE, fontSize: 13, fontWeight: '700', marginTop: 4 },
  stepRow: { flexDirection: 'row', gap: 8 },
  stepNum: { color: LIME_INK, fontSize: 13, fontWeight: '800' },
  stepText: { flex: 1, color: M_COLORS.textSecondary, fontSize: 13, lineHeight: 18 },
  safetyBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    padding: 12,
    borderRadius: 14,
    alignItems: 'flex-start',
  },
  safetyText: { flex: 1, color: M_COLORS.warning, fontSize: 12, lineHeight: 17 },
  exChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
  },
  exChipText: { color: WHITE, fontSize: 12, fontWeight: '600' },
  catalogCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: M_COLORS.border,
  },
  detailTitle: { color: WHITE, fontSize: 15, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: M_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: M_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, color: WHITE, fontSize: 13 },
  filterPill: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
  },
  filterPillActive: { backgroundColor: LIME },
  filterText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: INK },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: M_COLORS.border,
  },
  listRowActive: { backgroundColor: M_COLORS.limeSoft, borderRadius: 12, paddingHorizontal: 8 },
  listName: { color: WHITE, fontSize: 14, fontWeight: '700' },
  listSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  selectBadge: {
    backgroundColor: M_COLORS.surfaceElevated,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  selectBadgeText: { color: WHITE, fontSize: 11, fontWeight: '700' },
  camRoot: { flex: 1, backgroundColor: '#000' },
  camOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
  },
  camCloseBtn: {
    alignSelf: 'flex-end',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camFrame: {
    width: '85%',
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: LIME,
    borderRadius: 24,
  },
  camShutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
