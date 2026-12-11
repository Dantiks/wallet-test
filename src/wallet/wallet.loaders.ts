import DataLoader from 'dataloader';
import { MonthlyStatValue } from './stats.js';
import { Account, AccountTransaction } from './wallet.models.js';
import { AccountBalance, WalletService } from './wallet.service.js';

/**
 * Per-request batching: however many users/accounts a query touches, each
 * relation is fetched with one SQL query.
 */
export class WalletLoaders {
  readonly accountsByUser: DataLoader<number, Account[]>;
  readonly balance: DataLoader<number, AccountBalance>;
  readonly transactions: DataLoader<number, AccountTransaction[]>;
  readonly monthlyStats: DataLoader<number, MonthlyStatValue[]>;

  constructor(wallet: WalletService) {
    this.accountsByUser = new DataLoader(async (userIds) => {
      const accounts = await wallet.accountsByUserIds(userIds);
      return userIds.map((id) => accounts.filter((a) => a.userId === id));
    });
    this.balance = new DataLoader(async (accountIds) => {
      const balances = await wallet.balancesByAccountIds(accountIds);
      return accountIds.map(
        (id) => balances.get(id) ?? { balance: 0n, available: 0n },
      );
    });
    this.transactions = new DataLoader(async (accountIds) => {
      const txs = await wallet.transactionsByAccountIds(accountIds);
      return accountIds.map((id) => txs.get(id) ?? []);
    });
    this.monthlyStats = new DataLoader(async (userIds) => {
      const stats = await wallet.monthlyStatsByUserIds(userIds);
      return userIds.map((id) => stats.get(id) ?? []);
    });
  }
}

export interface GqlContext {
  loaders: WalletLoaders;
}
