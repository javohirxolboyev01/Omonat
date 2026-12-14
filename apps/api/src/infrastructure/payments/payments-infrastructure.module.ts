import { Module } from '@nestjs/common';
import { PaymentProviderRegistry } from './payment-provider.registry';
import { CardTransferProvider } from './providers/card-transfer.provider';
import { SandboxProvider } from './providers/sandbox.provider';

@Module({
  providers: [CardTransferProvider, SandboxProvider, PaymentProviderRegistry],
  exports: [PaymentProviderRegistry],
})
export class PaymentsInfrastructureModule {}
