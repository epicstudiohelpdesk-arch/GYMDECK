/**
 * GymDeck Logistics Gateway (GLG) — Provider Registry & Factory
 */

import { AppError } from '../../shared/errors';
import { LogisticsProvider } from './types';
import { MockShiprocketProvider, ShiprocketProvider } from './shiprocketAdapter';

class LogisticsProviderRegistry {
  private readonly providers = new Map<string, LogisticsProvider>();

  register(key: string, provider: LogisticsProvider): void {
    this.providers.set(key.toUpperCase(), provider);
  }

  get(key: string): LogisticsProvider {
    const normalized = key.toUpperCase();
    const found = this.providers.get(normalized);
    if (!found) {
      throw AppError.validation(`Unsupported logistics provider '${key}'.`);
    }
    return found;
  }

  listKeys(): string[] {
    return Array.from(this.providers.keys());
  }
}

export const logisticsProviderRegistry = new LogisticsProviderRegistry();

const shiprocketProvider = new ShiprocketProvider();
const mockShiprocketProvider = new MockShiprocketProvider();

logisticsProviderRegistry.register('SHIPROCKET', shiprocketProvider);
logisticsProviderRegistry.register('MOCK_SHIPROCKET', mockShiprocketProvider);

export function getLogisticsProvider(providerKey: string = 'SHIPROCKET'): LogisticsProvider {
  return logisticsProviderRegistry.get(providerKey);
}
