import { NotFoundError } from "../../common/errors/app-error";
import {
  citiesRepository,
  type CitiesRepository,
} from "../cities/cities.repository";
import type {
  AddressCreateDto,
  AddressListItem,
  AddressResponse,
  AddressUpdateDto,
} from "./addresses.dto";
import {
  addressesRepository,
  type AddressesRepository,
} from "./addresses.repository";

export class AddressesService {
  constructor(
    private readonly repo: AddressesRepository,
    private readonly cities: CitiesRepository,
  ) {}

  public async getAddresses(customerId: string): Promise<AddressListItem[]> {
    return this.repo.getAddressesByCustomerId(customerId);
  }

  public async createAddress(
    customerId: string,
    dto: AddressCreateDto,
  ): Promise<AddressResponse> {
    const city = await this.cities.getCityById(dto.cityId);
    if (!city || !city.isActive) {
      throw new NotFoundError("City not found", "CITY_NOT_FOUND");
    }

    return this.repo.createAddress(customerId, dto);
  }

  public async updateAddress(
    customerId: string,
    addressId: string,
    dto: AddressUpdateDto,
  ): Promise<AddressResponse> {
    if (dto.cityId !== undefined) {
      const city = await this.cities.getCityById(dto.cityId);
      if (!city || !city.isActive) {
        throw new NotFoundError("City not found", "CITY_NOT_FOUND");
      }
    }

    const updated = await this.repo.updateAddress(customerId, addressId, dto);
    if (!updated) {
      throw new NotFoundError("Address not found", "ADDRESS_NOT_FOUND");
    }

    return updated;
  }

  public async deleteAddress(
    customerId: string,
    addressId: string,
  ): Promise<AddressResponse> {
    const deleted = await this.repo.deleteAddress(customerId, addressId);
    if (!deleted) {
      throw new NotFoundError("Address not found", "ADDRESS_NOT_FOUND");
    }

    return deleted;
  }
}

export const addressesService = new AddressesService(
  addressesRepository,
  citiesRepository,
);
