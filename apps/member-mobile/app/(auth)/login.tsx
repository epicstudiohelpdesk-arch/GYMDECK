/**
 * GymDeck Member Mobile - Unified Auth Screen (Log In & Sign Up)
 *
 * Matches the Owner Mobile curved vibrant header & pill slider aesthetic:
 * - Single still screen: switching tabs replaces form contents in-place
 * - Curved vibrant #EA4303 header with Member badge and abstract geometry
 * - Capsule segmented switcher [ Log In | Sign Up ]
 * - Clean rounded inputs with left icons, eye toggle, and subtle micro-shake
 * - Signature "Swipe to Login" / "Swipe to Sign up" slider button
 * - Preserves full member authService, validation, and onboarding routing
 */

import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  Mail,
  Lock,
  Check,
  AlertCircle,
  Building2,
  User,
  Phone,
  CheckCircle2,
  QrCode,
} from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { authService } from '../../src/services/api';
import { LoginSchema, SignupSchema } from '../../src/validation';
import { AppError } from '../../src/errors';
import { useNetworkStatus } from '../../src/hooks';
import {
  CurvedAuthHeader,
  AuthSegmentedTabs,
  AuthField,
  AuthFieldRef,
  MemberPrimaryButton,
  AuthTab,
} from '../../src/components/auth';
import { GymQrScannerModal } from '../../src/components/auth/GymQrScannerModal';

interface MemberAuthScreenProps {
  initialTab?: AuthTab;
}

