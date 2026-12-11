import {
  Field,
  ID,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import { MoneyScalar } from './money.scalar.js';

export enum TxStatus {
  HELD = 'HELD',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}
registerEnumType(TxStatus, { name: 'TransactionStatus' });

@ObjectType()
export class User {
  @Field(() => Int) id!: number;
  @Field() name!: string;
}

@ObjectType()
export class Account {
  @Field(() => Int) id!: number;
  @Field() currency!: string;
  userId!: number;
}

@ObjectType({ description: 'A transaction as seen from one account' })
export class AccountTransaction {
  @Field(() => Int) id!: number;
  @Field(() => MoneyScalar, {
    description: 'Positive for incoming, negative for outgoing',
  })
  amount!: string;
  @Field(() => TxStatus) status!: TxStatus;
  @Field() createdAt!: Date;
  @Field(() => Int, {
    nullable: true,
    description: 'Other account; null for external cash in/out',
  })
  counterpartyAccountId!: number | null;
  @Field(() => Int, { nullable: true }) parentId!: number | null;
}

@ObjectType()
export class MonthlyStat {
  @Field({ description: 'Calendar month in UTC, YYYY-MM' }) month!: string;
  @Field() currency!: string;
  @Field(() => MoneyScalar) income!: string;
  @Field(() => MoneyScalar) expense!: string;
  @Field(() => Int, {
    description: 'Transactions counted in this month and currency',
  })
  count!: number;
}

@ObjectType()
export class LedgerEntry {
  @Field(() => Int) id!: number;
  @Field(() => Int, { nullable: true }) fromAccountId!: number | null;
  @Field(() => Int, { nullable: true }) toAccountId!: number | null;
  @Field(() => MoneyScalar) amount!: string;
  @Field(() => TxStatus) status!: TxStatus;
  @Field() createdAt!: Date;
}

@InputType()
export class DepositInput {
  @Field(() => Int) accountId!: number;
  @Field(() => MoneyScalar) amount!: string;
  @Field(() => ID, { nullable: true }) idempotencyKey?: string;
}

@InputType()
export class WithdrawInput {
  @Field(() => Int) accountId!: number;
  @Field(() => MoneyScalar) amount!: string;
  @Field(() => ID, { nullable: true }) idempotencyKey?: string;
}

@InputType()
export class TransferInput {
  @Field(() => Int) fromAccountId!: number;
  @Field(() => Int) toAccountId!: number;
  @Field(() => MoneyScalar) amount!: string;
  @Field(() => ID, { nullable: true }) idempotencyKey?: string;
}
