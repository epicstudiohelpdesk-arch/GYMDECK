/**
 * GymDeck Owner Mobile - Plan Created / Updated Success Modal
 *
 * Smooth bottom-to-top executive bottom sheet replacing native Alert.alert:
 * - Spring-driven bottom-to-top entrance with backdrop fade
 * - Square close button with 5px curved corners
 * - Displays plan title, category, billing duration, and fee
 * - Clean Done CTA
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  TouchableWithoutFeedback,
  Modal,
  Easing,
} from 'react-native';
import { Check, X, Layers, Calendar, IndianRupee } from 'lucide-react-native';
import { formatCurrency } from '../../utils/currency';

export interface PlanSuccessData {
  planName: string;
  category?: string;
  durationLabel?: string;
  durationDays?: number;
  price?: number;
  isEdit?: boolean;
}

export interface PlanCreatedSuccessModalProps {
  visible: boolean;
  data: PlanSuccessData | null;
  isDark?: boolean;
  inline?: boolean;
  onClose: () => void;
}

export const PlanCreatedSuccessModal: React.FC<PlanCreatedSuccessModalProps> = ({
  visible,
  data,
  isDark = false,
  inline = false,
  onClose,
}) => {
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(400)).current;
  const [isRendered, setIsRendered] = useState(visible);
  const [renderedData, setRenderedData] = useState<PlanSuccessData | null>(data);

  useEffect(() => {
    if (data) {
      setRenderedData(data);
    }
  }, [data]);

  useEffect(() => {
    if (visible) {
      setIsRendered(true);
      backdropAnim.setValue(0);
      sheetTranslateY.setValue(400);
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          damping: 22,
          stiffness: 220,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isRendered) {
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 400,
          duration: 250,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setIsRendered(false);
          setRenderedData(null);
        }
      });
    }
  }, [visible]);

  if (!isRendered) return null;

  const activeData = data || renderedData;
  const isEdit = activeData?.isEdit ?? false;
  const planName = activeData?.planName?.trim() || 'Membership Plan';
  const category = activeData?.category?.trim() || 'Membership';
  const durationText =
    activeData?.durationLabel?.trim() ||
    (activeData?.durationDays ? `${activeData.durationDays} Days` : '30 Days');
  const priceValue = typeof activeData?.price === 'number' ? activeData.price : 0;

  const content = (
    <View
      style={[
        styles.modalRoot,
        inline && [StyleSheet.absoluteFill, { zIndex: 99999, elevation: 99999 }],
      ]}
    >
      {/* Backdrop */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { opacity: backdropAnim },
        ]}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      </Animated.View>

      {/* Bottom Sheet Card */}
      <Animated.View
        style={[
          styles.sheetContainer,
          {
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            borderColor: isDark ? '#1E293B' : '#E2E8F0',
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        {/* Pull Indicator */}
        <View style={styles.pullIndicatorWrapper}>
          <View
            style={[
              styles.pullIndicator,
              { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
            ]}
          />
        </View>

        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={[styles.badgeIconBox, { backgroundColor: '#059669' }]}>
              <Check size={19} color="#FFFFFF" strokeWidth={2.8} />
            </View>
            <View style={styles.headerTextCol}>
              <Text
                style={[styles.title, { color: isDark ? '#F8FAFC' : '#0F172A' }]}
                numberOfLines={1}
              >
                {isEdit ? 'Plan Updated' : 'Plan Published'}
              </Text>
              <Text style={[styles.caption, { color: isDark ? '#94A3B8' : '#475569' }]}>
                {isEdit ? 'Catalog changes saved & synced' : 'Live in your membership catalog'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.squareCloseBtn,
              {
                backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                borderColor: isDark ? '#334155' : '#CBD5E1',
              },
            ]}
            activeOpacity={0.7}
          >
            <X size={15} color={isDark ? '#CBD5E1' : '#334155'} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        {/* Plan Summary Box */}
        <View
          style={[
            styles.summaryBox,
            {
              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
              borderColor: isDark ? '#334155' : '#CBD5E1',
            },
          ]}
        >
          <View style={styles.summaryTopRow}>
            <View style={styles.planIconCircle}>
              <Layers size={19} color="#EA580C" strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.planTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}
                numberOfLines={1}
              >
                {planName}
              </Text>
              <View style={styles.tagRow}>
                <View style={styles.liveBadge}>
                  <Text style={styles.liveBadgeText}>Active</Text>
                </View>
                <Text
                  style={[styles.categoryText, { color: isDark ? '#94A3B8' : '#475569' }]}
                  numberOfLines={1}
                >
                  {category}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.metaStrip,
              { borderTopColor: isDark ? '#334155' : '#E2E8F0' },
            ]}
          >
            <View style={styles.metaItem}>
              <Calendar size={13} color={isDark ? '#94A3B8' : '#64748B'} strokeWidth={2.2} />
              <Text style={[styles.metaText, { color: isDark ? '#E2E8F0' : '#1E293B' }]}>
                {durationText}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <IndianRupee size={13} color="#059669" strokeWidth={2.4} />
              <Text style={[styles.metaPrice, { color: '#059669' }]}>
                {formatCurrency(priceValue)}
              </Text>
            </View>
          </View>
        </View>

        {/* Primary Done CTA */}
        <TouchableOpacity
          style={[
            styles.primaryBtn,
            { backgroundColor: isDark ? '#EA580C' : '#0F172A' },
          ]}
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>Done</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );

  if (inline) {
    return content;
  }

  return (
    <Modal
      visible={isRendered}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingBottom: 34,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 20,
  },
  pullIndicatorWrapper: {
    alignItems: 'center',
    marginBottom: 14,
  },
  pullIndicator: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  badgeIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  caption: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  planIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(234, 88, 12, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#059669',
  },
  liveBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  categoryText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaPrice: {
    fontSize: 15,
    fontWeight: '900',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});

export default PlanCreatedSuccessModal;
