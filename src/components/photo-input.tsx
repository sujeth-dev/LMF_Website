"use client";
import { useRef, useState } from "react";

/** Shrinks a photo in the browser before it is sent. This also drops its location data. */
export function PhotoInput({ id }: { id: string }) {
  const [note, setNote] = useState("JPG, PNG or WebP. Only you and your trainer can see it.");
  const busy = useRef(0);
  async function shrink(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    const turn = ++busy.current;
    try {
      const picture = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(picture.width * scale);
      canvas.height = Math.round(picture.height * scale);
      canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
      if (!blob || turn !== busy.current) return;
      const list = new DataTransfer();
      list.items.add(new File([blob], "photo.jpg", { type: "image/jpeg" }));
      input.files = list.files;
      setNote("Photo ready.");
    } catch {
      input.value = "";
      setNote("This photo could not be opened. Try a JPG or PNG.");
    }
  }
  return (
    <>
      <input className="inp file" id={id} name="photo" type="file" accept="image/*" aria-describedby={`${id}-note`} onChange={(e) => shrink(e.currentTarget)} />
      <p className="note2" id={`${id}-note`} role="status">{note}</p>
    </>
  );
}
