jest.mock("../../config/r2", () => ({
  r2Client: {},
  r2Config: {
    bucketName: "test-bucket",
    publicBaseUrl: "https://cdn.test",
  },
}));

import { r2StorageService } from "../services/r2-storage.service";
import { emitter, STORAGE_EVENTS } from "./emitter";
import "./storage.consumer";

describe("storage events", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("deletion events", () => {
    it("dispatches R2 object deletion via event without blocking the producer", async () => {
      let resolveDelete!: () => void;
      const pendingDelete = new Promise<void>((resolve) => {
        resolveDelete = resolve;
      });

      const deleteSpy = jest
        .spyOn(r2StorageService, "deleteObjects")
        .mockReturnValueOnce(pendingDelete);

      const payload = {
        keys: ["products/img-1.webp", "products/img-2.webp"],
        context: "updateProduct cleanup",
      };

      emitter.emit(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, payload);

      expect(deleteSpy).toHaveBeenCalledTimes(1);
      expect(deleteSpy).toHaveBeenCalledWith(payload.keys);

      resolveDelete();
      await pendingDelete;
    });

    it("skips R2 deletion when keys array is empty", async () => {
      const deleteSpy = jest
        .spyOn(r2StorageService, "deleteObjects")
        .mockResolvedValueOnce();

      emitter.emit(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, {
        keys: [],
        context: "noop cleanup",
      });

      await new Promise((resolve) => setImmediate(resolve));

      expect(deleteSpy).not.toHaveBeenCalled();
    });

    it("logs errors when R2 deletion fails in the consumer", async () => {
      const error = new Error("R2 unavailable");
      jest
        .spyOn(r2StorageService, "deleteObjects")
        .mockRejectedValueOnce(error);
      const consoleSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => undefined);

      emitter.emit(STORAGE_EVENTS.IMAGES_DELETE_REQUESTED, {
        keys: ["products/img-1.webp"],
        context: "createProduct rollback",
      });

      await new Promise((resolve) => setImmediate(resolve));

      expect(consoleSpy).toHaveBeenCalledWith(
        "[StorageConsumer] Failed to delete R2 objects (createProduct rollback):",
        error,
      );
    });
  });
});
