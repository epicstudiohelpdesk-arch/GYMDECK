/**
 * GymDeck Member Mobile - Reset Password Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) athletic theme.
 */

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Lock, CheckCircle, AlertCircle, ArrowRight } from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { authService } from '../../src/services/api';
import { OtpInputField } from '../../src/components';
import { ResetPasswordSchema } from '../../src/validation';
import { AppError } from '../../src/errors';
import { useNetworkStatus } from '../../src/hooks';
import {
  CurvedAuthHeader,
  AuthField,
  AuthFieldRef,
  MemberPrimaryButton,
} from '../../src/components/auth';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const pendingVerificationEmail = useAuthStore(
    (state) => state.pendingVerificationEmail
  );
  const { isConnected } = useNetworkStatus();

  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const passwordRef = useRef<AuthFieldRef>(null);
  const confirmRef = useRef<AuthFieldRef>(null);
  const email = pendingVerificationEmail || '';

  const handleResetPassword = async () => {
    if (loading) return;
    setLocalError(null);
    setFieldErrors({});

    if (!isConnected) {
      setLocalError('Internet connection is required to reset your password.');
      return;
    }

    const validation = ResetPasswordSchema.safeParse({
      otp,
      password,
      confirmPassword,
    });

    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      validation.error.errors.forEach((err) => {
        if (err.path[0]) nextErrors[String(err.path[0])] = err.message;
      });
      setFieldErrors(nextErrors);
      if (nextErrors.password) passwordRef.current?.shake();
      if (nextErrors.confirmPassword) confirmRef.current?.shake();
      if (nextErrors.otp) setLocalError(nextErrors.otp);
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({
        email,
        otp: validation.data.otp,
        password: validation.data.password,
        confirmPassword: validation.data.confirmPassword,
      });
      setIsSuccess(true);
    } catch (err) {
      const appErr = AppError.fromUnknown(err);
      setLocalError(appErr.userMessage || 'Unable to reset password. Please check your code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <CurvedAuthHeader
        title="Set New Password"
        subtitle="Enter the 6-digit recovery code and choose a strong password"
        showBack
        onBack={() => router.back()}
      />

      <View style={styles.formSheet}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          {localError && (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color="#F87171" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.errorBannerText}>{localError}</Text>
            </View>
          )}

          {isSuccess ? (
            <View style={styles.successCard}>
              <View style={styles.iconCircle}>
                <CheckCircle size={32} color="#D4F74E" />
              </View>
              <Text style={styles.successTitle}>Password Updated</Text>
              <Text style={styles.successBody}>
                Your GymDeck member password has been reset. You can now sign in with your new credentials.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.replace('/(auth)/login')}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Return to Sign In</Text>
                <ArrowRight size={18} color="#111318" strokeWidth={2.2} style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              {Boolean(email) && (
                <View style={styles.emailPill}>
                  <Text style={styles.emailPillText}>Recovery for {email}</Text>
                </View>
              )}

              <View style={styles.otpContainer}>
                <Text style={styles.otpLabel}>6-Digit Verification Code</Text>
                <OtpInputField
                  value={otp}
                  onChange={(text: string) => {
                    setOtp(text);
                    if (fieldErrors.otp) setFieldErrors((p) => ({ ...p, otp: '' }));
                    if (localError) setLocalError(null);
                  }}
                  hasError={Boolean(fieldErrors.otp)}
                />
              </View>

              <AuthField
                ref={passwordRef}
                label="New Password"
                placeholder="Min 8 chars, uppercase, number & symbol"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                isPassword
                errorText={fieldErrors.password}
                icon={<Lock size={18} color="#71717A" />}
              />

              <AuthField
                ref={confirmRef}
                label="Confirm New Password"
                placeholder="Re-enter new password"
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

              <MemberPrimaryButton
                label="Reset Password"
                onPress={handleResetPassword}
                isSubmitting={loading}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#D4F74E',
  },
  flex: {
    flex: 1,
  },
  formSheet: {
    flex: 1,
    backgroundColor: '#121315',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 42,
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
  emailPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(212, 247, 78, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.28)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 18,
  },
  emailPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#D4F74E',
  },
  otpContainer: {
    marginBottom: 14,
  },
  otpLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E4E4E7',
    marginBottom: 8,
  },
  successCard: {
    backgroundColor: '#1A1C20',
    borderWidth: 1,
    borderColor: '#272A30',
    borderRadius: 18,
    alignItems: 'center',
    padding: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(212, 247, 78, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  successBody: {
    fontSize: 14,
    color: '#A1A1AA',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4F74E',
    borderRadius: 14,
    height: 54,
    width: '100%',
  },
  primaryBtnText: {
    color: '#111318',
    fontSize: 16,
    fontWeight: '700',
  },
});
