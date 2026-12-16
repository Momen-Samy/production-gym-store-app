jest.mock("./colors.repository", () => ({
  colorsRepository: {},
}));

import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../common/errors/app-error";
import { colorCreateSchema, idParamSchema } from "./colors.dto";
import type { ColorsRepository } from "./colors.repository";
import { ColorsService } from "./colors.service";

function makeRepoMock(): jest.Mocked<ColorsRepository> {
  return {
    getAllColors: jest.fn(),
    getColorById: jest.fn(),
    findColorByName: jest.fn(),
    createColor: jest.fn(),
    deleteColor: jest.fn(),
  };
}

describe("colors DTO schemas", () => {
  describe("colorCreateSchema", () => {
    it("trims and lowercases name and strips unknown fields", () => {
      const parsed = colorCreateSchema.parse({
        name: "  Navy Blue  ",
        extraField: "ignored",
      });

      expect(parsed).toEqual({
        name: "navy blue",
      });
    });

    it("rejects empty or overly long color names", () => {
      expect(colorCreateSchema.safeParse({ name: "   " }).success).toBe(false);
      expect(colorCreateSchema.safeParse({ name: "" }).success).toBe(false);
      expect(
        colorCreateSchema.safeParse({ name: "a".repeat(51) }).success,
      ).toBe(false);
    });
  });

  describe("idParamSchema", () => {
    it("accepts valid UUID string and rejects invalid ids", () => {
      const colorId = "11111111-1111-4111-8111-111111111111";
      expect(idParamSchema.parse({ id: `  ${colorId}  ` })).toEqual({
        id: colorId,
      });
      expect(idParamSchema.safeParse({ id: "not-a-uuid" }).success).toBe(false);
    });
  });
});

describe("ColorsService", () => {
  const colorId1 = "11111111-1111-4111-8111-111111111111";
  const colorIdStd = "22222222-2222-4222-8222-222222222222";
  const missingColorId = "99999999-9999-4999-8999-999999999999";

  it("returns all colors from repository", async () => {
    const repo = makeRepoMock();
    const service = new ColorsService(repo);
    const list = [
      { colorId: colorId1, name: "black" },
      { colorId: colorIdStd, name: "standard" },
    ];
    repo.getAllColors.mockResolvedValue(list);

    await expect(service.getColors()).resolves.toEqual(list);
    expect(repo.getAllColors).toHaveBeenCalledTimes(1);
  });

  it("creates a color when name is unique", async () => {
    const repo = makeRepoMock();
    const service = new ColorsService(repo);
    const created = { colorId: colorId1, name: "olive" };

    repo.findColorByName.mockResolvedValue(null);
    repo.createColor.mockResolvedValue(created);

    await expect(service.createColor({ name: "olive" })).resolves.toEqual(
      created,
    );
    expect(repo.createColor).toHaveBeenCalledWith({ name: "olive" });
  });

  it("throws ConflictError when creating a duplicate color", async () => {
    const repo = makeRepoMock();
    const service = new ColorsService(repo);

    repo.findColorByName.mockResolvedValue({ colorId: colorId1, name: "black" });

    await expect(service.createColor({ name: "black" })).rejects.toThrow(
      ConflictError,
    );
    expect(repo.createColor).not.toHaveBeenCalled();
  });

  it("deletes a non-standard color and throws NotFoundError when missing", async () => {
    const repo = makeRepoMock();
    const service = new ColorsService(repo);

    repo.getColorById.mockResolvedValueOnce(null);
    await expect(service.deleteColor(missingColorId)).rejects.toThrow(
      NotFoundError,
    );
    expect(repo.deleteColor).not.toHaveBeenCalled();

    const target = { colorId: colorId1, name: "olive" };
    repo.getColorById.mockResolvedValueOnce(target);
    repo.deleteColor.mockResolvedValueOnce(target);

    await expect(service.deleteColor(colorId1)).resolves.toEqual(target);
    expect(repo.deleteColor).toHaveBeenCalledWith(colorId1);
  });

  it("throws BadRequestError when attempting to delete standard color", async () => {
    const repo = makeRepoMock();
    const service = new ColorsService(repo);

    repo.getColorById.mockResolvedValue({
      colorId: colorIdStd,
      name: "standard",
    });

    await expect(service.deleteColor(colorIdStd)).rejects.toThrow(
      BadRequestError,
    );
    expect(repo.deleteColor).not.toHaveBeenCalled();
  });
});
