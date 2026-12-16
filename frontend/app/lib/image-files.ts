import { UPLOAD_ICON_TYPES, UPLOAD_IMAGE_TYPES, UPLOAD_MAX_BYTES } from "@ox/backend/contracts";

export const IMAGE_ACCEPT = UPLOAD_IMAGE_TYPES.join(",");
export const ICON_IMAGE_ACCEPT = UPLOAD_ICON_TYPES.join(",");

const MAX_MB = UPLOAD_MAX_BYTES / (1024 * 1024);

export function imageFileError(file: File): string | null {
  if (!(UPLOAD_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `${file.name} isn't a JPG, PNG or WebP image`;
  }
  if (file.size > UPLOAD_MAX_BYTES) return `${file.name} is over ${MAX_MB} MB`;
  return null;
}

export function iconFileError(file: File): string | null {
  if (!(UPLOAD_ICON_TYPES as readonly string[]).includes(file.type)) {
    return `${file.name} isn't an SVG, JPG, PNG or WebP image`;
  }
  if (file.size > UPLOAD_MAX_BYTES) return `${file.name} is over ${MAX_MB} MB`;
  return null;
}

export function validateImageFiles(files: File[], room: number, limitMessage: string) {
  const accepted: File[] = [];
  let error: string | null = null;
  for (const file of files) {
    const problem = imageFileError(file);
    if (problem) error ??= problem;
    else if (accepted.length >= room) error ??= limitMessage;
    else accepted.push(file);
  }
  return { accepted, error };
}
