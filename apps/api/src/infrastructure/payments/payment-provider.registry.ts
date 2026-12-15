import { Injectable } from '@nestjs/common';
import { ErrorCode, PaymentProvider } from '@omonat/constants';
import type { PaymentProviderInfo } from '@omonat/shared-types';
import { AppException } from '../../common/exceptions/app.exception';
import type { PaymentProviderAdapter } from './payment-provider.interface';
import { CardTransferProvider } from './providers/card-transfer.provider';
import { SandboxProvider } from './providers/sandbox.provider';

@Injectable()
export class PaymentProviderRegistry {
  private readonly adapters: Map<PaymentProvider, PaymentProviderAdapter>;

  constructor(card: CardTransferProvider, sandbox: SandboxProvider) {
    this.adapters = new Map<PaymentProvider, PaymentProviderAdapter>([
      [card.provider, card],
      [sandbox.provider, sandbox],
    ]);
  }

  list(): PaymentProviderInfo[] {
    return [...this.adapters.values()].map((a) => ({ provider: a.provider, enabled: a.isEnabled() }));
  }

  get(provider: PaymentProvider): PaymentProviderAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) throw AppException.badRequest(ErrorCode.PAYMENT_PROVIDER_UNAVAILABLE, 'Unknown provider');
    return adapter;
  }

  getEnabled(provider: PaymentProvider): PaymentProviderAdapter {
    const adapter = this.get(provider);
    if (!adapter.isEnabled()) throw AppException.badRequest(ErrorCode.PAYMENT_PROVIDER_UNAVAILABLE, 'Provider is not available');
    return adapter;
  }
}
