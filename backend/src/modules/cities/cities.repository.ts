import { asc, eq, sql } from "drizzle-orm";
import { toMoney } from "../../common/utils/money";
import { db } from "../../config/database";
import type {
  CityCreateDto,
  CityDetailsRow,
  CityListRow,
  CityResponse,
  CityUpdateDto,
} from "./cities.dto";
import { cities, type NewCity } from "./cities.model";

export interface CitiesRepository {
  getAllCities(): Promise<CityListRow[]>;
  getCityById(cityId: string): Promise<CityDetailsRow | null>;
  findCityByName(cityName: string): Promise<CityResponse | null>;
  createCity(data: CityCreateDto): Promise<CityResponse>;
  updateCity(cityId: string, data: CityUpdateDto): Promise<CityResponse | null>;
}

const cityReturningColumns = {
  cityId: cities.cityId,
  cityName: cities.cityName,
  shippingPrice: cities.shippingPrice,
  isActive: cities.isActive,
};

export class PostgresCitiesRepository implements CitiesRepository {
  async getAllCities(): Promise<CityListRow[]> {
    return db
      .select(cityReturningColumns)
      .from(cities)
      .orderBy(asc(cities.cityName));
  }

  async getCityById(cityId: string): Promise<CityDetailsRow | null> {
    const [row] = await db
      .select(cityReturningColumns)
      .from(cities)
      .where(eq(cities.cityId, cityId))
      .limit(1);

    return row ?? null;
  }

  async findCityByName(cityName: string): Promise<CityResponse | null> {
    const [row] = await db
      .select(cityReturningColumns)
      .from(cities)
      .where(sql`lower(${cities.cityName}) = lower(${cityName})`)
      .limit(1);

    return row ?? null;
  }

  async createCity(data: CityCreateDto): Promise<CityResponse> {
    const [created] = await db
      .insert(cities)
      .values({
        cityName: data.cityName,
        shippingPrice: toMoney(data.shippingPrice),
        isActive: data.isActive,
      })
      .returning(cityReturningColumns);

    if (!created) {
      throw new Error("Failed to create city");
    }

    return created;
  }

  async updateCity(
    cityId: string,
    data: CityUpdateDto,
  ): Promise<CityResponse | null> {
    const updates: Partial<NewCity> = {};

    if (data.cityName !== undefined) {
      updates.cityName = data.cityName;
    }
    if (data.shippingPrice !== undefined) {
      updates.shippingPrice = toMoney(data.shippingPrice);
    }
    if (data.isActive !== undefined) {
      updates.isActive = data.isActive;
    }

    const [updated] = await db
      .update(cities)
      .set(updates)
      .where(eq(cities.cityId, cityId))
      .returning(cityReturningColumns);

    return updated ?? null;
  }
}

export const citiesRepository = new PostgresCitiesRepository();
