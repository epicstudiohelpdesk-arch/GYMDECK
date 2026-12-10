/**
 * GymDeck Member Mobile - Gym Affiliation QR Scanner Modal
 *
 * Matches the Owner Mobile QrScannerModal design:
 * - Full-bleed back-camera scanner (`CameraView` as background sibling)
 * - Precision rounded-cutout SVG scrim + sculpted top notch bar
 * - GPU-animated laser sweep + breathing corner brackets
 * - Torch toggle, 1x/2x zoom, and From Photos QR decoding
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  Camera,
  Image as ImageIcon,
  QrCode,
  ShieldCheck,
  X,
  Zap,
  ZapOff,
  ZoomIn,
} from 'lucide-react-native';

export interface GymQrScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onCodeScanned: (gymCode: string) => void;
}

function extractGymCodeFromQr(rawData: string): string | null {
  const trimmed = String(rawData || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed.gymCode === 'string' && parsed.gymCode.trim()) {
      return parsed.gymCode.trim().toUpperCase();
    }
  } catch {
    // Not JSON; try URL query param or plain code
  }
  const paramMatch = trimmed.match(/[?&](?:gymCode|code)=([A-Za-z0-9_-]+)/i);
  if (paramMatch?.[1]) {
    return paramMatch[1].toUpperCase();
  }
  if (/^[A-Za-z0-9_-]{3,24}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return null;
}

function buildCutoutScrimPath(
  width: number,
  height: number,
  boxSize: number,
  boxTop: number,
  radius: number,
): string {
  const x = (width - boxSize) / 2;
  const y = boxTop;
  const r = radius;
  const right = x + boxSize;
  const bottom = y + boxSize;

  const outer = `M 0,0 H ${width} V ${height} H 0 Z`;
  const inner = [
    `M ${x + r},${y}`,
    `H ${right - r}`,
    `A ${r},${r} 0 0 1 ${right},${y + r}`,
    `V ${bottom - r}`,
    `A ${r},${r} 0 0 1 ${right - r},${bottom}`,
    `H ${x + r}`,
    `A ${r},${r} 0 0 1 ${x},${bottom - r}`,
    `V ${y + r}`,
    `A ${r},${r} 0 0 1 ${x + r},${y}`,
    'Z',
  ].join(' ');

  return `${outer} ${inner}`;
}

export const GymQrScannerModal: React.FC<GymQrScannerModalProps> = ({
  visible,
  onClose,
  onCodeScanned,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const scanBoxSize = Math.min(Math.round(screenWidth * 0.68), 276);
  const scanBoxTop = Math.round((screenHeight - scanBoxSize) / 2) - 24;

  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [capturedCode, setCapturedCode] = useState<string | null>(null);

  const scanBeamY = useRef(new Animated.Value(0)).current;
  const reticleScale = useRef(new Animated.Value(1)).current;
  const permRingScale = useRef(new Animated.Value(0.95)).current;

  const scrimPath = useMemo(
    () => buildCutoutScrimPath(screenWidth, screenHeight, scanBoxSize, scanBoxTop, 24),
    [screenWidth, screenHeight, scanBoxSize, scanBoxTop],
  );

  useEffect(() => {
    if (!visible) return;
    setCapturedCode(null);
    setIsProcessing(false);
    setTorchEnabled(false);
    setZoomActive(false);
    setIsScanningPhoto(false);
  }, [visible]);

  useEffect(() => {
    if (visible && permission && !permission.granted && permission.canAskAgain) {
      void requestPermission();
    }
  }, [visible, permission, requestPermission]);

  useEffect(() => {
    if (!visible || !permission?.granted || capturedCode) {
      scanBeamY.setValue(0);
      return;
    }

    const beamInset = 12;
    const beamHeight = 24.2;
    const sweepTravel = Math.max(scanBoxSize - beamInset * 2 - beamHeight, 120);

    const beamLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanBeamY, {
          toValue: sweepTravel,
          duration: 1850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(scanBeamY, {
          toValue: 0,
          duration: 1850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(reticleScale, {
          toValue: 1.018,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(reticleScale, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    beamLoop.start();
    breatheLoop.start();

    return () => {
      beamLoop.stop();
      breatheLoop.stop();
    };
  }, [visible, permission?.granted, capturedCode, scanBoxSize, scanBeamY, reticleScale]);

  useEffect(() => {
    if (!visible || permission?.granted) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(permRingScale, {
          toValue: 1.08,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(permRingScale, {
          toValue: 0.95,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, permission?.granted, permRingScale]);

  const handleBarcodeScanned = useCallback(
    (result: { type: string; data: string }) => {
      if (isProcessing || !visible || !result?.data) return;
      const extracted = extractGymCodeFromQr(result.data);
      if (!extracted) return;

      setIsProcessing(true);
      setTorchEnabled(false);
      setCapturedCode(extracted);
      setTimeout(() => {
        onCodeScanned(extracted);
        onClose();
      }, 260);
    },
    [isProcessing, visible, onCodeScanned, onClose],
  );

  const handleScanFromPhotos = useCallback(async () => {
    if (isScanningPhoto) return;
    setIsScanningPhoto(true);
    try {
      const pickerRes = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (pickerRes.canceled || !pickerRes.assets?.[0]?.uri) {
        return;
      }
      const detected = await scanFromURLAsync(pickerRes.assets[0].uri, ['qr']);
      if (detected.length > 0 && detected[0]?.data) {
        const extracted = extractGymCodeFromQr(detected[0].data);
        if (extracted) {
          onCodeScanned(extracted);
          onClose();
          return;
        }
      }
      Alert.alert('No Gym QR Found', 'Could not detect a valid GymDeck onboarding QR code in that image.');
    } catch {
      Alert.alert('Scan Error', 'Unable to read QR code from the selected photo.');
    } finally {
      setIsScanningPhoto(false);
    }
  }, [isScanningPhoto, onCodeScanned, onClose]);

  const handlePermissionCTA = useCallback(() => {
    if (permission && !permission.canAskAgain) {
      void Linking.openSettings();
      return;
    }
    void requestPermission();
  }, [permission, requestPermission]);

  const bracketColor = capturedCode ? '#10B981' : '#FFFFFF';
  const topBarBase = Math.max(insets.top, 12);
  const topNotchDepth = 30;
  const topNotchCx = screenWidth / 2;
  const topNotchFillPath = useMemo(() => {
    const y0 = topBarBase;
    const y1 = topBarBase + topNotchDepth;
    return `M 0,0 H ${screenWidth} V ${y0} H ${topNotchCx + 86} C ${topNotchCx + 66},${y0} ${topNotchCx + 60},${y1} ${topNotchCx + 42},${y1} H ${topNotchCx - 42} C ${topNotchCx - 60},${y1} ${topNotchCx - 66},${y0} ${topNotchCx - 86},${y0} H 0 Z`;
  }, [screenWidth, topBarBase, topNotchCx]);
  const topNotchStrokePath = useMemo(() => {
    const y0 = topBarBase;
    const y1 = topBarBase + topNotchDepth;
    return `M 0,${y0} H ${topNotchCx - 86} C ${topNotchCx - 66},${y0} ${topNotchCx - 60},${y1} ${topNotchCx - 42},${y1} H ${topNotchCx + 42} C ${topNotchCx + 60},${y1} ${topNotchCx + 66},${y0} ${topNotchCx + 86},${y0} H ${screenWidth}`;
  }, [screenWidth, topBarBase, topNotchCx]);
  const topOffset = topBarBase + 10;
  const bottomOffset = Math.max(insets.bottom, 16) + 12;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        {!permission?.granted ? (
          <View
            style={[
              styles.permissionContainer,
              { paddingTop: topOffset, paddingBottom: bottomOffset },
            ]}
          >
            <View style={styles.permHeaderRow}>
              <TouchableOpacity
                style={styles.permCloseBtn}
                onPress={onClose}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Close scanner"
              >
                <X size={20} color="#E2E8F0" strokeWidth={2.2} />
              </TouchableOpacity>
              <Text style={styles.permHeaderTitle}>QR Scanner</Text>
              <View style={{ width: 42 }} />
            </View>

            <View style={styles.permBody}>
              <View style={styles.permEmblemWrap}>
                <Animated.View
                  style={[
                    styles.permEmblemHalo,
                    { transform: [{ scale: permRingScale }] },
                  ]}
                />
                <View style={styles.permIconCircle}>
                  <Camera size={36} color="#38BDF8" strokeWidth={1.9} />
                </View>
              </View>

              <Text style={styles.permissionTitle}>Camera Access Required</Text>
              <Text style={styles.permissionSub}>
                Enable camera access to scan your gym's onboarding QR code and auto-fill your affiliation code.
              </Text>

              <TouchableOpacity
                style={styles.grantBtn}
                onPress={handlePermissionCTA}
                activeOpacity={0.82}
                accessibilityRole="button"
              >
                <Text style={styles.grantBtnText}>
                  {permission && !permission.canAskAgain ? 'Open Settings' : 'Allow Camera Access'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelBtnText}>Not Now</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.permFooterNote}>
              <ShieldCheck size={14} color="#64748B" strokeWidth={2} />
              <Text style={styles.permFooterText}>
                Camera feed stays on-device for instant QR recognition
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.cameraWrapper}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchEnabled}
              zoom={zoomActive ? 0.16 : 0}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={capturedCode ? undefined : handleBarcodeScanned}
            />

            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width={screenWidth} height={screenHeight}>
                <Path
                  d={scrimPath}
                  fill="rgba(4, 8, 18, 0.62)"
                  fillRule="evenodd"
                />
              </Svg>
            </View>

            <View
              style={[
                styles.reticleOverlay,
                { top: scanBoxTop, height: scanBoxSize },
              ]}
              pointerEvents="none"
            >
              <Animated.View
                style={[
                  styles.reticleBox,
                  {
                    width: scanBoxSize,
                    height: scanBoxSize,
                    transform: [{ scale: reticleScale }],
                  },
                ]}
              >
                <View
                  style={[
                    styles.reticleInnerBorder,
                    {
                      borderColor: capturedCode
                        ? 'rgba(16, 185, 129, 0.45)'
                        : 'rgba(255, 255, 255, 0.18)',
                    },
                  ]}
                />

                <View style={[styles.cornerBracket, styles.topLeftBracket, { borderColor: bracketColor }]} />
                <View style={[styles.cornerBracket, styles.topRightBracket, { borderColor: bracketColor }]} />
                <View style={[styles.cornerBracket, styles.bottomLeftBracket, { borderColor: bracketColor }]} />
                <View style={[styles.cornerBracket, styles.bottomRightBracket, { borderColor: bracketColor }]} />

                {!capturedCode && (
                  <View style={styles.laserClipBounds} pointerEvents="none">
                    <Animated.View
                      style={[
                        styles.laserBeamContainer,
                        {
                          width: scanBoxSize - 24,
                          transform: [{ translateY: scanBeamY }],
                        },
                      ]}
                    >
                      <Svg width={scanBoxSize - 24} height={22}>
                        <Defs>
                          <LinearGradient id="memberScanGlowGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                            <Stop offset="78%" stopColor="#38BDF8" stopOpacity="0.32" />
                            <Stop offset="100%" stopColor="#38BDF8" stopOpacity="0.85" />
                          </LinearGradient>
                        </Defs>
                        <Rect
                          x="0"
                          y="0"
                          width={scanBoxSize - 24}
                          height={20}
                          fill="url(#memberScanGlowGrad)"
                        />
                      </Svg>
                      <View style={styles.laserBeamCore} />
                    </Animated.View>
                  </View>
                )}
              </Animated.View>
            </View>

            {!capturedCode && (
              <View
                style={[styles.hintRow, { top: scanBoxTop + scanBoxSize + 20 }]}
                pointerEvents="none"
              >
                <Text style={styles.hintText}>
                  Position gym QR code inside the frame
                </Text>
              </View>
            )}

            <View
              style={[styles.topNotchOverlay, { height: topBarBase + topNotchDepth + 2 }]}
              pointerEvents="none"
            >
              <Svg width={screenWidth} height={topBarBase + topNotchDepth + 2}>
                <Path d={topNotchFillPath} fill="rgba(6, 10, 20, 0.86)" />
                <Path
                  d={topNotchStrokePath}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.16)"
                  strokeWidth={1}
                />
              </Svg>
              <View style={[styles.topNotchLabelBox, { top: topBarBase + 3 }]}>
                <Text style={styles.topNotchText}>
                  {capturedCode ? 'Gym Linked' : 'Scan QR Code'}
                </Text>
              </View>
            </View>

            <View style={[styles.hudHeader, { top: topOffset }]} pointerEvents="box-none">
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Close scanner"
                style={styles.hudCloseSquareBtn}
              >
                <X size={20} color="#FFFFFF" strokeWidth={2.3} />
              </TouchableOpacity>

              <View />

              <TouchableOpacity
                onPress={() => setTorchEnabled((prev) => !prev)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={torchEnabled ? 'Turn off flashlight' : 'Turn on flashlight'}
                style={[
                  styles.hudCircleBtn,
                  torchEnabled && styles.hudTorchActive,
                ]}
              >
                {torchEnabled ? (
                  <Zap size={19} color="#0F172A" strokeWidth={2.4} />
                ) : (
                  <ZapOff size={19} color="#FFFFFF" strokeWidth={2.1} />
                )}
              </TouchableOpacity>
            </View>

            <View
              style={[styles.bottomDockWrapper, { bottom: bottomOffset }]}
              pointerEvents="box-none"
            >
              <View style={styles.bottomDock}>
                <TouchableOpacity
                  style={[
                    styles.dockActionBtn,
                    zoomActive && styles.dockActionBtnActive,
                  ]}
                  onPress={() => setZoomActive((prev) => !prev)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle camera zoom"
                >
                  <ZoomIn
                    size={16}
                    color={zoomActive ? '#0F172A' : '#E2E8F0'}
                    strokeWidth={2.2}
                  />
                  <Text
                    style={[
                      styles.dockActionText,
                      zoomActive && styles.dockActionTextActive,
                    ]}
                  >
                    {zoomActive ? '2× Zoom' : '1× Zoom'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.dockDivider} />

                <TouchableOpacity
                  style={styles.dockActionBtn}
                  onPress={handleScanFromPhotos}
                  disabled={isScanningPhoto}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Scan QR code from photo library"
                >
                  <ImageIcon size={16} color="#E2E8F0" strokeWidth={2.2} />
                  <Text style={styles.dockActionText}>
                    {isScanningPhoto ? 'Reading...' : 'From Photos'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.supportedTypesRow} pointerEvents="none">
                <View style={styles.supportedItem}>
                  <QrCode size={12} color="#94A3B8" strokeWidth={2} />
                  <Text style={styles.supportedText}>Gym Onboarding QR</Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040812',
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#070B14',
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  permHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: -0.2,
  },
  permBody: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  permEmblemWrap: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  permEmblemHalo: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.18)',
  },
  permIconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  permissionSub: {
    fontSize: 13.5,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 10,
    marginBottom: 24,
  },
  grantBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  grantBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  cancelBtn: {
    paddingVertical: 14,
    marginTop: 4,
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  permFooterNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  permFooterText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  topNotchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 45,
    alignItems: 'center',
  },
  topNotchLabelBox: {
    position: 'absolute',
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNotchText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: 0.25,
  },
  hudHeader: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 50,
  },
  hudCloseSquareBtn: {
    width: 42,
    height: 42,
    borderRadius: 5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  hudCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  hudTorchActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#FDE68A',
  },
  reticleOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  reticleBox: {
    position: 'relative',
    alignItems: 'center',
  },
  reticleInnerBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: 24,
    borderWidth: 1,
  },
  cornerBracket: {
    position: 'absolute',
    width: 34,
    height: 34,
  },
  topLeftBracket: {
    top: -1,
    left: -1,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 24,
  },
  topRightBracket: {
    top: -1,
    right: -1,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 24,
  },
  bottomLeftBracket: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 24,
  },
  bottomRightBracket: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 24,
  },
  laserClipBounds: {
    ...StyleSheet.absoluteFill,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
  },
  laserBeamContainer: {
    position: 'absolute',
    top: 12,
    alignItems: 'center',
  },
  laserBeamCore: {
    width: '100%',
    height: 2.2,
    borderRadius: 2,
    backgroundColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
  },
  hintRow: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 25,
  },
  hintText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F1F5F9',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  bottomDockWrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    gap: 12,
    zIndex: 40,
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
  },
  dockActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 5,
  },
  dockActionBtnActive: {
    backgroundColor: '#F8FAFC',
  },
  dockActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  dockActionTextActive: {
    color: '#0F172A',
  },
  dockDivider: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  supportedTypesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  supportedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  supportedText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
});

export default GymQrScannerModal;
