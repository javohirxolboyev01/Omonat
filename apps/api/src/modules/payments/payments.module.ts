import { Module } from '@nestjs/common';
import { PaymentsInfrastructureModule } from '../../infrastructure/payments/payments-infrastructure.module';
import { ListingsModule } from '../listings/listings.module';
import { PaymentConfirmationService } from './payment-confirmation.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [ListingsModule, PaymentsInfrastructureModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentConfirmationService],
  exports: [PaymentsService, PaymentConfirmationService, PaymentsInfrastructureModule],
})
export class PaymentsModule {}
