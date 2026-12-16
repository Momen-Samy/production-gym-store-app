import { withTransaction, type DbTransaction } from "../../config/database";
import { addressesRepository } from "../addresses/addresses.repository";
import { ordersRepository } from "../orders/orders.repository";

export interface AnonymousResourceTransferHandler {
  readonly resource: string;
  transferToUser(
    tx: DbTransaction,
    fromAnonymousUserId: string,
    toUserId: string,
  ): Promise<number>;
}

export interface LinkAnonymousAccountInput {
  anonymousUserId: string;
  newUserId: string;
  newUserRole?: string | null | undefined;
}

export interface LinkAnonymousAccountResult {
  skipped: boolean;
  transferred: Record<string, number>;
}

export type TransactionRunner = <T>(
  fn: (tx: DbTransaction) => Promise<T>,
) => Promise<T>;

/**
 * Coordinates atomic transfer of anonymous guest resources to a registered user
 * when Better Auth links an anonymous session on sign-up or sign-in.
 */
export class AnonymousAccountLinker {
  private readonly handlers: AnonymousResourceTransferHandler[];

  constructor(
    initialHandlers: readonly AnonymousResourceTransferHandler[] = [],
    private readonly runInTransaction: TransactionRunner = withTransaction,
  ) {
    this.handlers = [...initialHandlers];
  }

  /** Registers an additional resource transfer handler (e.g. orders). */
  public registerHandler(handler: AnonymousResourceTransferHandler): void {
    this.handlers.push(handler);
  }

  /**
   * Transfers all registered guest-owned resources from `anonymousUserId` to
   * `newUserId` inside a single PostgreSQL transaction.
   */
  public async linkAnonymousAccount(
    input: LinkAnonymousAccountInput,
  ): Promise<LinkAnonymousAccountResult> {
    const { anonymousUserId, newUserId, newUserRole } = input;

    if (
      !anonymousUserId ||
      !newUserId ||
      anonymousUserId === newUserId ||
      (newUserRole ?? "user") !== "user"
    ) {
      return { skipped: true, transferred: {} };
    }

    const transferred: Record<string, number> = {};

    await this.runInTransaction(async (tx) => {
      for (const handler of this.handlers) {
        const count = await handler.transferToUser(
          tx,
          anonymousUserId,
          newUserId,
        );
        transferred[handler.resource] = count;
      }
    });

    return { skipped: false, transferred };
  }
}

export const anonymousAccountLinker = new AnonymousAccountLinker([
  {
    resource: "addresses",
    transferToUser: (tx, fromId, toId) =>
      addressesRepository.transferCustomerAddresses(tx, fromId, toId),
  },
  {
    resource: "orders",
    transferToUser: (tx, fromId, toId) =>
      ordersRepository.transferCustomerOrders(tx, fromId, toId),
  },
]);
