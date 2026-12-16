import { EventEmitter } from "node:events";

export const emitter = new EventEmitter();

// event names in one place, to avoid typos
export const AUTH_EVENTS = {
  RESET_PASSWORD_REQUESTED: "user:resetPasswordRequested",
} as const;

export const STORAGE_EVENTS = {
  IMAGES_DELETE_REQUESTED: "storage:imagesDeleteRequested",
} as const;
