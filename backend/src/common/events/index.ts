import { registerAuthConsumers } from "./auth.consumer";
import { registerStorageConsumers } from "./storage.consumer";

export function registerEventConsumers(): void {
  registerAuthConsumers();
  registerStorageConsumers();
}
