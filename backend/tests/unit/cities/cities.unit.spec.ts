jest.mock("../../../src/modules/cities/cities.repository", () => ({
  citiesRepository: {},
}));

import { ConflictError, NotFoundError } from "../../../src/common/errors/app-error";
import type { SessionUser } from "../../../src/common/types/express";
import {
  cityCreateSchema,
  cityUpdateSchema,
} from "../../../src/modules/cities/cities.dto";
import type { CitiesRepository } from "../../../src/modules/cities/cities.repository";
import { CitiesService } from "../../../src/modules/cities/cities.service";

function makeCitiesRepoMock(): jest.Mocked<CitiesRepository> {
  return {
    getAllCities: jest.fn(),
    getCityById: jest.fn(),
    findCityByName: jest.fn(),
    createCity: jest.fn(),
    updateCity: jest.fn(),
  };
}

describe("CitiesService & DTOs (unit)", () => {
  it("validates cityCreateSchema and cityUpdateSchema", () => {
    expect(cityCreateSchema.parse({ cityName: "  Cairo  " })).toEqual({
      cityName: "Cairo",
      shippingPrice: 95,
      isActive: true,
    });
    expect(cityCreateSchema.safeParse({ cityName: "Cairo", shippingPrice: -5 }).success).toBe(false);
    expect(cityUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("filters inactive cities and omits shippingPrice for guests/regular users", async () => {
    const repo = makeCitiesRepoMock();
    const service = new CitiesService(repo);
    const city1 = "11111111-1111-4111-8111-111111111111";
    const city2 = "22222222-2222-4222-8222-222222222222";
    repo.getAllCities.mockResolvedValue([
      { cityId: city1, cityName: "Cairo", isActive: true },
      { cityId: city2, cityName: "Giza", isActive: false },
    ]);

    const guestList = await service.getCities({
      id: "anon-1",
      role: "user",
    } as SessionUser);
    expect(guestList).toEqual([{ cityId: city1, cityName: "Cairo" }]);

    const adminList = await service.getCities({
      id: "admin-1",
      role: "admin",
    } as SessionUser);
    expect(adminList).toHaveLength(2);
  });

  it("enforces unique city names on create/update and soft-deactivates on delete", async () => {
    const repo = makeCitiesRepoMock();
    const service = new CitiesService(repo);
    const city1 = "11111111-1111-4111-8111-111111111111";
    const city2 = "22222222-2222-4222-8222-222222222222";

    repo.findCityByName.mockResolvedValueOnce({
      cityId: city1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: true,
    });

    await expect(
      service.createCity({ cityName: "Cairo", shippingPrice: 95, isActive: true }),
    ).rejects.toThrow(ConflictError);

    repo.getCityById.mockResolvedValue({
      cityId: city2,
      shippingPrice: "120.00",
      isActive: false,
    });
    await expect(service.getCityById(city2, undefined)).rejects.toThrow(
      NotFoundError,
    );

    repo.updateCity.mockResolvedValue({
      cityId: city1,
      cityName: "Cairo",
      shippingPrice: "95.00",
      isActive: false,
    });
    const deactivated = await service.deleteCity(city1);
    expect(deactivated.isActive).toBe(false);
    expect(repo.updateCity).toHaveBeenCalledWith(city1, { isActive: false });
  });
});
