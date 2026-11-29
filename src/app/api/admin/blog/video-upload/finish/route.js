import { z } from "zod";
import { apiRoute, json, HttpError } from "@/lib/apiRoute";
import { parseBody } from "@/lib/validate";
import { assembleVideo, UPLOAD_ID_RE } from "@/lib/videoUpload";

export const dynamic = "force-dynamic";

const schema = z.object({
  uploadId: z.string().regex(UPLOAD_ID_RE),
  filename: z.string().min(1).max(255),
  totalChunks: z.number().int().min(1).max(10000),
});

// Called once every chunk has been sent — concatenates them in order into
// the final file under public/uploads/blog-videos/ and returns its URL.
export const POST = apiRoute("blogpost:manage", async (request) => {
  const body = await parseBody(request, schema);
  try {
    const url = await assembleVideo(body.uploadId, body.filename, body.totalChunks);
    return json({ url });
  } catch (err) {
    throw new HttpError(400, err.message || "assembly_failed");
  }
});
