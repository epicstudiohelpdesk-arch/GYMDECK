/**
 * GymDeck Member Mobile - Private Transformation Timeline
 * Uses TransformationMediaService to persist captured/picked photos cleanly
 * inside app document storage (`Paths.document/transformation`).
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ImagePlus,
  Lock,
  Trash2,
} from 'lucide-react-native';
import {
  TransformationMediaService,
  type TransformationMediaRecord,
} from '../../src/services/media/TransformationMediaService';

import { M_COLORS, M_RADII } from '../../src/theme/memberTheme';

const BG = M_COLORS.bg;
const CARD = M_COLORS.surface;
const BORDER = M_COLORS.border;
const LIME = M_COLORS.lime;
const WHITE = M_COLORS.text;
const MUTED = M_COLORS.textSecondary;

export default function TransformationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [photos, setPhotos] = useState<TransformationMediaRecord[]>(() =>
    TransformationMediaService.listPhotos()
  );

  const addPhoto = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission Needed',
        'Enable camera or photo access in Settings to save private progress photos.'
      );
      return;
    }

    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.9, exif: true })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.9, exif: true });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    try {
      await TransformationMediaService.persistAsset(res.assets[0]);
      setPhotos(TransformationMediaService.listPhotos());
    } catch (err) {
      Alert.alert(
        'Storage Error',
        err instanceof Error ? err.message : 'Unable to persist selected image.'
      );
    }
  };

  const handleDelete = (id: string) => {
    setPhotos(TransformationMediaService.deletePhoto(id));
  };

  const validPhotos = photos.filter((p) => !p.isMissing);
  const oldest = validPhotos[validPhotos.length - 1];
  const latest = validPhotos[0];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronLeft size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.tag}>PROGRESS</Text>
          <Text style={styles.headerTitle}>Transformation Timeline</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.privacyBanner}>
          <Lock size={15} color={M_COLORS.limeInk} />
          <Text style={styles.privacyText}>
            Stored privately inside app documents. Never uploaded or shared without explicit consent.
          </Text>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => addPhoto(true)}>
            <Camera size={17} color={M_COLORS.darkInk} />
            <Text style={styles.primaryBtnText}>Capture</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => addPhoto(false)}>
            <ImagePlus size={17} color={M_COLORS.darkInk} />
            <Text style={styles.secondaryBtnText}>Upload</Text>
          </TouchableOpacity>
        </View>

        {validPhotos.length >= 2 && oldest && latest && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Before & After Comparison</Text>
            <View style={styles.compareRow}>
              <View style={styles.compareCol}>
                <Image source={{ uri: oldest.uri }} style={styles.compareImg} />
                <Text style={styles.compareLbl}>Before · {oldest.date}</Text>
              </View>
              <View style={styles.compareCol}>
                <Image source={{ uri: latest.uri }} style={styles.compareImg} />
                <Text style={styles.compareLbl}>Latest · {latest.date}</Text>
              </View>
            </View>
          </View>
        )}

        {photos.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No Progress Photos Yet</Text>
            <Text style={styles.emptySub}>
              Capture or upload your first check-in photo using consistent lighting and framing.
            </Text>
          </View>
        ) : (
          photos.map((p) => (
            <View key={p.id} style={styles.photoCard}>
              {p.isMissing ? (
                <View style={styles.missingBox}>
                  <AlertTriangle size={20} color="#F59E0B" />
                  <Text style={styles.missingText}>
                    Local image file unavailable on disk
                  </Text>
                </View>
              ) : (
                <Image source={{ uri: p.uri }} style={styles.timelineImg} />
              )}
              <View style={styles.photoMeta}>
                <View>
                  <Text style={styles.photoTitle}>{p.milestone}</Text>
                  <Text style={styles.photoDate}>{p.date}</Text>
                </View>
                <TouchableOpacity onPress={() => handleDelete(p.id)}>
                  <Trash2 size={18} color={MUTED} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CARD,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  tag: { color: M_COLORS.limeInk, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: WHITE, fontSize: 16, fontWeight: '800' },
  scroll: { padding: 16, gap: 12 },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: M_COLORS.bone,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: M_COLORS.boneBorder,
  },
  privacyText: { flex: 1, color: M_COLORS.boneInk, fontSize: 12, fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: LIME,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: M_COLORS.darkInk, fontSize: 14, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: M_COLORS.lavender,
    borderRadius: M_RADII.pill,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: M_COLORS.darkInk, fontSize: 14, fontWeight: '800' },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 10,
  },
  cardTitle: { color: WHITE, fontSize: 14.5, fontWeight: '800' },
  emptySub: { color: MUTED, fontSize: 12.5, lineHeight: 18 },
  compareRow: { flexDirection: 'row', gap: 10 },
  compareCol: { flex: 1, gap: 6 },
  compareImg: { width: '100%', height: 190, borderRadius: 12, backgroundColor: BG },
  compareLbl: { color: MUTED, fontSize: 11.5, textAlign: 'center', fontWeight: '700' },
  photoCard: {
    backgroundColor: CARD,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: BORDER,
  },
  timelineImg: { width: '100%', height: 260, backgroundColor: BG },
  missingBox: {
    height: 160,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  missingText: { color: '#F59E0B', fontSize: 12.5, fontWeight: '700' },
  photoMeta: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoTitle: { color: WHITE, fontSize: 14, fontWeight: '700' },
  photoDate: { color: MUTED, fontSize: 12, marginTop: 2 },
});
