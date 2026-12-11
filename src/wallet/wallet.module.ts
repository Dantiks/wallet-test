import { Module } from '@nestjs/common';
import {
  AccountResolver,
  UserResolver,
  WalletMutationResolver,
} from './wallet.resolvers.js';
import { WalletService } from './wallet.service.js';

@Module({
  providers: [
    WalletService,
    UserResolver,
    AccountResolver,
    WalletMutationResolver,
  ],
  exports: [WalletService],
})
export class WalletModule {}
