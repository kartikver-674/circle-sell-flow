// Listing photos go from the browser straight to Cloudinary. This server only
// signs each upload, so the API secret never leaves it and the photo bytes
// never pass through it.

import { createHash } from "node:crypto";
import { ServiceError } from "./errors";

// Everything Cloudinary should enforce, fixed here and covered by the
// signature, so the browser cannot change it.
const UPLOAD_PARAMS = {
  folder: "listings",
  allowed_formats: "jpg,jpeg,png,webp,heic,heif",
  // Stored at most 1600px on the long side, as JPEG, so an iPhone HEIC photo
  // shows in every browser. (f_jpg must sit in the transformation: a separate
  // `format` parameter is ignored when a transformation is given.)
  transformation: "c_limit,w_1600,h_1600,f_jpg",
};

// Folders a listing's photos may come from: uploads, and the sample data.
const PHOTO_FOLDERS = ["listings", "seed"];

// Cloudinary's request signature: the parameters sorted by name, joined as
// key=value with &, the API secret appended, SHA-1 in hex.
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

export type SignedUpload = {
  cloudName: string;
  apiKey: string;
  params: Record<string, string | number>; // send these with the file, unchanged
  signature: string;
};

// Valid for an hour (Cloudinary checks the timestamp) and for any number of photos.
export function signUpload(): SignedUpload {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) throw new ServiceError("UNAVAILABLE", "Photo upload is not set up.");
  const params = { ...UPLOAD_PARAMS, timestamp: Math.floor(Date.now() / 1000) };
  return { cloudName, apiKey, params, signature: signParams(params, apiSecret) };
}

// A listing may only point at photos stored on our Cloudinary account, in our
// folders. Anything else (another site, another account) is refused.
export function isOurPhoto(photo: { url: string; publicId: string }): boolean {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return false;
  return (
    /^[A-Za-z0-9_\-/]+$/.test(photo.publicId) &&
    PHOTO_FOLDERS.includes(photo.publicId.split("/")[0]) &&
    photo.url.startsWith(`https://res.cloudinary.com/${cloudName}/image/upload/`) &&
    photo.url.includes(`/${photo.publicId}.`)
  );
}
