/**
 * GymDeck Member Mobile - Centralized Application Configuration
 * 
 * NOTE: Only PUBLIC, non-sensitive configuration is included here.
 * Never embed API keys, secrets, or database passwords in mobile bundles.
 */

import { NativeModules, Platform } from 'react-native';

export type Environment = 'development' | 'testing' | 'production';

export interface AppConfig {
  env: Environment;
  api: {
    baseUrl: string;
    version: string;
    timeoutMs: number;
    retryLimit: number;
  };
  features: {
    enableBiometrics: boolean;
    enablePushNotifications: boolean;
    enableOfflineCache: boolean;
    enablePerformanceTelemetry: boolean;
    enableDebugLogger: boolean;
  };
  storage: {
    mmkvInstanceId: string;
    keychainService: string;
  };
  app: {
    name: string;
    version: string;
    buildNumber: string;
    bundleId: string;
    supportEmail: string;
  };
}

const getEnvironment = (): Environment => {
  if (__DEV__) {
    return 'development';
  }
  // Can be controlled by process.env.APP_ENV in CI/EAS builds
  return 'production';
};

const getDevApiBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
  if (scriptURL) {
    const match = scriptURL.match(/^https?:\/\/([^/:]+)/i);
    if (match?.[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
      return `http://${match[1]}:3001`;
    }
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3001';
  }
  return 'http://192.168.31.68:3001';
};

const currentEnv = getEnvironment();

const envConfigs: Record<Environment, AppConfig> = {
  development: {
    env: 'development',
    api: {
      baseUrl: getDevApiBaseUrl(),
      version: 'v1',
      timeoutMs: 10000,
      retryLimit: 2,
    },
    features: {
      enableBiometrics: true,
      enablePushNotifications: true,
      enableOfflineCache: true,
      enablePerformanceTelemetry: true,
      enableDebugLogger: true,
    },
    storage: {
      mmkvInstanceId: 'gymdeck_member_dev_storage',
      keychainService: 'com.gymdeck.member.dev',
    },
    app: {
      name: 'GymDeck Member (Dev)',
      version: '1.0.0',
      buildNumber: '1',
      bundleId: 'com.gymdeck.member.dev',
      supportEmail: 'support@gymdeck.com',
    },
  },
  testing: {
    env: 'testing',
    api: {
      baseUrl: process.env.EXPO_PUBLIC_API_URL || 'https://staging-api.gymdeck.com',
      version: 'v1',
      timeoutMs: 15000,
      retryLimit: 2,
    },
    features: {
      enableBiometrics: true,
      enablePushNotifications: true,
      enableOfflineCache: true,
      enablePerformanceTelemetry: true,
      enableDebugLogger: true,
    },
    storage: {
      mmkvInstanceId: 'gymdeck_member_test_storage',
      keychainService: 'com.gymdeck.member.test',
    },
    app: {
      name: 'GymDeck Member (Test)',
      version: '1.0.0',
      buildNumber: '1',
      bundleId: 'com.gymdeck.member.test',
      supportEmail: 'support@gymdeck.com',
    },
  },
  production: {
    env: 'production',
    api: {
      baseUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.gymdeck.com',
      version: 'v1',
      timeoutMs: 20000,
      retryLimit: 3,
    },
    features: {
      enableBiometrics: true,
      enablePushNotifications: true,
      enableOfflineCache: true,
      enablePerformanceTelemetry: false,
      enableDebugLogger: false,
    },
    storage: {
      mmkvInstanceId: 'gymdeck_member_app_storage',
      keychainService: 'com.gymdeck.member',
    },
    app: {
      name: 'GymDeck Member',
      version: '1.0.0',
      buildNumber: '1',
      bundleId: 'com.gymdeck.member',
      supportEmail: 'support@gymdeck.com',
    },
  },
};

export const Config: AppConfig = envConfigs[currentEnv];
export default Config;
