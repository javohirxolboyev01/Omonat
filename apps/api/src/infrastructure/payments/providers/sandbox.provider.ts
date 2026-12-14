import { Injectable } from '@nestjs/common';
import { PaymentProvider } from '@topdim/constants';
import { AppConfig } from '../../../config/app-config.service';
import type { PaymentProviderAdapter } from '../payment-provider.interface';

/**
 * Development/test only: lets developers exercise "pay → confirm → publish" without real money.
 * Configuration validation forbids it in production and isEnabled() re-checks NODE_ENV.
 */
@Injectable()
export class SandboxProvider implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.SANDBOX;

  constructor(private readonly config: AppConfig) {}

  isEnabled(): boolean {
    return this.config.get('SANDBOX_PAYMENTS_ENABLED') && !this.config.isProduction;
  }

  checkoutUrl(): null {
    return null;
  }

  transferDetails(): null {
    return null;
  }
}
