import { useState } from "react";
import { validateImageFiles } from "./image-files";

export type PickedImage = {
  key: number;
  url: string;
  alt: string;
  file?: File;
};

let pickKey = 0;
export const nextPickKey = () => ++pickKey;

export function useImagePicker(initial: () => PickedImage[], max: number, limitMessage: string) {
  const [images, setImages] = useState<PickedImage[]>(initial);
  const [error, setError] = useState<string | null>(null);

  function add(list: FileList | null, alt = "") {
    const { accepted, error: problem } = validateImageFiles(
      Array.from(list ?? []),
      max - images.length,
      limitMessage,
    );
    setError(problem);
    if (accepted.length === 0) return;
    setImages((rows) => [
      ...rows,
      ...accepted.map((file) => ({
        key: nextPickKey(),
        url: URL.createObjectURL(file),
        alt,
        file,
      })),
    ]);
  }

  function remove(key: number) {
    setError(null);
    setImages((rows) => {
      const gone = rows.find((r) => r.key === key);
      if (gone?.file) URL.revokeObjectURL(gone.url);
      return rows.filter((r) => r.key !== key);
    });
  }

  function move(from: number, to: number) {
    setImages((rows) => {
      const next = [...rows];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  return { images, error, add, remove, move };
}
