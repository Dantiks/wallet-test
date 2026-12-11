import {
  Args,
  Context,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { formatMoney } from './money.js';
import { MoneyScalar } from './money.scalar.js';
import type { GqlContext } from './wallet.loaders.js';
import {
  Account,
  AccountTransaction,
  DepositInput,
  LedgerEntry,
  MonthlyStat,
  TransferInput,
  TxStatus,
  User,
  WithdrawInput,
} from './wallet.models.js';
import { WalletService } from './wallet.service.js';

@Resolver(() => User)
export class UserResolver {
  constructor(private readonly wallet: WalletService) {}

  @Query(() => User, { nullable: true })
  user(@Args('name') name: string): Promise<User | null> {
    return this.wallet.findUserByName(name);
  }

  @ResolveField(() => [Account])
  accounts(
    @Parent() user: User,
    @Context() ctx: GqlContext,
  ): Promise<Account[]> {
    return ctx.loaders.accountsByUser.load(user.id);
  }

  @ResolveField(() => [MonthlyStat])
  async monthlyStats(
    @Parent() user: User,
    @Context() ctx: GqlContext,
  ): Promise<MonthlyStat[]> {
    const stats = await ctx.loaders.monthlyStats.load(user.id);
    return stats.map((s) => ({
      month: s.month,
      currency: s.currency,
      income: formatMoney(s.income),
      expense: formatMoney(s.expense),
      count: s.count,
    }));
  }
}

@Resolver(() => Account)
export class AccountResolver {
  @ResolveField(() => MoneyScalar)
  async balance(
    @Parent() account: Account,
    @Context() ctx: GqlContext,
  ): Promise<string> {
    return formatMoney((await ctx.loaders.balance.load(account.id)).balance);
  }

  @ResolveField(() => MoneyScalar)
  async available(
    @Parent() account: Account,
    @Context() ctx: GqlContext,
  ): Promise<string> {
    return formatMoney((await ctx.loaders.balance.load(account.id)).available);
  }

  /**
   * By default only COMPLETED transactions, so the amounts add up to
   * `balance`. Pass `statuses` to also see holds and failed attempts.
   */
  @ResolveField(() => [AccountTransaction])
  async transactions(
    @Parent() account: Account,
    @Context() ctx: GqlContext,
    @Args('statuses', {
      type: () => [TxStatus],
      defaultValue: [TxStatus.COMPLETED],
    })
    statuses: TxStatus[],
  ): Promise<AccountTransaction[]> {
    const all = await ctx.loaders.transactions.load(account.id);
    return all.filter((tx) => statuses.includes(tx.status));
  }
}

@Resolver()
export class WalletMutationResolver {
  constructor(private readonly wallet: WalletService) {}

  @Mutation(() => LedgerEntry)
  deposit(@Args('input') input: DepositInput): Promise<LedgerEntry> {
    return this.wallet.deposit(
      input.accountId,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => LedgerEntry)
  withdraw(@Args('input') input: WithdrawInput): Promise<LedgerEntry> {
    return this.wallet.withdraw(
      input.accountId,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => LedgerEntry)
  transfer(@Args('input') input: TransferInput): Promise<LedgerEntry> {
    return this.wallet.transfer(
      input.fromAccountId,
      input.toAccountId,
      input.amount,
      input.idempotencyKey,
    );
  }
}
