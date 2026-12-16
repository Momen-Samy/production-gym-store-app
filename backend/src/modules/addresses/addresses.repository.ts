import { and, asc, eq } from "drizzle-orm";
import { db, type DbTransaction } from "../../config/database";
import { cities } from "../cities/cities.model";
import type {
  AddressCreateDto,
  AddressListItem,
  AddressResponse,
  AddressUpdateDto,
} from "./addresses.dto";
import { addresses, type NewAddress } from "./addresses.model";

export interface AddressesRepository {
  getAddressesByCustomerId(customerId: string): Promise<AddressListItem[]>;
  createAddress(
    customerId: string,
    data: AddressCreateDto,
  ): Promise<AddressResponse>;
  updateAddress(
    customerId: string,
    addressId: string,
    data: AddressUpdateDto,
  ): Promise<AddressResponse | null>;
  deleteAddress(
    customerId: string,
    addressId: string,
  ): Promise<AddressResponse | null>;
  transferCustomerAddresses(
    tx: DbTransaction,
    fromCustomerId: string,
    toCustomerId: string,
  ): Promise<number>;
}

const addressReturningColumns = {
  addressId: addresses.addressId,
  address: addresses.address,
  name: addresses.name,
  phone: addresses.phone,
  cityId: addresses.cityId,
};

export class PostgresAddressesRepository implements AddressesRepository {
  async getAddressesByCustomerId(
    customerId: string,
  ): Promise<AddressListItem[]> {
    return db
      .select({
        ...addressReturningColumns,
        cityName: cities.cityName,
      })
      .from(addresses)
      .innerJoin(cities, eq(addresses.cityId, cities.cityId))
      .where(eq(addresses.customerId, customerId))
      .orderBy(asc(addresses.addressId));
  }

  async createAddress(
    customerId: string,
    data: AddressCreateDto,
  ): Promise<AddressResponse> {
    const [created] = await db
      .insert(addresses)
      .values({
        address: data.address,
        name: data.name,
        phone: data.phone,
        cityId: data.cityId,
        customerId,
      })
      .returning(addressReturningColumns);

    if (!created) {
      throw new Error("Failed to create address");
    }

    return created;
  }

  async updateAddress(
    customerId: string,
    addressId: string,
    data: AddressUpdateDto,
  ): Promise<AddressResponse | null> {
    const updates: Partial<NewAddress> = {};

    if (data.address !== undefined) {
      updates.address = data.address;
    }
    if (data.name !== undefined) {
      updates.name = data.name;
    }
    if (data.phone !== undefined) {
      updates.phone = data.phone;
    }
    if (data.cityId !== undefined) {
      updates.cityId = data.cityId;
    }

    const [updated] = await db
      .update(addresses)
      .set(updates)
      .where(
        and(
          eq(addresses.addressId, addressId),
          eq(addresses.customerId, customerId),
        ),
      )
      .returning(addressReturningColumns);

    return updated ?? null;
  }

  async deleteAddress(
    customerId: string,
    addressId: string,
  ): Promise<AddressResponse | null> {
    const [deleted] = await db
      .delete(addresses)
      .where(
        and(
          eq(addresses.addressId, addressId),
          eq(addresses.customerId, customerId),
        ),
      )
      .returning(addressReturningColumns);

    return deleted ?? null;
  }

  async transferCustomerAddresses(
    tx: DbTransaction,
    fromCustomerId: string,
    toCustomerId: string,
  ): Promise<number> {
    const moved = await tx
      .update(addresses)
      .set({ customerId: toCustomerId })
      .where(eq(addresses.customerId, fromCustomerId))
      .returning({ addressId: addresses.addressId });

    return moved.length;
  }
}

export const addressesRepository = new PostgresAddressesRepository();
