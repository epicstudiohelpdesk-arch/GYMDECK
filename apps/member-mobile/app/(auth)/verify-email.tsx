/**
 * GymDeck Member Mobile - Email OTP Verification Screen
 * Matte Charcoal (#121315) + Volt-Lime (#D4F74E) athletic theme.
 */

import React, { useState, useEffect } from 'react';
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
import { MailCheck, RotateCcw, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react-native';
import { useAuthStore } from '../../src/store';
import { authService } from '../../src/services/api';
import { OtpInputField } from '../../src/components';
import { AppError } from '../../src/errors';
import { useNetworkStatus } from '../../src/hooks';
import { CurvedAuthHeader, MemberPrimaryButton } from '../../src/components/auth';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { setSession, pendingVerificationEmail } = useAuthStore();
  const { isConnected } = useNetworkStatus();

  const [otp, setOtp] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  const email = pendingVerificationEmail || 'your email address';

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    if (loading) return;
    setLocalError(null);
    setSuccessMessage(null);

    if (otp.length !== 6) {
      setLocalError('Please enter all 6 digits of the verification code.');
      return;
    }

    if (!isConnected) {
      setLocalError('Internet connection is required to verify your email.');
      return;
    }

    setLoading(true);
    try {
      const { user, tokens } = await authService.verifyEmail(
        pendingVerificationEmail || '',
        otp
      );
      await setSession(user, tokens);
      if (user.gymId) {
        router.replace('/');
      } else {
        router.replace('/(onboarding)/welcome');
      }
    } catch (err) {
      const appErr = AppError.fromUnknown(err);
      setLocalError(appErr.userMessage || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setLocalError(null);
    setSuccessMessage(null);

    if (!isConnected) {
      setLocalError('Internet connection is required to resend verification code.');
      return;
    }

    setResending(true);
    try {
      await authService.resendOtp(pendingVerificationEmail || '');
      setSuccessMessage('A fresh 6-digit verification code has been sent.');
      setCooldown(60);
    } catch (err) {
      const appErr = AppError.fromUnknown(err);
      setLocalError(appErr.userMessage || 'Could not resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <CurvedAuthHeader
        title="Verify Your Email"
        subtitle="Enter the 6-digit confirmation code sent to your inbox"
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
          <View style={styles.emailChip}>
            <MailCheck size={16} color="#D4F74E" />
            <Text style={styles.emailChipText} numberOfLines={1}>
              {email}
            </Text>
          </View>

          {localError && (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color="#F87171" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.errorBannerText}>{localError}</Text>
            </View>
          )}

          {successMessage && (
            <View style={styles.successBanner}>
              <CheckCircle2 size={16} color="#D4F74E" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.successBannerText}>{successMessage}</Text>
            </View>
          )}

          <View style={styles.otpContainer}>
            <Text style={styles.otpLabel}>6-Digit Verification Code</Text>
            <OtpInputField
              value={otp}
              onChange={(text: string) => {
                setOtp(text);
                if (localError) setLocalError(null);
              }}
            />
          </View>

          <MemberPrimaryButton
            label="Verify Email"
            onPress={handleVerify}
            isSubmitting={loading}
          />

          <TouchableOpacity
            style={styles.resendBtn}
            onPress={handleResendOtp}
            disabled={cooldown > 0 || resending}
            activeOpacity={0.7}
          >
            <RotateCcw size={14} color={cooldown > 0 ? '#71717A' : '#D4F74E'} />
            <Text style={[styles.resendText, cooldown > 0 && styles.resendTextDisabled]}>
              {resending
                ? 'Sending new code...'
                : cooldown > 0
                ? `Resend code in ${cooldown}s`
                : 'Resend verification code'}
            </Text>
          </TouchableOpacity>

          {__DEV__ && (
            <TouchableOpacity
              style={styles.demoBtn}
              onPress={() => {
                setOtp('123456');
                setLocalError(null);
              }}
              activeOpacity={0.75}
            >
              <Sparkles size={13} color="#D4F74E" />
              <Text style={styles.demoBtnText}>Autofill Demo OTP (123456)</Text>
            </TouchableOpacity>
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
  emailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(212, 247, 78, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.28)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    gap: 8,
    marginBottom: 22,
    maxWidth: '100%',
  },
  emailChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4F74E',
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(212, 247, 78, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 247, 78, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  successBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#D4F74E',
    fontWeight: '500',
    lineHeight: 18,
  },
  otpContainer: {
    marginBottom: 20,
  },
  otpLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E4E4E7',
    marginBottom: 8,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingVertical: 8,
    gap: 7,
  },
  resendText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4F74E',
  },
  resendTextDisabled: {
    color: '#71717A',
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingVertical: 8,
    gap: 6,
  },
  demoBtnText: {
    fontSize: 12,
    color: '#D4F74E',
    fontWeight: '600',
  },
});
