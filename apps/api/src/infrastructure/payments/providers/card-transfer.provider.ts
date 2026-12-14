import { Injectable } from '@nestjs/common';
import { PaymentProvider } from '@topdim/constants';
import type { CardTransferDetails } from '@topdim/shared-types';
import type { Payment } from '@prisma/client';
import { AppConfig } from '../../../config/app-config.service';
import type { PaymentProviderAdapter } from '../payment-provider.interface';

/**
 * Manual card-to-card transfer. The user transfers the fee to PAYMENT_CARD_NUMBER, uploads the
 * receipt, and an admin confirms the money arrived. Nothing the client says marks a payment paid.
 */
@Injectable()
export class CardTransferProvider implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.CARD_TRANSFER;

  constructor(private readonly config: AppConfig) {}

  isEnabled(): boolean {
    return this.config.get('PAYMENT_CARD_NUMBER').length === 16;
  }

  checkoutUrl(): null {
    return null;
  }

  transferDetails(payment: Pick<Payment, 'amount' | 'reference'>): CardTransferDetails {
    const number = this.config.get('PAYMENT_CARD_NUMBER');
    return {
      cardNumber: number.replace(/(\d{4})(?=\d)/g, '$1 '),
      cardHolder: this.config.get('PAYMENT_CARD_HOLDER'),
      bankName: this.config.get('PAYMENT_CARD_BANK') || null,
      amount: payment.amount,
      reference: payment.reference,
    };
  }
}
