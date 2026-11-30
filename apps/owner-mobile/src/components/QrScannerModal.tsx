/**
 * GymDeck Owner Mobile - Unified QR Scanner Camera Modal
 *
 * Professional back-camera scanner powered by Expo Camera (`CameraView`).
 * Scans any QR code (gym membership pass, payment QR, equipment, etc.)
 * with high performance, framing reticle, flash toggle, and instant feedback.
 *
 * CRITICAL ARCHITECTURE NOTE FOR iOS:
 * Do NOT place UI components inside <CameraView> children on iOS!
 * Native camera surfaces can swallow or obscure overlay views.
 * Place <CameraView style={StyleSheet.absoluteFill} /> as background sibling,
 * and overlay controls in an explicit sibling view with useSafeAreaInsets.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  Linking,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  X,
  Zap,
  ZapOff,
  QrCode,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Copy,
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SCAN_BOX_SIZE = Math.min(SCREEN_WIDTH * 0.72, 280);

export interface QrScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanResult?: (data: string) => void;
  isDark?: boolean;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  visible,
  onClose,
  onScanResult,
  isDark = false,
}) => {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [scannedData, setScannedData] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (visible) {
      setScannedData(null);
      setIsProcessing(false);
      setTorchEnabled(false);
      if (!permission?.granted) {
        requestPermission();
      }
    }
  }, [visible, permission?.granted]);

  const handleBarcodeScanned = (result: { type: string; data: string }) => {
    if (isProcessing || !visible) return;
    setIsProcessing(true);
    setScannedData(result.data);

    if (onScanResult) {
      onScanResult(result.data);
    }
  };

  const handleAction = () => {
    if (!scannedData) return;
    // If URL, open browser
    if (scannedData.startsWith('http://') || scannedData.startsWith('https://')) {
      Linking.openURL(scannedData).catch(() => {
        Alert.alert('Scanned Content', scannedData);
      });
    } else {
      Alert.alert('Scanned QR Content', scannedData);
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        {!permission?.granted ? (
          <View style={[styles.permissionContainer, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.permHeaderRow}>
              <TouchableOpacity style={styles.topBackRoundBtn} onPress={onClose} activeOpacity={0.7}>
                <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2.4} />
              </TouchableOpacity>
              <Text style={styles.permHeaderTitle}>Scanner</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.permBody}>
              <View style={styles.permIconCircle}>
                <QrCode size={48} color="#38BDF8" strokeWidth={2} />
              </View>
              <Text style={styles.permissionTitle}>Camera Access Required</Text>
              <Text style={styles.permissionSub}>
                To scan member passes, payment QR codes, and equipment tags, please grant camera permission.
              </Text>

              <TouchableOpacity style={styles.grantBtn} onPress={requestPermission} activeOpacity={0.8}>
                <Text style={styles.grantBtnText}>Enable Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={styles.cancelBtnText}>Back to Dashboard</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.cameraWrapper}>
            {/* Background Native Camera Feed */}
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchEnabled}
              barcodeScannerSettings={{
                barcodeTypes: ['qr'],
              }}
              onBarcodeScanned={scannedData ? undefined : handleBarcodeScanned}
            />

            {/* Viewfinder Reticle Layer */}
            <View style={styles.reticleContainer} pointerEvents="none">
              <View style={styles.reticleBox}>
                <View style={[styles.cornerBracket, styles.topLeftBracket]} />
                <View style={[styles.cornerBracket, styles.topRightBracket]} />
                <View style={[styles.cornerBracket, styles.bottomLeftBracket]} />
                <View style={[styles.cornerBracket, styles.bottomRightBracket]} />

                {/* Animated / Ambient Center Scan Line */}
                <View style={styles.scanLine} />
              </View>

              <View style={styles.reticleHintBubble}>
                <Text style={styles.reticleHintText}>Align any QR code inside the viewfinder</Text>
              </View>
            </View>

            {/* Top Safe Area HUD Controls (Sibling Overlay with safe zIndex) */}
            <View
              style={[
                styles.hudHeader,
                {
                  top: Math.max(insets.top, 16) + 8,
                },
              ]}
              pointerEvents="box-none"
            >
              {/* Back / Close Action */}
              <TouchableOpacity
                style={styles.hudCircleBtn}
                onPress={onClose}
                activeOpacity={0.75}
                accessibilityLabel="Close scanner"
              >
                <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>

              {/* Status Badge */}
              <View style={styles.hudBadge}>
                <View style={styles.livePulseDot} />
                <Text style={styles.hudBadgeText}>QR SCANNER ACTIVE</Text>
              </View>

              {/* Right Controls: Torch & Cross Button */}
              <View style={styles.hudRightActions}>
                <TouchableOpacity
                  style={[styles.hudCircleBtn, torchEnabled && { backgroundColor: '#F59E0B' }]}
                  onPress={() => setTorchEnabled(!torchEnabled)}
                  activeOpacity={0.75}
                  accessibilityLabel="Toggle flashlight"
                >
                  {torchEnabled ? (
                    <Zap size={20} color="#000000" strokeWidth={2.4} />
                  ) : (
                    <ZapOff size={20} color="#FFFFFF" strokeWidth={2.2} />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.hudCircleBtn, styles.hudCloseBtn]}
                  onPress={onClose}
                  activeOpacity={0.75}
                  accessibilityLabel="Close scanner"
                >
                  <X size={20} color="#FFFFFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Bottom Scanned Result Card */}
            {scannedData && (
              <View
                style={[
                  styles.resultCardWrapper,
                  {
                    bottom: Math.max(insets.bottom, 20) + 16,
                  },
                ]}
              >
                <View style={styles.resultCard}>
                  <View style={styles.resultHeaderRow}>
                    <View style={styles.successPill}>
                      <CheckCircle2 size={14} color="#10B981" strokeWidth={2.4} />
                      <Text style={styles.successPillText}>QR CODE DETECTED</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setScannedData(null);
                        setIsProcessing(false);
                      }}
                      style={styles.rescanBtn}
                    >
                      <Text style={styles.rescanText}>Scan Another</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.resultDataText} numberOfLines={2}>
                    {scannedData}
                  </Text>

                  <View style={styles.resultActionRow}>
                    <TouchableOpacity style={styles.actionBtnPrimary} onPress={handleAction}>
                      <ExternalLink size={16} color="#FFFFFF" strokeWidth={2.4} />
                      <Text style={styles.actionBtnPrimaryText}>Proceed / View</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtnSecondary} onPress={onClose}>
                      <Text style={styles.actionBtnSecondaryText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  cameraWrapper: {
    flex: 1,
    backgroundColor: '#000000',
    position: 'relative',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#090D16',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  permHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBackRoundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  permBody: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  permIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  permissionSub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
  },
  grantBtn: {
    height: 48,
    paddingHorizontal: 28,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    width: '100%',
  },
  grantBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelBtn: {
    paddingVertical: 12,
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  hudHeader: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 999,
  },
  hudCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 8,
  },
  hudCloseBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  hudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  hudBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  hudRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reticleContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  reticleBox: {
    width: SCAN_BOX_SIZE,
    height: SCAN_BOX_SIZE,
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  cornerBracket: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: '#38BDF8',
  },
  topLeftBracket: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  topRightBracket: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  bottomLeftBracket: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  bottomRightBracket: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  scanLine: {
    position: 'absolute',
    top: '50%',
    left: 10,
    right: 10,
    height: 2,
    backgroundColor: '#38BDF8',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  reticleHintBubble: {
    marginTop: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  reticleHintText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  resultCardWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
  },
  resultCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: 12,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  successPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  successPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  rescanBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rescanText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  resultDataText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    padding: 10,
    borderRadius: 10,
  },
  resultActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnPrimary: {
    flex: 1,
    height: 44,
    backgroundColor: '#0284C7',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnPrimaryText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  actionBtnSecondary: {
    height: 44,
    paddingHorizontal: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnSecondaryText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#E2E8F0',
  },
});
