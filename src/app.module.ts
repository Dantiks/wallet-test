import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { AppResolver } from './app.resolver.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { WalletLoaders } from './wallet/wallet.loaders.js';
import { WalletModule } from './wallet/wallet.module.js';
import { WalletService } from './wallet/wallet.service.js';

@Module({
  imports: [
    PrismaModule,
    WalletModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [WalletModule],
      inject: [WalletService],
      useFactory: (wallet: WalletService) => ({
        autoSchemaFile: true,
        sortSchema: true,
        playground: false,
        includeStacktraceInErrorResponses:
          process.env.NODE_ENV !== 'production',
        plugins: [ApolloServerPluginLandingPageLocalDefault()],
        // Fresh loaders per request, so batching/caching never leaks between requests.
        context: () => ({ loaders: new WalletLoaders(wallet) }),
      }),
    }),
  ],
  providers: [AppResolver],
})
export class AppModule {}
