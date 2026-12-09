/**
 * GymDeck Owner Mobile - 4-Step Membership Plan Configuration Modal
 *
 * Shared executive 4-step wizard used both on the Plans page (as a Modal)
 * and inside the Add/Edit Member modal (inline overlay) so creating a new plan
 * from Membership Planning opens the exact same Plan Configuration modal
 * without closing or resetting the member registration flow.
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  ScrollView,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Plus,
  TrendingUp,
  Check,
  CheckCircle2,
  ArrowRight,
  Shield,
  ChevronDown,
  AlertCircle,
  Tag,
  Target,
  FileText,
  Calendar,
  IndianRupee,
  Layers,
  Sparkles,
  Dumbbell,
  HeartPulse,
  Flame,
  Users,
  UserCheck,
  Lock,
} from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { localMutationService } from '../services/LocalMutationService';
import { isDatabaseOpen } from '../database/LocalDatabaseManager';
import { formatCurrency } from '../utils/currency';
import { PlanCreatedSuccessModal, type PlanSuccessData } from './ui/PlanCreatedSuccessModal';

export interface PlanFormSavedResult {
  id: string;
  planName: string;
  durationDays: number;
  priceMinorUnits: number;
}

export interface PlanFormModalProps {
  visible: boolean;
  isDark?: boolean;
  inline?: boolean;
  mode?: 'create' | 'edit';
  initialPlan?: any | null;
  presetDuration?: number;
  presetName?: string;
  showAlertOnSave?: boolean;
  onClose: () => void;
  onSaved?: (savedPlan: PlanFormSavedResult, mode: 'create' | 'edit') => void | Promise<void>;
}

export const PlanFormModal: React.FC<PlanFormModalProps> = ({
  visible,
  isDark = false,
  inline = false,
  mode = 'create',
  initialPlan = null,
  presetDuration,
  presetName,
  showAlertOnSave = true,
  onClose,
  onSaved,
}) => {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

  const [isRendered, setIsRendered] = useState(visible);
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(750)).current;

  const [formStep, setFormStep] = useState<1 | 2 | 3 | 4>(1);
  const formScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Transformation');
  const [formDurationDays, setFormDurationDays] = useState('30');
  const [formDurationLabel, setFormDurationLabel] = useState('Monthly');
  const [formPrice, setFormPrice] = useState('');
  const [formJoiningFee, setFormJoiningFee] = useState('');
  const [formAudience, setFormAudience] = useState('Professionals');
  const [formGoal, setFormGoal] = useState('Revenue Generation');
  const [formDescription, setFormDescription] = useState('');
  const [formAreas, setFormAreas] = useState<string[]>(['Gym Floor', 'Cardio Zone']);
  const [formAccess, setFormAccess] = useState<string[]>([]);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [customAudienceInput, setCustomAudienceInput] = useState('');
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [openStep1Dropdown, setOpenStep1Dropdown] = useState<'category' | 'audience' | 'goal' | null>(null);
  const [customAreaInput, setCustomAreaInput] = useState('');
  const [customAccessInput, setCustomAccessInput] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successModalData, setSuccessModalData] = useState<PlanSuccessData | null>(null);
  const formShakeAnim = useRef(new Animated.Value(0)).current;
  const [missingFieldErrors, setMissingFieldErrors] = useState<{ [key: string]: boolean }>({});
  const errorResetTimeoutRef = useRef<any>(null);

  const triggerValidationShake = (fields: string[]) => {
    const errMap: { [key: string]: boolean } = {};
    fields.forEach((k) => {
      errMap[k] = true;
    });
    setMissingFieldErrors(errMap);

    formShakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(formShakeAnim, { toValue: -3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(formShakeAnim, { toValue: 3.5, duration: 45, useNativeDriver: true }),
      Animated.timing(formShakeAnim, { toValue: -2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(formShakeAnim, { toValue: 2.5, duration: 40, useNativeDriver: true }),
      Animated.timing(formShakeAnim, { toValue: -1, duration: 35, useNativeDriver: true }),
      Animated.timing(formShakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    if (errorResetTimeoutRef.current) {
      clearTimeout(errorResetTimeoutRef.current);
    }
    errorResetTimeoutRef.current = setTimeout(() => {
      setMissingFieldErrors({});
    }, 2500);
  };

  useEffect(() => {
    if (visible) {
      setFormStep(1);
      setOpenStep1Dropdown(null);
      setCustomCategoryInput('');
      setCustomAudienceInput('');
      setCustomGoalInput('');
      setCustomAreaInput('');
      setCustomAccessInput('');
      setMissingFieldErrors({});
      setFormError(null);
      setFormSubmitting(false);

      if (mode === 'edit' && initialPlan) {
        setFormName(initialPlan.name || '');
        setFormCategory(initialPlan.category || 'Transformation');
        setFormDurationDays(String(initialPlan.durationDays || 30));
        setFormDurationLabel(initialPlan.duration || 'Monthly');
        setFormPrice(String(initialPlan.price ?? ''));
        setFormJoiningFee(String(initialPlan.joiningFee ?? 0));
        setFormAudience(initialPlan.audience || 'Professionals');
        setFormGoal(initialPlan.goal || 'Revenue Generation');
        setFormDescription(initialPlan.description || '');
        setFormAreas(initialPlan.areas || ['Gym Floor', 'Cardio Zone']);
        setFormAccess(initialPlan.access || []);
      } else {
        const initialDays = presetDuration || 30;
        setFormName(presetName || '');
        setFormCategory('Transformation');
        setFormDurationDays(String(initialDays));
        setFormDurationLabel(
          initialDays === 365
            ? 'Annual'
            : initialDays === 180
            ? 'Half-Yearly'
            : initialDays === 90
            ? 'Quarterly'
            : initialDays === 30
            ? 'Monthly'
            : `${initialDays} Days`
        );
        setFormPrice('');
        setFormJoiningFee('');
        setFormAudience('Professionals');
        setFormGoal('Revenue Generation');
        setFormDescription('');
        setFormAreas(['Gym Floor', 'Cardio Zone']);
        setFormAccess([]);
      }

      setIsRendered(true);
      backdropAnim.setValue(0);
      translateY.setValue(750);
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 290,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isRendered) {
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 750,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setIsRendered(false);
        }
      });
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const rafId = requestAnimationFrame(() => {
      formScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
    return () => cancelAnimationFrame(rafId);
  }, [formStep, visible]);

  const handleNextFormStep = () => {
    setFormError(null);
    setOpenStep1Dropdown(null);
    if (formStep === 1) {
      if (!formName.trim() || formName.trim().length < 2) {
        triggerValidationShake(['name']);
        return;
      }
      setMissingFieldErrors({});
      setFormStep(2);
      return;
    }
    if (formStep === 2) {
      const invalidFields: string[] = [];
      const days = parseInt(formDurationDays, 10);
      if (isNaN(days) || days < 1) {
        invalidFields.push('durationDays');
      }
      const priceNum = parseFloat(formPrice);
      if (!formPrice.trim() || isNaN(priceNum) || priceNum < 0) {
        invalidFields.push('price');
      }
      if (invalidFields.length > 0) {
        triggerValidationShake(invalidFields);
        return;
      }
      setMissingFieldErrors({});
      setFormStep(3);
      return;
    }
    if (formStep === 3) {
      setFormStep(4);
    }
  };

  const handleSavePlan = async () => {
    if (!formName.trim() || formName.trim().length < 2) {
      setFormError('Plan title is required (at least 2 characters).');
      return;
    }
    const days = parseInt(formDurationDays, 10);
    if (isNaN(days) || days < 1) {
      setFormError('Duration days must be 1 or higher.');
      return;
    }
    const priceNum = parseFloat(formPrice);
    if (isNaN(priceNum) || priceNum < 0) {
      setFormError('Please enter a valid plan base fee.');
      return;
    }

    setFormSubmitting(true);
    setFormError(null);

    const areasStr = JSON.stringify(formAreas);
    const accessStr = JSON.stringify(formAccess);
    const joiningFeeNum = parseFloat(formJoiningFee) || 0;
    const resolvedDurationLabel = formDurationLabel.trim() || `${days} Days`;
    const encodedDescription = `${formCategory}||${joiningFeeNum}||${formAudience}||${formGoal}||${formDescription.trim()}||${areasStr}||${accessStr}||${resolvedDurationLabel}`;
    const priceMinorUnits = Math.round(priceNum * 100);
    const trimmedName = formName.trim();

    try {
      let savedId = initialPlan?.id ? String(initialPlan.id) : '';
      if (mode === 'edit' && initialPlan?.id) {
        if (isDatabaseOpen()) {
          await localMutationService.updatePlan(initialPlan.id, {
            planName: trimmedName,
            durationDays: days,
            priceMinorUnits,
            description: encodedDescription,
            benefits: formAreas.join(', '),
            isActive: initialPlan.isActive !== undefined ? Boolean(initialPlan.isActive) : true,
          });
        }
      } else {
        if (isDatabaseOpen()) {
          const created = await localMutationService.createPlan({
            planName: trimmedName,
            durationDays: days,
            priceMinorUnits,
            description: encodedDescription,
            benefits: formAreas.join(', '),
            isActive: true,
          });
          if (created?.id) {
            savedId = String(created.id);
          }
        }
      }

      // Close the edit/create modal and present the custom success modal immediately,
      // while refreshing local & cloud queries in parallel so the page updates instantly.
      onClose();
      if (showAlertOnSave) {
        setSuccessModalData({
          planName: trimmedName,
          category: formCategory,
          durationLabel: resolvedDurationLabel,
          durationDays: days,
          price: priceNum,
          isEdit: mode === 'edit',
        });
        setTimeout(() => {
          setSuccessModalVisible(true);
        }, 40);
      }

      void Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ['local-plans'] }),
        queryClient.invalidateQueries({ queryKey: ['owner-plans'] }),
        onSaved
          ? Promise.resolve(
              onSaved(
                {
                  id: savedId,
                  planName: trimmedName,
                  durationDays: days,
                  priceMinorUnits,
                },
                mode
              )
            )
          : Promise.resolve(),
      ]);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save plan. Please verify inputs.');
    } finally {
      setFormSubmitting(false);
    }
  };

  if (!isRendered && !successModalVisible) return null;

  const sheetContent = (
    <View
      style={[
        styles.modalRoot,
        inline && [StyleSheet.absoluteFill, { zIndex: 99999, elevation: 99999 }],
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { opacity: backdropAnim, backgroundColor: 'rgba(0, 0, 0, 0.52)' },
        ]}
      >
        <TouchableWithoutFeedback onPress={() => !formSubmitting && onClose()}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      </Animated.View>

      <Animated.View
        style={[
          styles.formSheetContainer,
          { transform: [{ translateY }] },
        ]}
        pointerEvents="box-none"
      >
        <View style={{ flex: 1 }}>
          <View
            style={[
              styles.formSheet,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            {/* Drag Handle */}
            <View style={styles.dragHandleBar}>
              <View style={[styles.dragHandle, { backgroundColor: isDark ? '#334155' : '#CBD5E1' }]} />
            </View>

            {/* Form Header with 5px curved square close button (4-Step Executive Wizard) */}
            <View style={[styles.formHeaderRow, { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.formKicker}>
                  {formStep === 1
                    ? 'PLAN CONFIGURATION'
                    : formStep === 2
                    ? 'PRICING & SCHEDULE'
                    : formStep === 3
                    ? 'ACCESS & PERMISSIONS'
                    : 'PLAN STRATEGY'}
                </Text>
                <Text style={[styles.formTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                  {formStep === 1
                    ? mode === 'edit'
                      ? 'Edit Membership Plan'
                      : 'Create Membership Plan'
                    : formStep === 2
                    ? 'Configure Price & Duration'
                    : formStep === 3
                    ? 'Set Access Permissions'
                    : mode === 'edit'
                    ? 'Review & Save Changes'
                    : 'Publish to Portfolio'}
                </Text>
                <Text style={[styles.formSubtitle, { color: isDark ? '#94A3B8' : '#64748B' }]} numberOfLines={1}>
                  {formStep === 1
                    ? 'Define plan title, classification, audience, and strategic goal.'
                    : formStep === 2
                    ? 'Set billing duration, base pricing, and normalized monthly ARPU.'
                    : formStep === 3
                    ? 'Configure facility access rules and included gym zones.'
                    : 'Review portfolio details and publish live to your catalog.'}
                </Text>
                {/* 4-Step Progress Bar */}
                <View style={styles.stepProgressRow}>
                  {[1, 2, 3, 4].map((step) => (
                    <View
                      key={step}
                      style={[
                        styles.stepProgressSegment,
                        {
                          backgroundColor:
                            step <= formStep
                              ? '#EA580C'
                              : isDark ? '#1E293B' : '#E2E8F0',
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>

              <TouchableOpacity
                onPress={() => !formSubmitting && onClose()}
                style={[
                  styles.squareCloseBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={isDark ? '#CBD5E1' : '#475569'} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            {formError ? (
              <View style={styles.formErrorBox}>
                <AlertCircle size={14} color="#DC2626" strokeWidth={2.2} />
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            ) : null}

            <ScrollView
              ref={formScrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 36, paddingTop: 16, gap: 16 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {formStep === 1 && (
                <>
                  {/* Section 1: Primary Identity & Classification */}
                  <View
                    style={[
                      styles.formSectionBox,
                      { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                  >
                    <View style={styles.sectionTitleBar}>
                      <Tag size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Primary Identity
                      </Text>
                    </View>

                    {/* Plan Name */}
                    <View style={styles.inputGroup}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                        PLAN TITLE <Text style={{ color: '#EF4444' }}>*</Text>
                      </Text>
                      <Animated.View
                        style={{
                          transform: [{ translateX: missingFieldErrors.name ? formShakeAnim : 0 }],
                        }}
                      >
                        <TextInput
                          style={[
                            styles.inputField,
                            {
                              backgroundColor: missingFieldErrors.name
                                ? 'rgba(239, 68, 68, 0.05)'
                                : isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: missingFieldErrors.name
                                ? 'rgba(239, 68, 68, 0.72)'
                                : isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. Annual Elite Transformation"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formName}
                          onChangeText={(t) => {
                            setFormName(t);
                            setFormError(null);
                            if (missingFieldErrors.name) {
                              setMissingFieldErrors((prev) => ({ ...prev, name: false }));
                            }
                          }}
                        />
                      </Animated.View>
                    </View>

                    {/* Category Classification Dropdown */}
                    {(
                      [
                        {
                          key: 'category' as const,
                          label: 'CATEGORY CLASSIFICATION',
                          value: formCategory,
                          onSelect: setFormCategory,
                          presets: ['Transformation', 'Weight Loss', 'Bodybuilding', 'General Fitness'],
                          customValue: customCategoryInput,
                          onChangeCustom: setCustomCategoryInput,
                          customPlaceholder: 'Add custom category...',
                        },
                      ] as const
                    ).map((field) => {
                      const isOpen = openStep1Dropdown === field.key;
                      const options = Array.from(new Set([...field.presets, field.value].filter(Boolean)));
                      return (
                        <View key={field.key} style={[styles.inputGroup, { marginBottom: 0 }]}>
                          <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                            {field.label}
                          </Text>
                          <TouchableOpacity
                            onPress={() => setOpenStep1Dropdown(isOpen ? null : field.key)}
                            activeOpacity={0.8}
                            style={[
                              styles.dropdownTriggerBtn,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: isOpen ? '#EA580C' : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropdownTriggerText,
                                { color: isDark ? '#FFFFFF' : '#0F172A' },
                              ]}
                              numberOfLines={1}
                            >
                              {field.value}
                            </Text>
                            <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                              <ChevronDown
                                size={16}
                                color={isOpen ? '#EA580C' : isDark ? '#94A3B8' : '#64748B'}
                                strokeWidth={2.4}
                              />
                            </View>
                          </TouchableOpacity>
                          {isOpen && (
                            <View
                              style={[
                                styles.dropdownMenuPanel,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              {options.map((option) => {
                                const isSelected = field.value === option;
                                return (
                                  <TouchableOpacity
                                    key={option}
                                    onPress={() => {
                                      field.onSelect(option);
                                      setOpenStep1Dropdown(null);
                                    }}
                                    activeOpacity={0.75}
                                    style={[
                                      styles.dropdownMenuOption,
                                      {
                                        backgroundColor: isSelected
                                          ? isDark ? 'rgba(234, 88, 12, 0.14)' : '#FFF7ED'
                                          : 'transparent',
                                        borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.dropdownMenuOptionText,
                                        {
                                          color: isSelected ? '#EA580C' : isDark ? '#E2E8F0' : '#334155',
                                          fontWeight: isSelected ? '800' : '600',
                                        },
                                      ]}
                                    >
                                      {option}
                                    </Text>
                                    {isSelected && <Check size={14} color="#EA580C" strokeWidth={2.6} />}
                                  </TouchableOpacity>
                                );
                              })}
                              <View style={[styles.dropdownCustomDivider, { borderTopColor: isDark ? '#334155' : '#F1F5F9' }]}>
                                <TextInput
                                  style={[
                                    styles.inputField,
                                    {
                                      flex: 1,
                                      height: 36,
                                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                      borderColor: isDark ? '#334155' : '#E2E8F0',
                                      color: isDark ? '#FFFFFF' : '#0F172A',
                                    },
                                  ]}
                                  placeholder={field.customPlaceholder}
                                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                  value={field.customValue}
                                  onChangeText={field.onChangeCustom}
                                />
                                <TouchableOpacity
                                  style={[styles.inlineAddBtn, { width: 36, height: 36 }]}
                                  onPress={() => {
                                    const val = field.customValue.trim();
                                    if (val) {
                                      field.onSelect(val);
                                      field.onChangeCustom('');
                                      setOpenStep1Dropdown(null);
                                    }
                                  }}
                                  activeOpacity={0.8}
                                >
                                  <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  {/* Section 2: Targeting & Strategy Dropdowns */}
                  <View
                    style={[
                      styles.formSectionBox,
                      { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                  >
                    <View style={styles.sectionTitleBar}>
                      <Target size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Targeting & Strategy
                      </Text>
                    </View>

                    {(
                      [
                        {
                          key: 'audience' as const,
                          label: 'TARGET AUDIENCE',
                          value: formAudience,
                          onSelect: setFormAudience,
                          presets: ['Professionals', 'Students', 'Senior Citizens', 'Athletes'],
                          customValue: customAudienceInput,
                          onChangeCustom: setCustomAudienceInput,
                          customPlaceholder: 'Add custom audience...',
                        },
                        {
                          key: 'goal' as const,
                          label: 'STRATEGIC GOAL',
                          value: formGoal,
                          onSelect: setFormGoal,
                          presets: ['Revenue Generation', 'Member Acquisition', 'Retention Focus', 'High-Margin Upsell'],
                          customValue: customGoalInput,
                          onChangeCustom: setCustomGoalInput,
                          customPlaceholder: 'Add custom goal...',
                        },
                      ] as const
                    ).map((field, idx) => {
                      const isOpen = openStep1Dropdown === field.key;
                      const options = Array.from(new Set([...field.presets, field.value].filter(Boolean)));
                      return (
                        <View key={field.key} style={[styles.inputGroup, idx === 1 ? { marginBottom: 0 } : null]}>
                          <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                            {field.label}
                          </Text>
                          <TouchableOpacity
                            onPress={() => setOpenStep1Dropdown(isOpen ? null : field.key)}
                            activeOpacity={0.8}
                            style={[
                              styles.dropdownTriggerBtn,
                              {
                                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: isOpen ? '#EA580C' : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropdownTriggerText,
                                { color: isDark ? '#FFFFFF' : '#0F172A' },
                              ]}
                              numberOfLines={1}
                            >
                              {field.value}
                            </Text>
                            <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                              <ChevronDown
                                size={16}
                                color={isOpen ? '#EA580C' : isDark ? '#94A3B8' : '#64748B'}
                                strokeWidth={2.4}
                              />
                            </View>
                          </TouchableOpacity>
                          {isOpen && (
                            <View
                              style={[
                                styles.dropdownMenuPanel,
                                {
                                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                                  borderColor: isDark ? '#334155' : '#E2E8F0',
                                },
                              ]}
                            >
                              {options.map((option) => {
                                const isSelected = field.value === option;
                                return (
                                  <TouchableOpacity
                                    key={option}
                                    onPress={() => {
                                      field.onSelect(option);
                                      setOpenStep1Dropdown(null);
                                    }}
                                    activeOpacity={0.75}
                                    style={[
                                      styles.dropdownMenuOption,
                                      {
                                        backgroundColor: isSelected
                                          ? isDark ? 'rgba(234, 88, 12, 0.14)' : '#FFF7ED'
                                          : 'transparent',
                                        borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.dropdownMenuOptionText,
                                        {
                                          color: isSelected ? '#EA580C' : isDark ? '#E2E8F0' : '#334155',
                                          fontWeight: isSelected ? '800' : '600',
                                        },
                                      ]}
                                    >
                                      {option}
                                    </Text>
                                    {isSelected && <Check size={14} color="#EA580C" strokeWidth={2.6} />}
                                  </TouchableOpacity>
                                );
                              })}
                              <View style={[styles.dropdownCustomDivider, { borderTopColor: isDark ? '#334155' : '#F1F5F9' }]}>
                                <TextInput
                                  style={[
                                    styles.inputField,
                                    {
                                      flex: 1,
                                      height: 36,
                                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                                      borderColor: isDark ? '#334155' : '#E2E8F0',
                                      color: isDark ? '#FFFFFF' : '#0F172A',
                                    },
                                  ]}
                                  placeholder={field.customPlaceholder}
                                  placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                                  value={field.customValue}
                                  onChangeText={field.onChangeCustom}
                                />
                                <TouchableOpacity
                                  style={[styles.inlineAddBtn, { width: 36, height: 36 }]}
                                  onPress={() => {
                                    const val = field.customValue.trim();
                                    if (val) {
                                      field.onSelect(val);
                                      field.onChangeCustom('');
                                      setOpenStep1Dropdown(null);
                                    }
                                  }}
                                  activeOpacity={0.8}
                                >
                                  <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  {/* Section 3: Tier Overview */}
                  <View style={[styles.formSectionBox, { borderBottomWidth: 0, paddingBottom: 4 }]}>
                    <View style={styles.sectionTitleBar}>
                      <FileText size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Tier Overview
                      </Text>
                    </View>
                    <View style={[styles.inputGroup, { marginBottom: 0 }]}>
                      <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                        DESCRIPTION
                      </Text>
                      <TextInput
                        style={[
                          styles.inputField,
                          {
                            height: 84,
                            textAlignVertical: 'top',
                            paddingTop: 11,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="Summary of tier inclusions, perks, and member value..."
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={formDescription}
                        onChangeText={setFormDescription}
                        multiline
                      />
                    </View>
                  </View>
                </>
              )}

              {formStep === 2 && (
                <>
                  {/* Section 1: Billing Interval */}
                  <View
                    style={[
                      styles.formSectionBox,
                      { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                  >
                    <View style={styles.sectionTitleBar}>
                      <Calendar size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Billing Interval
                      </Text>
                    </View>

                    <View style={styles.durationGrid}>
                      {[
                        { title: 'Monthly', sub: '30 Days', days: 30 },
                        { title: 'Quarterly', sub: '90 Days', days: 90 },
                        { title: 'Half-Yearly', sub: '180 Days', days: 180 },
                        { title: 'Annual', sub: '365 Days', days: 365 },
                      ].map((item) => {
                        const isSelected = formDurationDays === String(item.days);
                        return (
                          <TouchableOpacity
                            key={item.days}
                            onPress={() => {
                              setFormDurationDays(String(item.days));
                              setFormDurationLabel(item.title);
                              setFormError(null);
                              if (missingFieldErrors.durationDays) {
                                setMissingFieldErrors((prev) => ({ ...prev, durationDays: false }));
                              }
                            }}
                            style={[
                              styles.durationTile,
                              {
                                backgroundColor: isSelected
                                  ? '#0F172A'
                                  : isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: isSelected
                                  ? '#0F172A'
                                  : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.durationTileTitle,
                                { color: isSelected ? '#FFFFFF' : isDark ? '#FFFFFF' : '#0F172A' },
                              ]}
                            >
                              {item.title}
                            </Text>
                            <Text
                              style={[
                                styles.durationTileSub,
                                { color: isSelected ? '#CBD5E1' : isDark ? '#94A3B8' : '#64748B' },
                              ]}
                            >
                              {item.sub}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={[styles.twoColRow, { marginTop: 12 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                          PERIOD LABEL
                        </Text>
                        <TextInput
                          style={[
                            styles.inputField,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. 45-Day"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formDurationLabel}
                          onChangeText={setFormDurationLabel}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                          DAYS <Text style={{ color: '#EF4444' }}>*</Text>
                        </Text>
                        <Animated.View
                          style={{
                            transform: [{ translateX: missingFieldErrors.durationDays ? formShakeAnim : 0 }],
                          }}
                        >
                          <TextInput
                            style={[
                              styles.inputField,
                              {
                                backgroundColor: missingFieldErrors.durationDays
                                  ? 'rgba(239, 68, 68, 0.05)'
                                  : isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: missingFieldErrors.durationDays
                                  ? 'rgba(239, 68, 68, 0.72)'
                                  : isDark ? '#334155' : '#E2E8F0',
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            placeholder="e.g. 45"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={formDurationDays}
                            onChangeText={(val) => {
                              setFormDurationDays(val);
                              const parsed = parseInt(val, 10);
                              if (!isNaN(parsed) && parsed > 0) {
                                if (parsed === 30) setFormDurationLabel('Monthly');
                                else if (parsed === 90) setFormDurationLabel('Quarterly');
                                else if (parsed === 180) setFormDurationLabel('Half-Yearly');
                                else if (parsed === 365) setFormDurationLabel('Annual');
                                else setFormDurationLabel(`${parsed} Days`);
                              }
                              setFormError(null);
                              if (missingFieldErrors.durationDays) {
                                setMissingFieldErrors((prev) => ({ ...prev, durationDays: false }));
                              }
                            }}
                            keyboardType="numeric"
                          />
                        </Animated.View>
                      </View>
                    </View>
                  </View>

                  {/* Section 2: Fee Structure & Yield */}
                  <View style={[styles.formSectionBox, { borderBottomWidth: 0, paddingBottom: 4 }]}>
                    <View style={styles.sectionTitleBar}>
                      <IndianRupee size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Fee Structure & Yield
                      </Text>
                    </View>

                    <View style={styles.twoColRow}>
                      <View style={[styles.inputGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                          TOTAL PLAN PRICE (₹) <Text style={{ color: '#EF4444' }}>*</Text>
                        </Text>
                        <Animated.View
                          style={{
                            transform: [{ translateX: missingFieldErrors.price ? formShakeAnim : 0 }],
                          }}
                        >
                          <TextInput
                            style={[
                              styles.inputField,
                              {
                                backgroundColor: missingFieldErrors.price
                                  ? 'rgba(239, 68, 68, 0.05)'
                                  : isDark ? '#1E293B' : '#FFFFFF',
                                borderColor: missingFieldErrors.price
                                  ? 'rgba(239, 68, 68, 0.72)'
                                  : isDark ? '#334155' : '#E2E8F0',
                                color: isDark ? '#FFFFFF' : '#0F172A',
                              },
                            ]}
                            placeholder="e.g. 2999"
                            placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                            value={formPrice}
                            onChangeText={(t) => {
                              setFormPrice(t);
                              setFormError(null);
                              if (missingFieldErrors.price) {
                                setMissingFieldErrors((prev) => ({ ...prev, price: false }));
                              }
                            }}
                            keyboardType="decimal-pad"
                          />
                        </Animated.View>
                      </View>

                      <View style={[styles.inputGroup, { flex: 1 }]}>
                        <Text style={[styles.inputLabel, { color: isDark ? '#E2E8F0' : '#334155' }]}>
                          JOINING FEE (₹)
                        </Text>
                        <TextInput
                          style={[
                            styles.inputField,
                            {
                              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            },
                          ]}
                          placeholder="e.g. 500"
                          placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                          value={formJoiningFee}
                          onChangeText={setFormJoiningFee}
                          keyboardType="decimal-pad"
                        />
                      </View>
                    </View>

                    {/* Live Projected Monthly ARPU Metric Card */}
                    <View
                      style={[
                        styles.arpuCard,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.inputLabel, { color: isDark ? '#94A3B8' : '#64748B', marginBottom: 4 }]}>
                          PROJECTED MONTHLY ARPU
                        </Text>
                        <Text style={[styles.arpuValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                          {formatCurrency(
                            Math.round(
                              ((parseFloat(formPrice) || 0) * 30) /
                                (parseInt(formDurationDays, 10) || 30)
                            )
                          )}
                          <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#94A3B8' : '#64748B' }}>
                            {' '}/mo
                          </Text>
                        </Text>
                        <Text style={{ fontSize: 10.5, color: isDark ? '#94A3B8' : '#64748B', marginTop: 2 }}>
                          Normalized yield based on a 30-day billing cycle.
                        </Text>
                      </View>
                      <View style={styles.arpuIconBox}>
                        <TrendingUp size={18} color="#059669" strokeWidth={2.4} />
                      </View>
                    </View>
                  </View>
                </>
              )}

              {formStep === 3 && (
                <>
                  {/* Section 1: Facility Access Rules */}
                  <View
                    style={[
                      styles.formSectionBox,
                      { borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                  >
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionTitleBar, { marginBottom: 0 }]}>
                        <Shield size={15} color="#4F46E5" strokeWidth={2.4} />
                        <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                          Facility Access Rules
                        </Text>
                      </View>
                      <Text style={styles.sectionCountBadge}>{formAccess.length} Active</Text>
                    </View>

                    <View style={{ gap: 8, marginTop: 10 }}>
                      {Array.from(new Set(['Freeze Support', ...formAccess])).map((rule) => {
                        const isChecked = formAccess.includes(rule);
                        return (
                          <TouchableOpacity
                            key={rule}
                            onPress={() =>
                              setFormAccess((prev) =>
                                prev.includes(rule)
                                  ? prev.filter((r) => r !== rule)
                                  : [...prev, rule]
                              )
                            }
                            style={[
                              styles.accessRuleCard,
                              {
                                backgroundColor: isChecked
                                  ? isDark ? '#1E293B' : '#FFFFFF'
                                  : isDark ? '#0F172A' : '#FFFFFF',
                                borderColor: isChecked ? '#6366F1' : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            activeOpacity={0.8}
                          >
                            <View style={styles.accessRuleIcon}>
                              <Shield size={15} color="#4F46E5" strokeWidth={2.3} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.accessRuleTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                                {rule}
                              </Text>
                              <Text style={[styles.accessRuleSub, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                {rule === 'Freeze Support'
                                  ? 'Allows temporary membership pause capabilities.'
                                  : 'Custom plan access rule.'}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.accessRuleCheck,
                                {
                                  backgroundColor: isChecked ? '#4F46E5' : 'transparent',
                                  borderColor: isChecked ? '#4F46E5' : isDark ? '#475569' : '#CBD5E1',
                                },
                              ]}
                            >
                              {isChecked && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={styles.inlineAddRow}>
                      <TextInput
                        style={[
                          styles.inputField,
                          {
                            flex: 1,
                            height: 38,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="Add custom access rule..."
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={customAccessInput}
                        onChangeText={setCustomAccessInput}
                      />
                      <TouchableOpacity
                        style={styles.inlineAddBtn}
                        onPress={() => {
                          const val = customAccessInput.trim();
                          if (val) {
                            setFormAccess((prev) => (prev.includes(val) ? prev : [...prev, val]));
                            setCustomAccessInput('');
                          }
                        }}
                        activeOpacity={0.8}
                      >
                        <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Section 2: Included Facility Zones */}
                  <View style={[styles.formSectionBox, { borderBottomWidth: 0, paddingBottom: 4 }]}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionTitleBar, { marginBottom: 0 }]}>
                        <Layers size={15} color="#059669" strokeWidth={2.4} />
                        <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                          Included Facility Zones
                        </Text>
                      </View>
                      <Text style={[styles.sectionCountBadge, { color: '#059669' }]}>
                        {formAreas.length} Selected
                      </Text>
                    </View>

                    <View style={styles.zoneGrid}>
                      {Array.from(
                        new Set([
                          'Gym Floor',
                          'Cardio Zone',
                          'Steam/Sauna',
                          'Group Classes',
                          'Personal Training',
                          'Locker Premium',
                          ...formAreas,
                        ])
                      ).map((priv) => {
                        const isSelected = formAreas.includes(priv);
                        const iconColor = isSelected ? '#FFFFFF' : isDark ? '#94A3B8' : '#475569';
                        const ZoneIcon =
                          priv === 'Gym Floor'
                            ? Dumbbell
                            : priv === 'Cardio Zone'
                            ? HeartPulse
                            : priv === 'Steam/Sauna'
                            ? Flame
                            : priv === 'Group Classes'
                            ? Users
                            : priv === 'Personal Training'
                            ? UserCheck
                            : priv === 'Locker Premium'
                            ? Lock
                            : CheckCircle2;
                        return (
                          <TouchableOpacity
                            key={priv}
                            onPress={() => {
                              if (isSelected) {
                                setFormAreas(formAreas.filter((a) => a !== priv));
                              } else {
                                setFormAreas([...formAreas, priv]);
                              }
                            }}
                            style={[
                              styles.zoneTileBtn,
                              {
                                backgroundColor: isSelected
                                  ? '#059669'
                                  : isDark ? '#1E293B' : '#F8FAFC',
                                borderColor: isSelected
                                  ? '#059669'
                                  : isDark ? '#334155' : '#E2E8F0',
                              },
                            ]}
                            activeOpacity={0.8}
                          >
                            <ZoneIcon size={15} color={iconColor} strokeWidth={2.3} />
                            <Text
                              style={[
                                styles.zoneTileText,
                                { color: isSelected ? '#FFFFFF' : isDark ? '#E2E8F0' : '#334155' },
                              ]}
                              numberOfLines={1}
                            >
                              {priv}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={styles.inlineAddRow}>
                      <TextInput
                        style={[
                          styles.inputField,
                          {
                            flex: 1,
                            height: 38,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            color: isDark ? '#FFFFFF' : '#0F172A',
                          },
                        ]}
                        placeholder="Add custom facility zone..."
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={customAreaInput}
                        onChangeText={setCustomAreaInput}
                      />
                      <TouchableOpacity
                        style={styles.inlineAddBtn}
                        onPress={() => {
                          const val = customAreaInput.trim();
                          if (val) {
                            setFormAreas((prev) => (prev.includes(val) ? prev : [...prev, val]));
                            setCustomAreaInput('');
                          }
                        }}
                        activeOpacity={0.8}
                      >
                        <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}

              {formStep === 4 && (
                <>
                  {/* Hero Summary Card */}
                  <View
                    style={[
                      styles.reviewHeroCard,
                      {
                        backgroundColor: isDark ? '#111827' : '#0F172A',
                        borderColor: isDark ? '#1E293B' : '#0F172A',
                      },
                    ]}
                  >
                    <Text style={styles.reviewHeroKicker}>{formCategory.toUpperCase()}</Text>
                    <Text style={styles.reviewHeroTitle}>{formName.trim()}</Text>
                    <Text style={styles.reviewHeroSub}>
                      {formDurationLabel || `${formDurationDays} Days`} · {formDurationDays} Days Billing Cycle
                    </Text>
                  </View>

                  {/* 3-Column Financial Yield Strip */}
                  <View style={styles.reviewMetricsGrid}>
                    <View
                      style={[
                        styles.reviewMetricTile,
                        {
                          backgroundColor: isDark ? '#111827' : '#F8FAFC',
                          borderColor: isDark ? '#1E293B' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text style={[styles.reviewMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        BASE PRICE
                      </Text>
                      <Text style={[styles.reviewMetricVal, { color: '#059669' }]}>
                        {formatCurrency(parseFloat(formPrice) || 0)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.reviewMetricTile,
                        {
                          backgroundColor: isDark ? '#111827' : '#F8FAFC',
                          borderColor: isDark ? '#1E293B' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text style={[styles.reviewMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        JOINING FEE
                      </Text>
                      <Text style={[styles.reviewMetricVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {formatCurrency(parseFloat(formJoiningFee) || 0)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.reviewMetricTile,
                        {
                          backgroundColor: isDark ? '#111827' : '#F8FAFC',
                          borderColor: isDark ? '#1E293B' : '#E2E8F0',
                        },
                      ]}
                    >
                      <Text style={[styles.reviewMetricLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        ARPU / MO
                      </Text>
                      <Text style={[styles.reviewMetricVal, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>
                        {formatCurrency(
                          Math.round(
                            ((parseFloat(formPrice) || 0) * 30) /
                              (parseInt(formDurationDays, 10) || 30)
                          )
                        )}
                      </Text>
                    </View>
                  </View>

                  {/* Detailed Portfolio Specification */}
                  <View style={[styles.formSectionBox, { borderBottomWidth: 0, paddingBottom: 4 }]}>
                    <View style={styles.sectionTitleBar}>
                      <Sparkles size={15} color="#EA580C" strokeWidth={2.4} />
                      <Text style={[styles.sectionKicker, { color: isDark ? '#F1F5F9' : '#0F172A', marginBottom: 0 }]}>
                        Portfolio Specification
                      </Text>
                    </View>

                    <View style={styles.reviewRow}>
                      <Text style={[styles.reviewLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Target Audience</Text>
                      <Text style={[styles.reviewValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{formAudience}</Text>
                    </View>
                    <View style={styles.reviewRow}>
                      <Text style={[styles.reviewLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Strategic Goal</Text>
                      <Text style={[styles.reviewValue, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>{formGoal}</Text>
                    </View>
                    <View style={styles.reviewRow}>
                      <Text style={[styles.reviewLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Access Rules</Text>
                      <Text style={[styles.reviewValue, { color: isDark ? '#FFFFFF' : '#0F172A', flex: 1, textAlign: 'right', marginLeft: 12 }]}>
                        {formAccess.join(', ') || 'None'}
                      </Text>
                    </View>
                    <View style={[styles.reviewRow, { borderBottomWidth: formDescription.trim() ? 1 : 0 }]}>
                      <Text style={[styles.reviewLabel, { color: isDark ? '#94A3B8' : '#64748B' }]}>Facility Zones</Text>
                      <Text style={[styles.reviewValue, { color: isDark ? '#FFFFFF' : '#0F172A', flex: 1, textAlign: 'right', marginLeft: 12 }]}>
                        {formAreas.join(', ') || 'Standard'}
                      </Text>
                    </View>
                    {formDescription.trim() ? (
                      <View style={{ paddingTop: 8 }}>
                        <Text style={[styles.reviewLabel, { color: isDark ? '#94A3B8' : '#64748B', marginBottom: 4 }]}>
                          Overview
                        </Text>
                        <Text style={[styles.reviewValue, { color: isDark ? '#E2E8F0' : '#334155', fontWeight: '600', lineHeight: 17 }]}>
                          {formDescription.trim()}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </>
              )}
            </ScrollView>

            {/* Form Footer Bar (Back / Cancel + Continue / Publish) */}
            <View
              style={[
                styles.formFooterBar,
                {
                  borderTopColor: isDark ? '#1E293B' : '#F1F5F9',
                  paddingBottom: Math.max(insets.bottom, 16),
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.formCancelBtn,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
                onPress={formStep === 1 ? () => !formSubmitting && onClose() : () => setFormStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                activeOpacity={0.8}
              >
                <Text style={[styles.formCancelBtnText, { color: isDark ? '#CBD5E1' : '#475569' }]}>
                  {formStep === 1 ? 'Cancel' : '← Back'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.formSaveBtn}
                onPress={formStep === 4 ? handleSavePlan : handleNextFormStep}
                disabled={formSubmitting}
                activeOpacity={0.85}
              >
                {formSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : formStep === 4 ? (
                  <>
                    <CheckCircle2 size={15} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={styles.formSaveBtnText}>
                      {mode === 'edit' ? 'Save Changes' : 'Publish Plan'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.formSaveBtnText}>Continue</Text>
                    <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.4} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );

  const successModalEl = (
    <PlanCreatedSuccessModal
      visible={successModalVisible}
      data={successModalData}
      isDark={isDark}
      inline={inline}
      onClose={() => {
        setSuccessModalVisible(false);
        setSuccessModalData(null);
      }}
    />
  );

  if (inline) {
    return (
      <>
        {isRendered ? sheetContent : null}
        {successModalEl}
      </>
    );
  }

  return (
    <>
      {isRendered ? (
        <Modal visible={isRendered} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
          {sheetContent}
        </Modal>
      ) : null}
      {successModalEl}
    </>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dragHandleBar: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  squareCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formSheetContainer: {
    height: '92%',
    justifyContent: 'flex-end',
  },
  formSheet: {
    height: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  formKicker: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 1.1,
  },
  stepPillBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stepPillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.6,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.35,
    marginTop: 4,
  },
  formSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  stepProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  stepProgressSegment: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
  },
  formErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  formErrorText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginBottom: 6,
  },
  inputField: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontSize: 13.5,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  zoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 10,
  },
  zoneTileBtn: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  zoneTileText: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  chipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  formFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  formCancelBtn: {
    flex: 0.8,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  formSaveBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#EA580C',
  },
  formSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  inlineAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  inlineAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arpuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  arpuValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  arpuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  reviewLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  reviewValue: {
    fontSize: 12,
    fontWeight: '800',
  },
  dropdownTriggerBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownTriggerText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  dropdownMenuPanel: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  dropdownMenuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  dropdownMenuOptionText: {
    fontSize: 13,
  },
  dropdownCustomDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  formSectionBox: {
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  sectionTitleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionKicker: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.15,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionCountBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  durationTile: {
    flexBasis: '47%',
    flexGrow: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: 1.5,
  },
  durationTileTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  durationTileSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  accessRuleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  accessRuleIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessRuleTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  accessRuleSub: {
    fontSize: 10.5,
    fontWeight: '500',
    marginTop: 1,
  },
  accessRuleCheck: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewHeroCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  reviewHeroKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: '#F97316',
    letterSpacing: 1.1,
  },
  reviewHeroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 4,
  },
  reviewHeroSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 3,
  },
  reviewMetricsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  reviewMetricTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  reviewMetricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  reviewMetricVal: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 4,
  },
});

export default PlanFormModal;
