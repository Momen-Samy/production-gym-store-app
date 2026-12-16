import { ConflictError, NotFoundError } from "../../common/errors/app-error";
import type { SessionUser } from "../../common/types/express";
import type {
  CityCreateDto,
  CityDetails,
  CityListItem,
  CityResponse,
  CityUpdateDto,
} from "./cities.dto";
import { citiesRepository, type CitiesRepository } from "./cities.repository";

export class CitiesService {
  constructor(private readonly repo: CitiesRepository) {}

  public async getCities(
    user: SessionUser | undefined,
    activeOnly = false,
  ): Promise<CityListItem[]> {
    const allCities = await this.repo.getAllCities();

    if (user?.role === "admin" && !activeOnly) {
      return allCities;
    }

    const visibleCities = allCities.filter((city) => city.isActive);

    return visibleCities.map(({ cityId, cityName }) => ({
      cityId,
      cityName,
    }));
  }

  public async getCityById(
    cityId: string,
    user: SessionUser | undefined,
  ): Promise<CityDetails> {
    const city = await this.repo.getCityById(cityId);
    if (!city || (!city.isActive && user?.role !== "admin")) {
      throw new NotFoundError("City not found", "CITY_NOT_FOUND");
    }

    return city;
  }

  public async createCity(dto: CityCreateDto): Promise<CityResponse> {
    const existing = await this.repo.findCityByName(dto.cityName);
    if (existing) {
      throw new ConflictError(
        "City with this name already exists",
        "CITY_ALREADY_EXISTS",
      );
    }

    return this.repo.createCity(dto);
  }

  public async updateCity(
    cityId: string,
    dto: CityUpdateDto,
  ): Promise<CityResponse> {
    const existing = await this.repo.getCityById(cityId);
    if (!existing) {
      throw new NotFoundError("City not found", "CITY_NOT_FOUND");
    }

    if (dto.cityName !== undefined) {
      const duplicate = await this.repo.findCityByName(dto.cityName);
      if (duplicate && duplicate.cityId !== cityId) {
        throw new ConflictError(
          "City with this name already exists",
          "CITY_ALREADY_EXISTS",
        );
      }
    }

    const updated = await this.repo.updateCity(cityId, dto);
    if (!updated) {
      throw new NotFoundError("City not found", "CITY_NOT_FOUND");
    }

    return updated;
  }

  public async deleteCity(cityId: string): Promise<CityResponse> {
    const updated = await this.repo.updateCity(cityId, { isActive: false });
    if (!updated) {
      throw new NotFoundError("City not found", "CITY_NOT_FOUND");
    }

    return updated;
  }
}

export const citiesService = new CitiesService(citiesRepository);
