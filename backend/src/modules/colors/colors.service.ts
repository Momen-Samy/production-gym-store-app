import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../common/errors/app-error";
import type { ColorCreateDto, ColorItem } from "./colors.dto";
import { colorsRepository, type ColorsRepository } from "./colors.repository";

export class ColorsService {
  constructor(private readonly repo: ColorsRepository) {}

  public async getColors(): Promise<ColorItem[]> {
    return this.repo.getAllColors();
  }

  public async createColor(dto: ColorCreateDto): Promise<ColorItem> {
    const existing = await this.repo.findColorByName(dto.name);
    if (existing) {
      throw new ConflictError(
        "Color already exists",
        "COLOR_ALREADY_EXISTS",
      );
    }

    return this.repo.createColor(dto);
  }

  public async deleteColor(colorId: string): Promise<ColorItem> {
    const existing = await this.repo.getColorById(colorId);
    if (!existing) {
      throw new NotFoundError("Color not found", "COLOR_NOT_FOUND");
    }

    if (existing.name === "standard") {
      throw new BadRequestError(
        "Cannot delete standard color",
        "COLOR_PROTECTED",
      );
    }

    const deleted = await this.repo.deleteColor(colorId);
    if (!deleted) {
      throw new NotFoundError("Color not found", "COLOR_NOT_FOUND");
    }

    return deleted;
  }
}

export const colorsService = new ColorsService(colorsRepository);
