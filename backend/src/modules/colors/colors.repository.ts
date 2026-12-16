import { asc, eq, sql } from "drizzle-orm";
import { db } from "../../config/database";
import type { ColorCreateDto, ColorItem } from "./colors.dto";
import { colors } from "./colors.model";

export interface ColorsRepository {
  getAllColors(): Promise<ColorItem[]>;
  getColorById(colorId: string): Promise<ColorItem | null>;
  findColorByName(name: string): Promise<ColorItem | null>;
  createColor(data: ColorCreateDto): Promise<ColorItem>;
  deleteColor(colorId: string): Promise<ColorItem | null>;
}

const colorReturningColumns = {
  colorId: colors.colorId,
  name: colors.name,
};

export class PostgresColorsRepository implements ColorsRepository {
  async getAllColors(): Promise<ColorItem[]> {
    return db
      .select(colorReturningColumns)
      .from(colors)
      .orderBy(asc(colors.name));
  }

  async getColorById(colorId: string): Promise<ColorItem | null> {
    const [row] = await db
      .select(colorReturningColumns)
      .from(colors)
      .where(eq(colors.colorId, colorId))
      .limit(1);

    return row ?? null;
  }

  async findColorByName(name: string): Promise<ColorItem | null> {
    const [row] = await db
      .select(colorReturningColumns)
      .from(colors)
      .where(sql`lower(${colors.name}) = lower(${name})`)
      .limit(1);

    return row ?? null;
  }

  async createColor(data: ColorCreateDto): Promise<ColorItem> {
    const [created] = await db
      .insert(colors)
      .values({ name: data.name })
      .returning(colorReturningColumns);

    if (!created) {
      throw new Error("Failed to create color");
    }

    return created;
  }

  async deleteColor(colorId: string): Promise<ColorItem | null> {
    const [deleted] = await db
      .delete(colors)
      .where(eq(colors.colorId, colorId))
      .returning(colorReturningColumns);

    return deleted ?? null;
  }
}

export const colorsRepository = new PostgresColorsRepository();
