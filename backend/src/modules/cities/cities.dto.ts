import { z } from "zod";
import { uuidSchema } from "../../common/utils/validation";

export interface CityListRow {
  cityId: string;
  cityName: string;
  isActive: boolean;
}

export interface CityListItem {
  cityId: string;
  cityName: string;
}

export interface CityDetailsRow {
  cityId: string;
  shippingPrice: string;
  isActive: boolean;
}

export interface CityDetails {
  shippingPrice: string;
}

export interface CityResponse {
  cityId: string;
  cityName: string;
  shippingPrice: string;
  isActive: boolean;
}

export const idParamSchema = z.object({
  id: uuidSchema("City ID"),
});

const cityNameSchema = z
  .string({ error: "City name is required" })
  .trim()
  .min(1, "City name is required")
  .max(100, "City name must be at most 100 characters");

const shippingPriceSchema = z.preprocess(
  (val) =>
    typeof val === "string" && val.trim() !== "" ? Number(val.trim()) : val,
  z
    .number({ error: "Shipping price must be a number" })
    .finite("Shipping price must be a finite number")
    .min(0, "Shipping price must be non-negative")
    .max(99999999.99, "Shipping price exceeds maximum allowed value"),
);

export const cityCreateSchema = z
  .object({
    cityName: cityNameSchema,
    shippingPrice: shippingPriceSchema.default(95),
    isActive: z.boolean().default(true),
  })
  .strip();

export const cityUpdateSchema = z
  .object({
    cityName: cityNameSchema.optional(),
    shippingPrice: shippingPriceSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strip()
  .refine(
    (data) =>
      data.cityName !== undefined ||
      data.shippingPrice !== undefined ||
      data.isActive !== undefined,
    {
      message: "At least one field must be provided for update",
    },
  );

export type CityCreateDto = z.infer<typeof cityCreateSchema>;
export type CityUpdateDto = z.infer<typeof cityUpdateSchema>;
