import { imageFileError } from "./image-files";

export function firstUploadError(files: File[], max: number, limitMessage: string): string | null {
  if (files.length > max) return limitMessage;
  for (const file of files) {
    const problem = imageFileError(file);
    if (problem) return problem;
  }
  return null;
}