export default function MemberAuthScreen({ initialTab }: MemberAuthScreenProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { setSession, setPendingVerificationEmail, setOnboarded } = useAuthStore();
  const { isConnected } = useNetworkStatus();

  const startingTab: AuthTab =
    initialTab || (params.tab === 'signup' ? 'signup' : 'login');
  const [activeTab, setActiveTab] = useState<AuthTab>(startingTab);

  const [localError, setLocalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Login State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Signup State
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gymCode, setGymCode] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Field Refs for subtle micro-shake
  const loginEmailRef = useRef<AuthFieldRef>(null);
  const loginPasswordRef = useRef<AuthFieldRef>(null);

  const fullNameRef = useRef<AuthFieldRef>(null);
  const signupEmailRef = useRef<AuthFieldRef>(null);
  const phoneRef = useRef<AuthFieldRef>(null);
  const signupPasswordRef = useRef<AuthFieldRef>(null);
  const confirmPasswordRef = useRef<AuthFieldRef>(null);

  // Gym Affiliation QR Scanner State
  const [qrScannerOpen, setQrScannerOpen] = useState(false);

  const passwordCriteria = useMemo(() => {
    return {
      hasLength: signupPassword.length >= 8,
      hasUppercase: /[A-Z]/.test(signupPassword),
      hasNumber: /[0-9]/.test(signupPassword),
      hasSpecial: /[^A-Za-z0-9]/.test(signupPassword),
      passwordsMatch: signupPassword.length > 0 && signupPassword === confirmPassword,
    };
  }, [signupPassword, confirmPassword]);

  const handleTabChange = (tab: AuthTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setLocalError(null);
    setFieldErrors({});
  };

  const handleLogin = async () => {
    if (isSubmitting) return;
    setLocalError(null);
    setFieldErrors({});

    const trimmedEmail = loginEmail.trim();
    let hasMissing = false;
    if (!trimmedEmail) {
      loginEmailRef.current?.shake();
      hasMissing = true;
    }
    if (!loginPassword) {
      loginPasswordRef.current?.shake();
      hasMissing = true;
    }
    if (hasMissing) {
      setLocalError('Please enter your email and password.');
      return;
    }

    if (!isConnected) {
      setLocalError('Internet connection is required to sign in.');
      return;
    }

    const validation = LoginSchema.safeParse({ email: trimmedEmail, password: loginPassword });
    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        if (err.path[0]) nextErrors[String(err.path[0])] = err.message;
      });
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const { user, tokens } = await authService.login({
        email: validation.data.email,
        password: validation.data.password,
      });
      await setSession(user, tokens);
      if (!user.emailVerified) {
        setPendingVerificationEmail(user.email);
        router.replace('/(auth)/verify-email');
      } else if (!user.onboardingCompleted) {
        setOnboarded(false);
        router.replace('/(onboarding)/setup');
      } else {
        setOnboarded(true);
        router.replace('/(main)/(tabs)');
      }
    } catch (err) {
      const appErr = AppError.fromUnknown(err);
      if (appErr.validationErrors) {
        const nextErrors: Record<string, string> = {};
        Object.entries(appErr.validationErrors).forEach(([k, v]) => {
          nextErrors[k] = v[0];
        });
        setFieldErrors(nextErrors);
      }
      setLocalError(appErr.userMessage || 'Unable to sign in. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignup = async () => {
    if (isSubmitting) return;
    setLocalError(null);
    setFieldErrors({});

    const trimmedName = fullName.trim();
    const trimmedEmail = signupEmail.trim();
    const trimmedPhone = phone.trim();
    const missingErrors: Record<string, string> = {};

    if (!trimmedName) {
      fullNameRef.current?.shake();
      missingErrors.fullName = 'Full name is required';
    }
    if (!trimmedEmail) {
      signupEmailRef.current?.shake();
      missingErrors.email = 'Email address is required';
    }
    if (!trimmedPhone) {
      phoneRef.current?.shake();
      missingErrors.phone = 'Phone number is required';
    }
    if (!signupPassword) {
      signupPasswordRef.current?.shake();
      missingErrors.password = 'Password is required';
    }
    if (!confirmPassword) {
      confirmPasswordRef.current?.shake();
      missingErrors.confirmPassword = 'Please confirm your password';
    }

    if (Object.keys(missingErrors).length > 0) {
      setFieldErrors(missingErrors);
      setLocalError('Please complete all required fields to create your account.');
      return;
    }

    if (!isConnected) {
      setLocalError('Internet connection is required to create an account.');
      return;
    }

    const validation = SignupSchema.safeParse({
      fullName: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      gymCode: gymCode.trim() ? gymCode.trim().toUpperCase() : undefined,
      password: signupPassword,
      confirmPassword,
      agreeToTerms: true,
    });

    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        if (err.path[0]) nextErrors[String(err.path[0])] = err.message;
      });
      setFieldErrors(nextErrors);
      if (nextErrors.phone) phoneRef.current?.shake();
      if (nextErrors.password) signupPasswordRef.current?.shake();
      if (nextErrors.confirmPassword) confirmPasswordRef.current?.shake();
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.signup({
        fullName: validation.data.fullName,
        email: validation.data.email,
        phone: validation.data.phone,
        gymCode: validation.data.gymCode,
        password: validation.data.password,
        confirmPassword: validation.data.confirmPassword,
        agreeToTerms: true,
      });

      // Redirect to Sign In with email prefilled so user only enters password
      setLoginEmail(validation.data.email);
      setLoginPassword('');
      setSignupPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      setLocalError(null);
      setActiveTab('login');
    } catch (err) {
      const appErr = AppError.fromUnknown(err);
      if (appErr.validationErrors) {
        const nextErrors: Record<string, string> = {};
        Object.entries(appErr.validationErrors).forEach(([k, v]) => {
          nextErrors[k] = v[0];
        });
        setFieldErrors(nextErrors);
      }
      setLocalError(appErr.userMessage || 'Unable to create your member account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.root}
    >
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      >
        <CurvedAuthHeader
          title={activeTab === 'login' ? 'Welcome Back' : 'Join Your Gym'}
          subtitle={
            activeTab === 'login'
              ? 'Sign in to access your digital pass, workouts & attendance'
              : 'Create your member profile and link your gym code'
          }
        />

        <View style={styles.formSheet}>
          <AuthSegmentedTabs activeTab={activeTab} onTabChange={handleTabChange} />

          {localError && (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color="#F87171" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.errorBannerText}>{localError}</Text>
            </View>
          )}

          {activeTab === 'login' ? (
            <View>
              <AuthField
                ref={loginEmailRef}
                label="Email Address"
                placeholder="member@gymdeck.com"
                value={loginEmail}
                onChangeText={(text) => {
                  setLoginEmail(text);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                  if (localError) setLocalError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                errorText={fieldErrors.email}
                icon={<Mail size={18} color="#71717A" />}
              />

              <AuthField
                ref={loginPasswordRef}
                label="Password"
                placeholder="••••••••"
                value={loginPassword}
                onChangeText={(text) => {
                  setLoginPassword(text);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                  if (localError) setLocalError(null);
                }}
                isPassword
                errorText={fieldErrors.password}
                icon={<Lock size={18} color="#71717A" />}
              />

              <View style={styles.optionsRow}>
                <TouchableOpacity
                  style={styles.rememberRow}
                  onPress={() => setRememberMe(!rememberMe)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                    {rememberMe && <Check size={12} color="#111318" strokeWidth={3} />}
                  </View>
                  <Text style={styles.rememberText}>Remember me</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.push('/(auth)/forgot-password')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.forgotLink}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>

              <MemberPrimaryButton
                label="Sign In"
                onPress={handleLogin}
                isSubmitting={isSubmitting}
              />
            </View>
          ) : (
            <View>
              <AuthField
                ref={fullNameRef}
                label="Full Name *"
                placeholder="Alex Morgan"
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                }}
                autoCapitalize="words"
                errorText={fieldErrors.fullName}
                icon={<User size={18} color="#71717A" />}
              />

              <AuthField
                ref={signupEmailRef}
                label="Email Address *"
                placeholder="member@gymdeck.com"
                value={signupEmail}
                onChangeText={(text) => {
                  setSignupEmail(text);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                errorText={fieldErrors.email}
                icon={<Mail size={18} color="#71717A" />}
              />

              <AuthField
                ref={phoneRef}
                label="Phone Number *"
                placeholder="+91 98765 43210"
                value={phone}
                onChangeText={(text) => {
                  setPhone(text);
                  if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                }}
                keyboardType="phone-pad"
                errorText={fieldErrors.phone}
                icon={<Phone size={18} color="#71717A" />}
              />

              <AuthField
                label="Gym Affiliation Code (Optional)"
                placeholder="e.g. GD-8821"
                value={gymCode}
                onChangeText={(text) => setGymCode(text.toUpperCase())}
                autoCapitalize="characters"
                icon={<Building2 size={18} color="#71717A" />}
                rightAccessory={
                  <TouchableOpacity
                    style={styles.qrScanBtn}
                    onPress={() => setQrScannerOpen(true)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Scan gym affiliation QR code"
                  >
                    <QrCode size={18} color="#D4F74E" strokeWidth={2.2} />
                  </TouchableOpacity>
                }
              />

              <AuthField
                ref={signupPasswordRef}
                label="Password *"
                placeholder="Create a strong password"
                value={signupPassword}
                onChangeText={(text) => {
                  setSignupPassword(text);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                isPassword
                errorText={fieldErrors.password}
                icon={<Lock size={18} color="#71717A" />}
              />

              <AuthField
                ref={confirmPasswordRef}
                label="Confirm Password *"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (fieldErrors.confirmPassword)
                    setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }}
                isPassword
                errorText={fieldErrors.confirmPassword}
                icon={<Lock size={18} color="#71717A" />}
              />

              {signupPassword.length > 0 && (
                <View style={styles.criteriaBox}>
                  <CriteriaItem met={passwordCriteria.hasLength} text="At least 8 characters" />
                  <CriteriaItem met={passwordCriteria.hasUppercase} text="One uppercase letter" />
                  <CriteriaItem met={passwordCriteria.hasNumber} text="One number" />
                  <CriteriaItem met={passwordCriteria.hasSpecial} text="One special character" />
                  <CriteriaItem met={passwordCriteria.passwordsMatch} text="Passwords match" />
                </View>
              )}

              <MemberPrimaryButton
                label="Create Account"
                onPress={handleSignup}
                isSubmitting={isSubmitting}
              />
            </View>
          )}

          {/* Footer Navigation (Switches In-Place Without Page Navigation) */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>
              {activeTab === 'login'
                ? "Don't have an account? "
                : 'Already have an account? '}
            </Text>
            <TouchableOpacity
              onPress={() =>
                handleTabChange(activeTab === 'login' ? 'signup' : 'login')
              }
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={
                activeTab === 'login' ? 'Create an account' : 'Log In'
              }
            >
              <Text style={styles.switchLink}>
                {activeTab === 'login' ? 'Create an account' : 'Log In'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Gym Affiliation QR Scanner Modal (matches Owner Mobile QrScannerModal) */}
      <GymQrScannerModal
        visible={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onCodeScanned={(code) => setGymCode(code)}
      />
    </KeyboardAvoidingView>
  );
}

const CriteriaItem: React.FC<{ met: boolean; text: string }> = ({ met, text }) => (
  <View style={styles.criteriaRow}>
    <CheckCircle2 size={13} color={met ? '#D4F74E' : '#71717A'} />
    <Text style={[styles.criteriaText, met && styles.criteriaTextMet]}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121315',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#D4F74E',
  },
  formSheet: {
    flex: 1,
    backgroundColor: '#121315',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -28,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 42,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#FCA5A5',
    fontWeight: '500',
    lineHeight: 18,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    marginTop: 2,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#3F3F46',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkboxChecked: {
    backgroundColor: '#D4F74E',
    borderColor: '#D4F74E',
  },
  rememberText: {
    fontSize: 13,
    color: '#A1A1AA',
    fontWeight: '500',
  },
  forgotLink: {
    fontSize: 13,
    color: '#D4F74E',
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
    color: '#A1A1AA',
    fontWeight: '400',
  },
  switchLink: {
    fontSize: 14,
    color: '#D4F74E',
    fontWeight: '700',
  },
  criteriaBox: {
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 6,
  },
  criteriaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  criteriaText: {
    fontSize: 12,
    color: '#71717A',
    fontWeight: '500',
  },
  criteriaTextMet: {
    color: '#D4F74E',
    fontWeight: '600',
  },
  qrScanBtn: {
    paddingLeft: 10,
    marginLeft: 8,
    borderLeftWidth: 1,
    borderLeftColor: '#27272A',
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
