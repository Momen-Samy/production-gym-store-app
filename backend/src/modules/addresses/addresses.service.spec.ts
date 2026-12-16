jest.mock("./addresses.repository", () => ({
  addressesRepository: {},
}));

jest.mock("../cities/cities.repository", () => ({
  citiesRepository: {},
}));

import { NotFoundError } from "../../common/errors/app-error";
import type { CitiesRepository } from "../cities/cities.repository";
import {
  addressCreateSchema,
  addressUpdateSchema,
  idParamSchema,
} from "./addresses.dto";
import type { AddressesRepository } from "./addresses.repository";
import { AddressesService } from "./addresses.service";

const CITY_1 = "11111111-1111-4111-8111-111111111111";
const CITY_2 = "22222222-2222-4222-8222-222222222222";
const CITY_3 = "33333333-3333-4333-8333-333333333333";
const CITY_MISSING = "99999999-9999-4999-8999-999999999999";

const ADDR_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const ADDR_2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const ADDR_10 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10";
const ADDR_MISSING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa999";

const USER_1 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

function makeAddressesRepoMock(): jest.Mocked<AddressesRepository> {
  return {
    getAddressesByCustomerId: jest.fn(),
    createAddress: jest.fn(),
    updateAddress: jest.fn(),
    deleteAddress: jest.fn(),
    transferCustomerAddresses: jest.fn(),
  };
}

function makeCitiesRepoMock(): jest.Mocked<CitiesRepository> {
  return {
    getAllCities: jest.fn(),
    getCityById: jest.fn(),
    findCityByName: jest.fn(),
    createCity: jest.fn(),
    updateCity: jest.fn(),
  };
}

describe("addresses DTO schemas", () => {
  describe("addressCreateSchema", () => {
    it("trims fields, requires name and phone, accepts UUID cityId, and strips extra fields", () => {
      const parsed = addressCreateSchema.parse({
        address: "  12 Tahrir St, Downtown  ",
        name: "  Home  ",
        phone: "  01012345678  ",
        cityId: `  ${CITY_1}  `,
        customerId: "user-999",
      });

      expect(parsed).toEqual({
        address: "12 Tahrir St, Downtown",
        name: "Home",
        phone: "01012345678",
        cityId: CITY_1,
      });
    });

    it("rejects missing or blank name, phone, address, and invalid cityId", () => {
      const base = {
        address: "12 Tahrir St",
        name: "Home",
        phone: "01012345678",
        cityId: CITY_1,
      };

      expect(
        addressCreateSchema.safeParse({ ...base, name: undefined }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, name: "   " }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, phone: undefined }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, phone: "   " }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, address: "   " }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, cityId: 1 }).success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, cityId: "not-a-uuid" })
          .success,
      ).toBe(false);
      expect(
        addressCreateSchema.safeParse({ ...base, cityId: "" }).success,
      ).toBe(false);
    });
  });

  describe("addressUpdateSchema", () => {
    it("allows updating any subset of address, name, phone, and cityId, trimming and stripping extras", () => {
      expect(
        addressUpdateSchema.parse({
          address: "  99 Nile St  ",
          customerId: "user-999",
        }),
      ).toEqual({ address: "99 Nile St" });
      expect(addressUpdateSchema.parse({ name: "  Work  " })).toEqual({
        name: "Work",
      });
      expect(addressUpdateSchema.parse({ phone: "  01099998888  " })).toEqual({
        phone: "01099998888",
      });
      expect(addressUpdateSchema.parse({ cityId: CITY_2 })).toEqual({
        cityId: CITY_2,
      });
    });

    it("rejects empty update body and invalid fields", () => {
      expect(addressUpdateSchema.safeParse({}).success).toBe(false);
      expect(addressUpdateSchema.safeParse({ name: "   " }).success).toBe(
        false,
      );
      expect(addressUpdateSchema.safeParse({ phone: "   " }).success).toBe(
        false,
      );
      expect(addressUpdateSchema.safeParse({ address: "   " }).success).toBe(
        false,
      );
      expect(
        addressUpdateSchema.safeParse({ cityId: "bad-uuid" }).success,
      ).toBe(false);
    });
  });

  describe("idParamSchema", () => {
    it("accepts valid UUID string and rejects invalid ids", () => {
      expect(idParamSchema.parse({ id: `  ${ADDR_1}  ` })).toEqual({
        id: ADDR_1,
      });
      expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "42" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);
    });
  });
});

