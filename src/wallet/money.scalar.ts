import { GraphQLError, GraphQLScalarType, Kind } from 'graphql';
import { parseMoney } from './money.js';

function parse(value: unknown): string {
  if (typeof value !== 'string' || parseMoney(value) === null) {
    throw new GraphQLError(
      'Money must be a string with up to two decimals, e.g. "10.50"',
      { extensions: { code: 'BAD_USER_INPUT' } },
    );
  }
  return value.trim();
}

/** Decimal amount transported as a string to avoid binary floating point. */
export const MoneyScalar = new GraphQLScalarType({
  name: 'Money',
  description: 'Decimal amount as a string with two decimals, e.g. "2500.10"',
  serialize: (value) => String(value),
  parseValue: parse,
  parseLiteral: (ast) =>
    parse(ast.kind === Kind.STRING ? ast.value : undefined),
});
