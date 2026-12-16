import { emitter, STORAGE_EVENTS } from "./emitter";
import { r2StorageService } from "../services/r2-storage.service";

export interface DeleteImagesEventPayload {
  keys: string[];
  context: string;
}

let registered = false;

export function registerStorageConsumers(): void {
  if (registered) {
    return;
  }
  registered = true;

  emitter.on(
    STORAGE_EVENTS.IMAGES_DELETE_REQUESTED,
    async (payload: DeleteImagesEventPayload) => {
      if (payload.keys.length === 0) {
        return;
      }

      try {
        await r2StorageService.deleteObjects(payload.keys);
      } catch (error) {
        console.error(
          `[StorageConsumer] Failed to delete R2 objects (${payload.context}):`,
          error,
        );
      }
    },
  );
}

registerStorageConsumers();
