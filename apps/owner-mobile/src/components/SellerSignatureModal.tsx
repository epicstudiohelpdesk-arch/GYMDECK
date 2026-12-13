/**
 * GymDeck Seller e-Signature Field & Bottom-Sheet Modal
 * Matches the Select Business Categories bottom-sheet aesthetics and renders
 * both Draw (SVG stroke pad) and Create (handwritten signature font) modes.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Fingerprint, X } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';

const BRAND_ORANGE = '#F4511E';

const SIGNATURE_FONT_FAMILY = 'Autography';

export interface SellerSignatureData {
  mode: 'draw' | 'create';
  typedName?: string;
  paths?: string[];
  signedAt?: string;
}

export const SignaturePreviewField: React.FC<{
  isDark: boolean;
  signature: SellerSignatureData | null;
  onOpenModal: () => void;
}> = ({ isDark, signature, onOpenModal }) => {
  const [fontLoaded] = useFonts({
    Autography: require('../../assets/fonts/Autography-DOLnW.otf'),
  });
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const border = isDark ? '#272E40' : '#CBD5E1';

  return (
    <View style={styles.fieldOuter}>
      <View style={styles.previewHeader}>
        <Fingerprint size={18} color={ink} strokeWidth={2} />
        <Text style={[styles.previewTitle, { color: ink }]}>Your Signature</Text>
        <Text style={{ color: muted, fontSize: 12 }}>•</Text>
        <TouchableOpacity
          onPress={onOpenModal}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.editLink}>{signature ? 'Edit' : 'Add Signature'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={onOpenModal}
        activeOpacity={0.85}
        style={[
          styles.previewCard,
          {
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            borderColor: border,
          },
        ]}
      >
        <Text
          pointerEvents="none"
          style={[
            styles.watermarkText,
            { color: isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.12)' },
          ]}
        >
          For GymDeck Use
        </Text>

        {signature?.mode === 'draw' && signature.paths && signature.paths.length > 0 ? (
          <Svg width="100%" height={60} viewBox="0 0 300 120" preserveAspectRatio="xMidYMid meet">
            {signature.paths.map((d, idx) => (
              <Path
                key={idx}
                d={d}
                stroke={ink}
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
          </Svg>
        ) : signature?.mode === 'create' && signature.typedName ? (
          <Text
            style={[
              styles.typedPreviewText,
              { color: ink, fontFamily: fontLoaded ? SIGNATURE_FONT_FAMILY : undefined },
            ]}
            numberOfLines={1}
          >
            {signature.typedName}
          </Text>
        ) : (
          <View style={{ alignItems: 'center', justifyContent: 'center', height: 54 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: muted }}>
              Tap to Draw or Create your e-Signature
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

export const SellerSignatureModal: React.FC<{
  visible: boolean;
  isDark: boolean;
  initialSignature: SellerSignatureData | null;
  defaultName?: string;
  onClose: () => void;
  onSave: (sig: SellerSignatureData) => void;
}> = ({ visible, isDark, initialSignature, defaultName = '', onClose, onSave }) => {
  const insets = useSafeAreaInsets();
  const [rendered, setRendered] = useState(visible);
  const [tab, setTab] = useState<'draw' | 'create'>(initialSignature?.mode || 'draw');
  const [paths, setPaths] = useState<string[]>(initialSignature?.paths || []);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [typedName, setTypedName] = useState<string>(initialSignature?.typedName || defaultName);

  const backdropAnim = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(480)).current;
  const activePathRef = useRef<string>('');

  useEffect(() => {
    if (visible) {
      setTab(initialSignature?.mode || 'draw');
      setPaths(initialSignature?.paths || []);
      setCurrentPath('');
      activePathRef.current = '';
      setTypedName(initialSignature?.typedName || defaultName || '');
      backdropAnim.setValue(0);
      translateY.setValue(480);
      setRendered(true);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 1, duration: 210, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, damping: 24, stiffness: 240, useNativeDriver: true }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 0, duration: 170, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 480, duration: 180, useNativeDriver: true }),
      ]).start(() => setRendered(false));
    }
  }, [visible, initialSignature, defaultName]);

  const animateClose = () => {
    Animated.parallel([
      Animated.timing(backdropAnim, { toValue: 0, duration: 170, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 480, duration: 180, useNativeDriver: true }),
    ]).start(() => {
      setRendered(false);
      onClose();
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const start = `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          activePathRef.current = start;
          setCurrentPath(start);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const next = `${activePathRef.current} L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          activePathRef.current = next;
          setCurrentPath(next);
        },
        onPanResponderRelease: () => {
          if (activePathRef.current) {
            const finished = activePathRef.current;
            setPaths((prev) => [...prev, finished]);
            activePathRef.current = '';
            setCurrentPath('');
          }
        },
      }),
    []
  );

  if (!rendered) return null;

  const ink = isDark ? '#FFFFFF' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const divider = isDark ? '#1E293B' : '#F1F5F9';

  const canSave = tab === 'draw' ? paths.length > 0 : typedName.trim().length >= 2;

  const handleConfirm = () => {
    if (!canSave) return;
    if (tab === 'draw') {
      onSave({
        mode: 'draw',
        paths,
        signedAt: new Date().toISOString(),
      });
    } else {
      onSave({
        mode: 'create',
        typedName: typedName.trim(),
        signedAt: new Date().toISOString(),
      });
    }
    animateClose();
  };

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={animateClose}>
      <View style={styles.modalRoot}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: backdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
          ]}
        >
          <TouchableWithoutFeedback onPress={animateClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View style={[styles.sheetContainer, { transform: [{ translateY }] }]}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            <View style={styles.dragHandleBar}>
              <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
            </View>

            <View
              style={[
                styles.headerRow,
                { borderBottomColor: divider, borderBottomWidth: 1, paddingBottom: 12 },
              ]}
            >
              <View>
                <Text style={[styles.kicker, { color: muted }]}>SELLER AUTHORISATION</Text>
                <Text style={[styles.title, { color: isDark ? '#FFFFFF' : '#000000' }]}>
                  Add Your e-Signature
                </Text>
              </View>
              <TouchableOpacity
                onPress={animateClose}
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            {/* Draw / Create Tabs */}
            <View style={[styles.tabBar, { borderBottomColor: divider }]}>
              {(['draw', 'create'] as const).map((t) => {
                const active = tab === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setTab(t)}
                    activeOpacity={0.8}
                    style={[
                      styles.tabBtn,
                      active && { borderBottomWidth: 2.5, borderBottomColor: BRAND_ORANGE },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '800',
                        color: active ? BRAND_ORANGE : muted,
                      }}
                    >
                      {t === 'draw' ? 'Draw' : 'Create'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {tab === 'draw' ? (
              <View style={{ paddingVertical: 14 }}>
                <View
                  style={[
                    styles.drawBox,
                    {
                      borderColor: isDark ? '#334155' : '#CBD5E1',
                      backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
                    },
                  ]}
                >
                  <TouchableOpacity
                    onPress={() => {
                      setPaths([]);
                      setCurrentPath('');
                      activePathRef.current = '';
                    }}
                    style={styles.clearLinkWrap}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: BRAND_ORANGE }}>Clear</Text>
                  </TouchableOpacity>

                  <View style={styles.padSurface} {...panResponder.panHandlers}>
                    <Svg width="100%" height="100%">
                      {paths.map((d, idx) => (
                        <Path
                          key={idx}
                          d={d}
                          stroke={ink}
                          strokeWidth={2.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      ))}
                      {currentPath ? (
                        <Path
                          d={currentPath}
                          stroke={ink}
                          strokeWidth={2.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      ) : null}
                    </Svg>
                  </View>

                  <View pointerEvents="none" style={styles.baselineWrap}>
                    <Text style={{ fontSize: 13, color: muted, marginBottom: 4 }}>×</Text>
                    <View style={{ height: 1, backgroundColor: isDark ? '#334155' : '#CBD5E1' }} />
                    <Text style={{ fontSize: 12, color: muted, textAlign: 'center', marginTop: 6 }}>
                      Draw Signature
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <View style={{ paddingVertical: 16, gap: 16 }}>
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: muted }}>
                    Enter your name to create a signature <Text style={{ color: '#EF4444' }}>*</Text>
                  </Text>
                  <TextInput
                    value={typedName}
                    onChangeText={setTypedName}
                    placeholder="e.g., Subham Das"
                    placeholderTextColor={muted}
                    autoCapitalize="words"
                    style={[
                      styles.createInput,
                      {
                        color: ink,
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        backgroundColor: isDark ? '#0B0F19' : '#F8FAFC',
                      },
                    ]}
                  />
                </View>

                <View
                  style={[
                    styles.createdPreviewBox,
                    {
                      borderColor: isDark ? '#334155' : '#CBD5E1',
                      backgroundColor: isDark ? '#0B0F19' : '#FFFFFF',
                    },
                  ]}
                >
                  <Text style={[styles.typedPreviewText, { color: ink }]} numberOfLines={1}>
                    {typedName.trim() || 'Your Signature'}
                  </Text>
                </View>
              </View>
            )}

            <View style={[styles.footerWrap, { borderTopColor: divider }]}>
              <Text style={{ fontSize: 11.5, lineHeight: 16.5, color: muted }}>
                By clicking on "Add", I understand that this is my electronic signature and is valid when used by me or my agent.
              </Text>
              <View style={styles.footerBtns}>
                <TouchableOpacity
                  onPress={animateClose}
                  activeOpacity={0.75}
                  style={[
                    styles.cancelBtn,
                    { borderColor: isDark ? '#334155' : '#E2E8F0' },
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: muted }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleConfirm}
                  disabled={!canSave}
                  activeOpacity={0.85}
                  style={[
                    styles.addBtn,
                    { backgroundColor: BRAND_ORANGE, opacity: canSave ? 1 : 0.45 },
                  ]}
                >
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>Add Signature</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fieldOuter: {
    gap: 10,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  editLink: {
    fontSize: 13,
    fontWeight: '700',
    color: BRAND_ORANGE,
  },
  previewCard: {
    width: '100%',
    maxWidth: 290,
    minHeight: 74,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  watermarkText: {
    position: 'absolute',
    fontSize: 20,
    fontWeight: '800',
    transform: [{ rotate: '-10deg' }],
    letterSpacing: 0.4,
  },
  typedPreviewText: {
    fontSize: 38,
    lineHeight: 48,
    fontFamily: SIGNATURE_FONT_FAMILY,
    fontWeight: '400',
    letterSpacing: 0.4,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  dragHandleBar: {
    alignItems: 'center',
    marginBottom: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    gap: 22,
    borderBottomWidth: 1,
  },
  tabBtn: {
    paddingVertical: 9,
  },
  drawBox: {
    height: 190,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  clearLinkWrap: {
    position: 'absolute',
    top: 10,
    right: 12,
    zIndex: 10,
  },
  padSurface: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 5,
  },
  baselineWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
  },
  createInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  createdPreviewBox: {
    alignSelf: 'flex-start',
    minWidth: 230,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  footerWrap: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 12,
  },
  footerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cancelBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flex: 1,
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
