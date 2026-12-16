import { z } from "zod";

export function uuidSchema(label: string) {
  return z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? `${label} is required`
          : `${label} must be a string`,
    })
    .trim()
    .uuid(`${label} must be a valid UUID`);
}
