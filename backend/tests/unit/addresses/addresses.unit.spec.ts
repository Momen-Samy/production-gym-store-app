const mockService = {
  getAddresses: jest.fn(),
  createAddress: jest.fn(),
  updateAddress: jest.fn(),
  deleteAddress: jest.fn(),
};

jest.mock("../../../src/modules/addresses/addresses.service", () => ({
  addressesService: mockService,
}));

import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../../src/common/errors/app-error";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "../../../src/modules/addresses/addresses.controller";

function makeRes(userId?: string, isAnonymous = false): Response {
  return {
    locals: userId
      ? {
          session: {
            user: { id: userId, role: "user", isAnonymous },
          },
        }
      : {},
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
}

describe("AddressesController (unit)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists addresses for an anonymous guest session using guest user.id", async () => {
    const req = {} as Request;
    const res = makeRes("anon-guest-1", true);
    const next = jest.fn() as unknown as NextFunction;
    const addrId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const cityId = "11111111-1111-4111-8111-111111111111";
    const items = [
      {
        addressId: addrId,
        address: "10 Nile St",
        name: "Guest Home",
        phone: "01011112222",
        cityId,
        cityName: "Cairo",
      },
    ];
    mockService.getAddresses.mockResolvedValue(items);

    getAddresses(req, res, next);
    await new Promise(process.nextTick);

    expect(mockService.getAddresses).toHaveBeenCalledWith("anon-guest-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { addresses: items },
    });
  });

  it("creates, updates, and deletes addresses for registered or anonymous user", async () => {
    const addrId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7";
    const cityId = "11111111-1111-4111-8111-111111111111";
    const created = {
      addressId: addrId,
      address: "12 Tahrir St",
      name: "Home",
      phone: "01012345678",
      cityId,
    };
    mockService.createAddress.mockResolvedValue(created);
    mockService.updateAddress.mockResolvedValue({ ...created, name: "Work" });
    mockService.deleteAddress.mockResolvedValue({ ...created, name: "Work" });

    const res = makeRes("user-1", false);
    const next = jest.fn() as unknown as NextFunction;

    createAddress(
      { body: { address: "12 Tahrir St", name: "Home", phone: "01012345678", cityId } } as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.createAddress).toHaveBeenCalledWith("user-1", {
      address: "12 Tahrir St",
      name: "Home",
      phone: "01012345678",
      cityId,
    });
    expect(res.status).toHaveBeenCalledWith(201);

    updateAddress(
      { params: { id: addrId }, body: { name: "Work" } } as unknown as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.updateAddress).toHaveBeenCalledWith("user-1", addrId, {
      name: "Work",
    });

    deleteAddress(
      { params: { id: addrId } } as unknown as Request,
      res,
      next,
    );
    await new Promise(process.nextTick);
    expect(mockService.deleteAddress).toHaveBeenCalledWith("user-1", addrId);
  });

  it("forwards UnauthorizedError when session is missing", async () => {
    const next = jest.fn() as unknown as NextFunction;

    getAddresses({} as Request, makeRes(), next);
    await new Promise(process.nextTick);

    expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
      UnauthorizedError,
    );
    expect(mockService.getAddresses).not.toHaveBeenCalled();
  });
});
