import { signUpload } from "@/server/cloudinary";
import { respond } from "@/server/http";

// A signature for uploading listing photos straight to Cloudinary. No body.
// 200 { cloudName, apiKey, params, signature } | 503 if uploads are not set up
export async function POST() {
  return respond(async () => Response.json(signUpload()));
}
