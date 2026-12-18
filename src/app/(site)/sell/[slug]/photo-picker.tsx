"use client";

// Photos for a listing. Each one is uploaded straight from the browser to
// Cloudinary with a signature from our server, so the photo bytes never pass
// through the app. Optional; at most 8; the first one is the cover.

import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";

export const MAX_PHOTOS = 8;
const MAX_BYTES = 10 * 1024 * 1024; // Cloudinary's free plan limit per image

export type Photo = {
  key: string;
  preview: string; // a local blob: URL, shown at once, before the upload finishes
  status: "uploading" | "done" | "failed";
  progress: number; // 0..1
  url?: string; // set when done
  publicId?: string;
};

type Signed = { cloudName: string; apiKey: string; params: Record<string, string | number>; signature: string };

export function PhotoPicker({ photos, setPhotos }: { photos: Photo[]; setPhotos: Dispatch<SetStateAction<Photo[]>> }) {
  const [notice, setNotice] = useState<string | null>(null);
  const update = (key: string, patch: Partial<Photo>) =>
    setPhotos((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  function upload(file: File, key: string, signed: Signed) {
    const body = new FormData();
    body.append("file", file);
    body.append("api_key", signed.apiKey);
    body.append("signature", signed.signature);
    for (const [name, value] of Object.entries(signed.params)) body.append(name, String(value));
    // XMLHttpRequest rather than fetch: only it reports upload progress.
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`);
    request.upload.onprogress = (e) => e.lengthComputable && update(key, { progress: e.loaded / e.total });
    request.onload = () => {
      if (request.status !== 200) return update(key, { status: "failed" });
      const data = JSON.parse(request.responseText);
      update(key, { status: "done", progress: 1, url: data.secure_url, publicId: data.public_id });
    };
    request.onerror = () => update(key, { status: "failed" });
    request.send(body);
  }

  async function add(files: File[]) {
    setNotice(null);
    const room = MAX_PHOTOS - photos.length;
    const images = files.filter((f) => f.type.startsWith("image/") && f.size <= MAX_BYTES);
    const taken = images.slice(0, room);
    const skipped = [
      images.length < files.length && "Only images under 10 MB can be added.",
      taken.length < images.length && `A listing can have up to ${MAX_PHOTOS} photos.`,
    ].filter(Boolean);
    if (skipped.length) setNotice(skipped.join(" "));
    if (taken.length === 0) return;

    // Show the photos straight away; the uploads catch up.
    const added = taken.map((file) => ({
      file,
      photo: { key: crypto.randomUUID(), preview: URL.createObjectURL(file), status: "uploading", progress: 0 } as Photo,
    }));
    setPhotos((list) => [...list, ...added.map((a) => a.photo)]);

    let signed: Signed;
    try {
      const response = await fetch("/api/uploads/sign", { method: "POST" });
      if (!response.ok) throw new Error();
      signed = await response.json();
    } catch {
      for (const { photo } of added) update(photo.key, { status: "failed" });
      setNotice("Photos cannot be uploaded right now. You can post without them and try again later.");
      return;
    }
    for (const { file, photo } of added) upload(file, photo.key, signed);
  }

  function remove(photo: Photo) {
    URL.revokeObjectURL(photo.preview);
    setPhotos((list) => list.filter((p) => p.key !== photo.key));
  }

  function makeCover(photo: Photo) {
    setPhotos((list) => [photo, ...list.filter((p) => p.key !== photo.key)]);
  }

  const uploading = photos.filter((p) => p.status === "uploading").length;

  return (
    <section aria-labelledby="photos-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="photos-heading" className="flex items-center gap-2">
          Photos <span className="text-sm font-normal text-muted-foreground">(optional)</span>
        </h2>
        <p className="text-sm text-muted-foreground">Up to {MAX_PHOTOS}. The first photo is the cover.</p>
      </div>

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((photo, i) => (
          <li key={photo.key} className="relative aspect-square overflow-hidden rounded-xl bg-muted">
            <Image src={photo.preview} alt={`Photo ${i + 1}`} fill unoptimized className="object-cover" />
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 rounded-md bg-background/90 px-1.5 py-0.5 text-xs font-medium">
                Cover
              </span>
            )}
            {photo.status === "uploading" && (
              <div className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-background/80" aria-hidden>
                <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(photo.progress * 100)}%` }} />
              </div>
            )}
            {photo.status === "failed" && (
              <span className="absolute inset-x-0 bottom-0 bg-destructive/90 px-2 py-1 text-center text-xs text-white">
                Upload failed
              </span>
            )}
            {photo.status === "done" && i > 0 && (
              <button
                type="button"
                onClick={() => makeCover(photo)}
                className="absolute inset-x-0 bottom-0 h-11 bg-background/85 text-xs font-medium hover:bg-background md:h-8"
              >
                Make cover
              </button>
            )}
            <button
              type="button"
              onClick={() => remove(photo)}
              aria-label={`Remove photo ${i + 1}`}
              className="absolute top-0 right-0 flex size-11 items-center justify-center"
            >
              <span className="rounded-full bg-background/90 p-1 shadow-sm">
                <X className="size-4" aria-hidden />
              </span>
            </button>
          </li>
        ))}

        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-input text-sm text-muted-foreground transition-colors hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
              <ImagePlus className="size-6" aria-hidden />
              {photos.length === 0 ? "Add photos" : "Add more"}
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  add([...(e.target.files ?? [])]);
                  e.target.value = ""; // so the same photo can be picked again after removing it
                }}
              />
            </label>
          </li>
        )}
      </ul>

      {notice && (
        <p role="alert" className="text-sm text-destructive">
          {notice}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {uploading > 0 ? `Uploading ${uploading} ${uploading === 1 ? "photo" : "photos"}` : ""}
      </p>
    </section>
  );
}