describe("AddressesService", () => {
  it("returns addresses for the given customerId", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);
    const items = [
      {
        addressId: ADDR_1,
        address: "12 Tahrir St, Downtown",
        name: "Home",
        phone: "01012345678",
        cityId: CITY_1,
        cityName: "Cairo",
      },
      {
        addressId: ADDR_2,
        address: "5 Pyramids Rd",
        name: "Work",
        phone: "01087654321",
        cityId: CITY_2,
        cityName: "Giza",
      },
    ];

    repo.getAddressesByCustomerId.mockResolvedValue(items);

    const result = await service.getAddresses(USER_1);

    expect(result).toEqual(items);
    expect(repo.getAddressesByCustomerId).toHaveBeenCalledWith(USER_1);
  });

  it("creates an address when the city exists and is active", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);
    const created = {
      addressId: ADDR_10,
      address: "12 Tahrir St, Downtown",
      name: "Home",
      phone: "01012345678",
      cityId: CITY_1,
    };

    citiesRepo.getCityById.mockResolvedValue({
      cityId: CITY_1,
      shippingPrice: "95.00",
      isActive: true,
    });
    repo.createAddress.mockResolvedValue(created);

    const result = await service.createAddress(USER_1, {
      address: "12 Tahrir St, Downtown",
      name: "Home",
      phone: "01012345678",
      cityId: CITY_1,
    });

    expect(result).toEqual(created);
    expect(citiesRepo.getCityById).toHaveBeenCalledWith(CITY_1);
    expect(repo.createAddress).toHaveBeenCalledWith(USER_1, {
      address: "12 Tahrir St, Downtown",
      name: "Home",
      phone: "01012345678",
      cityId: CITY_1,
    });
  });

  it("throws NotFoundError when city does not exist", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);

    citiesRepo.getCityById.mockResolvedValue(null);

    await expect(
      service.createAddress(USER_1, {
        address: "12 Tahrir St",
        name: "Home",
        phone: "01012345678",
        cityId: CITY_MISSING,
      }),
    ).rejects.toThrow(NotFoundError);
    expect(repo.createAddress).not.toHaveBeenCalled();
  });

  it("throws NotFoundError when city is inactive", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);

    citiesRepo.getCityById.mockResolvedValue({
      cityId: CITY_2,
      shippingPrice: "95.00",
      isActive: false,
    });

    await expect(
      service.createAddress(USER_1, {
        address: "12 Tahrir St",
        name: "Home",
        phone: "01012345678",
        cityId: CITY_2,
      }),
    ).rejects.toThrow(NotFoundError);
    expect(repo.createAddress).not.toHaveBeenCalled();
  });

  it("updates an address without city lookup when cityId is omitted", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);
    const updated = {
      addressId: ADDR_10,
      address: "99 Nile St",
      name: "Work",
      phone: "01099998888",
      cityId: CITY_1,
    };

    repo.updateAddress.mockResolvedValue(updated);

    const result = await service.updateAddress(USER_1, ADDR_10, {
      address: "99 Nile St",
      name: "Work",
    });

    expect(result).toEqual(updated);
    expect(citiesRepo.getCityById).not.toHaveBeenCalled();
    expect(repo.updateAddress).toHaveBeenCalledWith(USER_1, ADDR_10, {
      address: "99 Nile St",
      name: "Work",
    });
  });

  it("validates active city when updating cityId", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);
    const updated = {
      addressId: ADDR_10,
      address: "12 Tahrir St",
      name: "Home",
      phone: "01012345678",
      cityId: CITY_3,
    };

    citiesRepo.getCityById.mockResolvedValue({
      cityId: CITY_3,
      shippingPrice: "120.00",
      isActive: true,
    });
    repo.updateAddress.mockResolvedValue(updated);

    const result = await service.updateAddress(USER_1, ADDR_10, {
      cityId: CITY_3,
    });

    expect(result).toEqual(updated);
    expect(citiesRepo.getCityById).toHaveBeenCalledWith(CITY_3);
    expect(repo.updateAddress).toHaveBeenCalledWith(USER_1, ADDR_10, {
      cityId: CITY_3,
    });
  });

  it("throws NotFoundError when updating cityId to a missing or inactive city", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);

    citiesRepo.getCityById.mockResolvedValueOnce(null);
    await expect(
      service.updateAddress(USER_1, ADDR_10, { cityId: CITY_MISSING }),
    ).rejects.toThrow(NotFoundError);

    citiesRepo.getCityById.mockResolvedValueOnce({
      cityId: CITY_2,
      shippingPrice: "95.00",
      isActive: false,
    });
    await expect(
      service.updateAddress(USER_1, ADDR_10, { cityId: CITY_2 }),
    ).rejects.toThrow(NotFoundError);

    expect(repo.updateAddress).not.toHaveBeenCalled();
  });

  it("throws NotFoundError when updating a missing or non-owned address", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);

    repo.updateAddress.mockResolvedValue(null);

    await expect(
      service.updateAddress(USER_1, ADDR_MISSING, { name: "Work" }),
    ).rejects.toThrow(NotFoundError);
  });

  it("deletes and returns an address for the owning customer", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);
    const deleted = {
      addressId: ADDR_10,
      address: "12 Tahrir St",
      name: "Home",
      phone: "01012345678",
      cityId: CITY_1,
    };

    repo.deleteAddress.mockResolvedValue(deleted);

    const result = await service.deleteAddress(USER_1, ADDR_10);

    expect(result).toEqual(deleted);
    expect(repo.deleteAddress).toHaveBeenCalledWith(USER_1, ADDR_10);
  });

  it("throws NotFoundError when deleting a missing or non-owned address", async () => {
    const repo = makeAddressesRepoMock();
    const citiesRepo = makeCitiesRepoMock();
    const service = new AddressesService(repo, citiesRepo);

    repo.deleteAddress.mockResolvedValue(null);

    await expect(service.deleteAddress(USER_1, ADDR_MISSING)).rejects.toThrow(
      NotFoundError,
    );
  });
});
