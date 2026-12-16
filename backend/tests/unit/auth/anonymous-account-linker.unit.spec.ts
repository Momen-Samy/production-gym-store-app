jest.mock("../../../src/config/database", () => ({
  withTransaction: jest.fn(),
}));

jest.mock("../../../src/modules/addresses/addresses.repository", () => ({
  addressesRepository: {
    transferCustomerAddresses: jest.fn(),
  },
}));

jest.mock("../../../src/modules/orders/orders.repository", () => ({
  ordersRepository: {
    transferCustomerOrders: jest.fn(),
  },
}));

import type { DbTransaction } from "../../../src/config/database";
import {
  AnonymousAccountLinker,
  type AnonymousResourceTransferHandler,
  type TransactionRunner,
} from "../../../src/modules/auth/anonymous-account-linker";

function makeTxRunner(fakeTx: DbTransaction): jest.MockedFunction<TransactionRunner> {
  return jest.fn(async (fn) => fn(fakeTx)) as unknown as jest.MockedFunction<TransactionRunner>;
}

describe("AnonymousAccountLinker (unit)", () => {
  it("transfers all registered resources sequentially inside a single transaction", async () => {
    const fakeTx = {} as DbTransaction;
    const callOrder: string[] = [];

    const runInTransaction = makeTxRunner(fakeTx);

    const addressesHandler: AnonymousResourceTransferHandler = {
      resource: "addresses",
      transferToUser: jest.fn(async (tx, fromId, toId) => {
        expect(tx).toBe(fakeTx);
        expect(fromId).toBe("anon-1");
        expect(toId).toBe("user-1");
        callOrder.push("addresses");
        return 2;
      }),
    };

    const ordersHandler: AnonymousResourceTransferHandler = {
      resource: "orders",
      transferToUser: jest.fn(async (tx, fromId, toId) => {
        expect(tx).toBe(fakeTx);
        expect(fromId).toBe("anon-1");
        expect(toId).toBe("user-1");
        callOrder.push("orders");
        return 3;
      }),
    };

    const linker = new AnonymousAccountLinker(
      [addressesHandler],
      runInTransaction,
    );
    linker.registerHandler(ordersHandler);

    const result = await linker.linkAnonymousAccount({
      anonymousUserId: "anon-1",
      newUserId: "user-1",
      newUserRole: "user",
    });

    expect(runInTransaction).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual(["addresses", "orders"]);
    expect(result).toEqual({
      skipped: false,
      transferred: {
        addresses: 2,
        orders: 3,
      },
    });
  });

  it("defaults null or undefined newUserRole to 'user' and runs transfer", async () => {
    const fakeTx = {} as DbTransaction;
    const runInTransaction = makeTxRunner(fakeTx);
    const handler: AnonymousResourceTransferHandler = {
      resource: "addresses",
      transferToUser: jest.fn(async () => 1),
    };
    const linker = new AnonymousAccountLinker([handler], runInTransaction);

    const resNull = await linker.linkAnonymousAccount({
      anonymousUserId: "anon-1",
      newUserId: "user-1",
      newUserRole: null,
    });
    const resUndef = await linker.linkAnonymousAccount({
      anonymousUserId: "anon-2",
      newUserId: "user-2",
    });

    expect(resNull).toEqual({ skipped: false, transferred: { addresses: 1 } });
    expect(resUndef).toEqual({ skipped: false, transferred: { addresses: 1 } });
    expect(runInTransaction).toHaveBeenCalledTimes(2);
  });

  it("skips transfer without opening a transaction when anonymousUserId equals newUserId", async () => {
    const runInTransaction = jest.fn();
    const handler: AnonymousResourceTransferHandler = {
      resource: "addresses",
      transferToUser: jest.fn(),
    };
    const linker = new AnonymousAccountLinker([handler], runInTransaction);

    const result = await linker.linkAnonymousAccount({
      anonymousUserId: "user-1",
      newUserId: "user-1",
      newUserRole: "user",
    });

    expect(result).toEqual({ skipped: true, transferred: {} });
    expect(runInTransaction).not.toHaveBeenCalled();
    expect(handler.transferToUser).not.toHaveBeenCalled();
  });

  it("skips transfer when newUserRole is 'admin'", async () => {
    const runInTransaction = jest.fn();
    const handler: AnonymousResourceTransferHandler = {
      resource: "addresses",
      transferToUser: jest.fn(),
    };
    const linker = new AnonymousAccountLinker([handler], runInTransaction);

    const result = await linker.linkAnonymousAccount({
      anonymousUserId: "anon-1",
      newUserId: "admin-1",
      newUserRole: "admin",
    });

    expect(result).toEqual({ skipped: true, transferred: {} });
    expect(runInTransaction).not.toHaveBeenCalled();
    expect(handler.transferToUser).not.toHaveBeenCalled();
  });

  it("skips transfer when an ID is empty", async () => {
    const runInTransaction = jest.fn();
    const linker = new AnonymousAccountLinker([], runInTransaction);

    const result = await linker.linkAnonymousAccount({
      anonymousUserId: "",
      newUserId: "user-1",
      newUserRole: "user",
    });

    expect(result).toEqual({ skipped: true, transferred: {} });
    expect(runInTransaction).not.toHaveBeenCalled();
  });

  it("propagates handler errors so Better Auth aborts cleanup of the anonymous user", async () => {
    const fakeTx = {} as DbTransaction;
    const runInTransaction = makeTxRunner(fakeTx);

    const failingHandler: AnonymousResourceTransferHandler = {
      resource: "orders",
      transferToUser: jest.fn(async () => {
        throw new Error("DB deadlock");
      }),
    };

    const linker = new AnonymousAccountLinker(
      [failingHandler],
      runInTransaction,
    );

    await expect(
      linker.linkAnonymousAccount({
        anonymousUserId: "anon-1",
        newUserId: "user-1",
        newUserRole: "user",
      }),
    ).rejects.toThrow("DB deadlock");
  });
});
