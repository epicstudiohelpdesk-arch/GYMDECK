/**
 * GymDeck Central Web — Frontend API Client & Permission Navigation Unit Tests
 */

import { CentralApiClient, CentralApiError } from '../src/api/centralClient';
import { getVisibleNavItems } from '../src/auth/permissions';
import { CentralPermission } from '../src/types/central';

const assert = {
  strictEqual<T>(actual: T, expected: T, message?: string): void {
    if (actual !== expected) {
      throw new Error(message || `Expected ${String(expected)}, got ${String(actual)}`);
    }
  },
  deepStrictEqual<T>(actual: T, expected: T, message?: string): void {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
      );
    }
  },
  async rejects(fn: () => Promise<unknown>, check: (err: unknown) => boolean): Promise<void> {
    try {
      await fn();
    } catch (err) {
      if (!check(err)) {
        throw new Error(`Rejection did not match predicate: ${String(err)}`);
      }
      return;
    }
    throw new Error('Expected promise to reject, but it resolved');
  },
};

async function run(): Promise<void> {
  console.log('🧪 Running GymDeck Central Web Unit Tests...');

  // 1. Permission-aware navigation filtering
  const analystPerms: CentralPermission[] = [
    'central.overview.read',
    'central.installations.read',
    'central.owners.read',
    'central.gyms.read',
    'central.ads.read',
    'central.releases.read',
    'central.health.read',
  ];
  const analystNav = getVisibleNavItems(analystPerms).map((i) => i.id);
  assert.deepStrictEqual(analystNav, [
    'overview',
    'installations',
    'owners',
    'gyms',
    'ad-studio',
    'distribution',
    'engineering',
  ]);
  assert.strictEqual(analystNav.includes('administration'), false);
  assert.strictEqual(analystNav.includes('content'), false);

  const marketingPerms: CentralPermission[] = [
    'central.overview.read',
    'central.ads.read',
    'central.ads.manage',
    'central.ads.publish',
    'central.content.manage',
  ];
  const marketingNav = getVisibleNavItems(marketingPerms).map((i) => i.id);
  assert.deepStrictEqual(marketingNav, ['overview', 'ad-studio', 'distribution', 'content']);

  // 2. CentralApiClient: CSRF injection, cache: 'no-store', and single-flight refresh
  let refreshCalls = 0;
  let overviewCalls = 0;
  let capturedCsrfOnPost: string | undefined;
  let capturedCacheMode: RequestCache | undefined;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    capturedCacheMode = init?.cache;
    const headers = (init?.headers ?? {}) as Record<string, string>;

    if (url.endsWith('/v1/central/auth/mfa/setup')) {
      capturedCsrfOnPost = headers['x-central-csrf-token'];
      return new Response(
        JSON.stringify({
          success: true,
          data: { otpAuthUri: 'otpauth://totp/test', manualEntrySecret: 'ABC', issuer: 'GymDeck Central' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/v1/central/overview')) {
      overviewCalls += 1;
      if (headers.Authorization === 'Bearer expired-access') {
        return new Response(
          JSON.stringify({ success: false, error: { domain: 'AUTH', message: 'Expired', statusCode: 401 } }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            generatedAt: '2026-12-02T00:00:00.000Z',
            windowDays: 30,
            summary: {
              registeredOwners: 0,
              registeredGyms: 0,
              installations: {
                total: 0,
                test: 0,
                production: 0,
                latestActivityAt: null,
                byApplication: {
                  DESKTOP: { total: 0, test: 0, production: 0 },
                  OWNER_MOBILE: { total: 0, test: 0, production: 0 },
                  MEMBER_MOBILE: { total: 0, test: 0, production: 0 },
                },
              },
            },
            applications: [],
            versionDistribution: [],
            trends: { owners: [], gyms: [], installations: [] },
            recentActivity: { items: [], pagination: { limit: 10, offset: 0, total: 0 } },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.endsWith('/v1/central/auth/refresh')) {
      refreshCalls += 1;
      return new Response(
        JSON.stringify({
          success: true,
          data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh', expiresInSeconds: 900 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.endsWith('/v1/central/auth/logout')) {
      return new Response(JSON.stringify({ success: true, data: { loggedOut: true } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    return new Response(null, { status: 404 });
  };

  let expiredNotified = 0;
  const client = new CentralApiClient({
    baseUrl: 'http://localhost:3001',
    fetchImpl: mockFetch,
    onSessionExpired: () => {
      expiredNotified += 1;
    },
  });

  client.setSessionTokens({
    accessToken: 'expired-access',
    refreshToken: 'refresh-1',
    csrfToken: 'csrf-token-xyz',
  });

  // Mutating request includes x-central-csrf-token and cache: 'no-store'
  await client.setupMfa();
  assert.strictEqual(capturedCsrfOnPost, 'csrf-token-xyz');
  assert.strictEqual(capturedCacheMode, 'no-store');

  // Two simultaneous requests with expired access token -> ONLY ONE refresh call!
  const [ov1, ov2] = await Promise.all([
    client.getExecutiveOverview(),
    client.getExecutiveOverview(),
  ]);
  assert.strictEqual(refreshCalls, 1, 'Single-flight refresh must coalesce concurrent 401s');
  assert.strictEqual(overviewCalls, 4);
  assert.strictEqual(ov1.windowDays, 30);
  assert.strictEqual(ov2.windowDays, 30);

  // Logout clears tokens
  await client.logout();
  assert.strictEqual(client.hasActiveTokens(), false);

  // Failed refresh triggers onSessionExpired and stops without looping
  const failClient = new CentralApiClient({
    baseUrl: 'http://localhost:3001',
    fetchImpl: async () =>
      new Response(
        JSON.stringify({ success: false, error: { domain: 'AUTH', message: 'Revoked', statusCode: 401 } }),
        { status: 401, headers: { 'content-type': 'application/json' } }
      ),
    onSessionExpired: () => {
      expiredNotified += 1;
    },
  });
  failClient.setSessionTokens({
    accessToken: 'bad',
    refreshToken: 'bad-refresh',
    csrfToken: 'csrf',
  });
  await assert.rejects(() => failClient.getMe(), (err: unknown) => {
    return err instanceof CentralApiError && err.statusCode === 401;
  });
  assert.strictEqual(expiredNotified, 1);
  assert.strictEqual(failClient.hasActiveTokens(), false);

  // Non-idempotent POST must NOT trigger refresh-and-replay on 401
  let postRefreshCalls = 0;
  const noRetryPostClient = new CentralApiClient({
    baseUrl: 'http://localhost:3001',
    fetchImpl: async (input) => {
      if (String(input).endsWith('/v1/central/auth/refresh')) {
        postRefreshCalls += 1;
      }
      return new Response(
        JSON.stringify({ success: false, error: { domain: 'AUTH', message: 'Expired', statusCode: 401 } }),
        { status: 401, headers: { 'content-type': 'application/json' } }
      );
    },
  });
  noRetryPostClient.setSessionTokens({
    accessToken: 'expired',
    refreshToken: 'refresh-1',
    csrfToken: 'csrf',
  });
  await assert.rejects(() => noRetryPostClient.enableMfa('123456'), (err: unknown) => {
    return err instanceof CentralApiError && err.statusCode === 401;
  });
  assert.strictEqual(postRefreshCalls, 0, 'Non-idempotent POST must not auto-replay via refresh');

  // Phase D3: Installation Intelligence & Device Registry client methods
  const capturedUrls: string[] = [];
  const d3Client = new CentralApiClient({
    baseUrl: 'http://localhost:3001',
    fetchImpl: async (input) => {
      const url = String(input);
      capturedUrls.push(url);
      if (url.includes('/v1/central/installations/analytics')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              generatedAt: '2026-12-02T00:00:00.000Z',
              windowDays: 30,
              dataScopeNote: 'Central-recorded installations only.',
              summary: {
                totalInstallations: 0,
                productionInstallations: 0,
                testInstallations: 0,
                registeredDevices: 0,
                applicationsRepresented: 0,
              },
              byApplication: [],
              byVersion: [],
              byReleaseTrack: [],
              byPlatform: [],
              registrationsOverTime: [],
              recentActivity: [],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/v1/central/devices')) {
        return new Response(
          JSON.stringify({ success: true, data: { items: [], pagination: { limit: 10, offset: 0, total: 0 } } }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, data: { items: [], pagination: { limit: 10, offset: 0, total: 0 } } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    },
  });
  d3Client.setSessionTokens({ accessToken: 'ok', refreshToken: 'r', csrfToken: 'c' });
  await d3Client.getInstallationAnalytics({ trendDays: 7 });
  await d3Client.listInstallations({ applicationKey: 'DESKTOP', environment: 'TEST', limit: 10, offset: 0 });
  await d3Client.listDevices({ platform: 'WINDOWS', limit: 10, offset: 0 });
  assert.strictEqual(capturedUrls[0]!.endsWith('/v1/central/installations/analytics?trendDays=7'), true);
  assert.strictEqual(capturedUrls[1]!.includes('applicationKey=DESKTOP'), true);
  assert.strictEqual(capturedUrls[2]!.includes('platform=WINDOWS'), true);

  console.log('✅ All GymDeck Central Web Unit Tests passed!');
}

run().catch((err) => {
  console.error('❌ Central Web unit tests failed:', err);
  throw err;
});
