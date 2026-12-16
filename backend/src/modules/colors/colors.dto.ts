import { z } from "zod";
import { uuidSchema } from "../../common/utils/validation";

export interface ColorItem {
  colorId: string;
  name: string;
}

export const idParamSchema = z.object({
  id: uuidSchema("Color ID"),
});

export const colorCreateSchema = z
  .object({
    name: z
      .string({ error: "Color name is required" })
      .trim()
      .min(1, "Color name is required")
      .max(50, "Color name must be at most 50 characters")
      .transform((val) => val.toLowerCase()),
  })
  .strip();

export type ColorCreateDto = z.infer<typeof colorCreateSchema>;
