import { z } from "zod";
import { uuidSchema } from "../../common/utils/validation";

export interface AddressListItem {
  addressId: string;
  address: string;
  name: string;
  phone: string | null;
  cityId: string;
  cityName: string;
}

export interface AddressResponse {
  addressId: string;
  address: string;
  name: string;
  phone: string | null;
  cityId: string;
}

export const idParamSchema = z.object({
  id: uuidSchema("Address ID"),
});

const addressFieldSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? "Address is required"
        : "Address must be a string",
  })
  .trim()
  .min(1, "Address is required")
  .max(500, "Address must be at most 500 characters");

const nameFieldSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "Name is required" : "Name must be a string",
  })
  .trim()
  .min(1, "Name is required")
  .max(100, "Name must be at most 100 characters");

const phoneFieldSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? "Phone is required"
        : "Phone must be a string",
  })
  .trim()
  .min(1, "Phone is required")
  .max(30, "Phone must be at most 30 characters");

const cityIdFieldSchema = uuidSchema("City ID");

export const addressCreateSchema = z
  .object({
    address: addressFieldSchema,
    name: nameFieldSchema,
    phone: phoneFieldSchema,
    cityId: cityIdFieldSchema,
  })
  .strip();

export const addressUpdateSchema = z
  .object({
    address: addressFieldSchema.optional(),
    name: nameFieldSchema.optional(),
    phone: phoneFieldSchema.optional(),
    cityId: cityIdFieldSchema.optional(),
  })
  .strip()
  .refine(
    (data) =>
      data.address !== undefined ||
      data.name !== undefined ||
      data.phone !== undefined ||
      data.cityId !== undefined,
    {
      message: "At least one field must be provided for update",
    },
  );

export type AddressCreateDto = z.infer<typeof addressCreateSchema>;
export type AddressUpdateDto = z.infer<typeof addressUpdateSchema>;
