jest.mock("./cities.repository", () => ({
  citiesRepository: {},
}));

import { ConflictError, NotFoundError } from "../../common/errors/app-error";
import {
  cityCreateSchema,
  cityUpdateSchema,
  idParamSchema,
} from "./cities.dto";
import type { CitiesRepository } from "./cities.repository";
import { CitiesService } from "./cities.service";

function makeRepoMock(): jest.Mocked<CitiesRepository> {
  return {
    getAllCities: jest.fn(),
    getCityById: jest.fn(),
    findCityByName: jest.fn(),
    createCity: jest.fn(),
    updateCity: jest.fn(),
  };
}

describe("cities DTO schemas", () => {
  describe("cityCreateSchema", () => {
    it("applies default shippingPrice=95 and isActive=true and trims cityName", () => {
      const parsed = cityCreateSchema.parse({
        cityName: "  Cairo  ",
        extraField: "ignored",
      });

      expect(parsed).toEqual({
        cityName: "Cairo",
        shippingPrice: 95,
        isActive: true,
      });
    });

    it("accepts explicit shippingPrice and isActive", () => {
      const parsed = cityCreateSchema.parse({
        cityName: "Alexandria",
        shippingPrice: "115.5",
        isActive: false,
      });

      expect(parsed).toEqual({
        cityName: "Alexandria",
        shippingPrice: 115.5,
        isActive: false,
      });
    });

    it("rejects empty cityName, negative shippingPrice, and blank shippingPrice", () => {
      expect(cityCreateSchema.safeParse({ cityName: "   " }).success).toBe(
        false,
      );
      expect(
        cityCreateSchema.safeParse({ cityName: "Giza", shippingPrice: -1 })
          .success,
      ).toBe(false);
      expect(
        cityCreateSchema.safeParse({ cityName: "Giza", shippingPrice: "" })
          .success,
      ).toBe(false);
    });
  });

  describe("cityUpdateSchema", () => {
    it("allows updating any subset of cityName, shippingPrice, and isActive", () => {
      expect(cityUpdateSchema.parse({ cityName: "  Giza " })).toEqual({
        cityName: "Giza",
      });
      expect(cityUpdateSchema.parse({ shippingPrice: 120 })).toEqual({
        shippingPrice: 120,
      });
      expect(cityUpdateSchema.parse({ isActive: false })).toEqual({
        isActive: false,
      });
    });

    it("rejects empty update body", () => {
      expect(cityUpdateSchema.safeParse({}).success).toBe(false);
    });
  });

  describe("idParamSchema", () => {
    it("accepts valid UUID string and rejects invalid ids", () => {
      const cityId = "11111111-1111-4111-8111-111111111111";
      expect(idParamSchema.parse({ id: `  ${cityId}  ` })).toEqual({
        id: cityId,
      });
      expect(idParamSchema.safeParse({ id: "0" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "42" }).success).toBe(false);
      expect(idParamSchema.safeParse({ id: "abc" }).success).toBe(false);
    });
  });
});

describe("CitiesService", () => {
  const cityId1 = "11111111-1111-4111-8111-111111111111";
  const cityId2 = "22222222-2222-4222-8222-222222222222";
  const missingCityId = "99999999-9999-4999-8999-999999999999";

  it("creates a city when cityName is unique", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);
    const created = {
      cityId: cityId1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: true,
    };

    repo.findCityByName.mockResolvedValue(null);
    repo.createCity.mockResolvedValue(created);

    const result = await service.createCity({
      cityName: "Cairo",
      shippingPrice: 95,
      isActive: true,
    });

    expect(result).toEqual(created);
    expect(repo.createCity).toHaveBeenCalledWith({
      cityName: "Cairo",
      shippingPrice: 95,
      isActive: true,
    });
  });

  it("throws ConflictError when creating a duplicate cityName", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);

    repo.findCityByName.mockResolvedValue({
      cityId: cityId1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: true,
    });

    await expect(
      service.createCity({
        cityName: "cairo",
        shippingPrice: 95,
        isActive: true,
      }),
    ).rejects.toThrow(ConflictError);
    expect(repo.createCity).not.toHaveBeenCalled();
  });

  it("throws NotFoundError when updating a missing city", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);

    repo.getCityById.mockResolvedValue(null);

    await expect(
      service.updateCity(missingCityId, { shippingPrice: 120 }),
    ).rejects.toThrow(NotFoundError);
    expect(repo.updateCity).not.toHaveBeenCalled();
  });

  it("throws ConflictError when renaming a city to another existing city's name", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);

    repo.getCityById.mockResolvedValue({
      cityId: cityId1,
      shippingPrice: "95.00",
      isActive: true,
    });
    repo.findCityByName.mockResolvedValue({
      cityId: cityId2,
      cityName: "Giza",
      shippingPrice: "95.00",
      isActive: true,
    });

    await expect(
      service.updateCity(cityId1, { cityName: "Giza" }),
    ).rejects.toThrow(ConflictError);
    expect(repo.updateCity).not.toHaveBeenCalled();
  });

  it("updates a city successfully when renaming to its own existing name or updating partial fields", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);
    const updated = {
      cityId: cityId1,
      cityName: "Cairo",
      shippingPrice: "110.00",
      isActive: false,
    };

    repo.getCityById.mockResolvedValue({
      cityId: cityId1,
      shippingPrice: "95.00",
      isActive: true,
    });
    repo.findCityByName.mockResolvedValue({
      cityId: cityId1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: true,
    });
    repo.updateCity.mockResolvedValue(updated);

    const result = await service.updateCity(cityId1, {
      cityName: "Cairo",
      shippingPrice: 110,
      isActive: false,
    });

    expect(result).toEqual(updated);
    expect(repo.updateCity).toHaveBeenCalledWith(cityId1, {
      cityName: "Cairo",
      shippingPrice: 110,
      isActive: false,
    });
  });

  it("soft-deletes a city by setting isActive to false and throws NotFoundError when missing", async () => {
    const repo = makeRepoMock();
    const service = new CitiesService(repo);

    repo.updateCity.mockResolvedValueOnce(null);
    await expect(service.deleteCity(missingCityId)).rejects.toThrow(
      NotFoundError,
    );
    expect(repo.updateCity).toHaveBeenCalledWith(missingCityId, {
      isActive: false,
    });

    const deactivated = {
      cityId: cityId1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: false,
    };
    repo.updateCity.mockResolvedValueOnce(deactivated);
    await expect(service.deleteCity(cityId1)).resolves.toEqual(deactivated);
    expect(repo.updateCity).toHaveBeenLastCalledWith(cityId1, {
      isActive: false,
    });
  });
});
