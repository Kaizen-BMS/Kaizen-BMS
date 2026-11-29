import { apiRoute, json, HttpError } from "@/lib/apiRoute";
import { saveChunk, UPLOAD_ID_RE } from "@/lib/videoUpload";

export const dynamic = "force-dynamic";

// One piece of a video upload — see src/lib/videoUpload.js for why this is
// chunked at all. multipart/form-data, not JSON: the chunk is real binary
// data, not something that belongs base64-encoded in a JSON body.
export const POST = apiRoute("blogpost:manage", async (request) => {
  const form = await request.formData();
  const uploadId = form.get("uploadId");
  const indexRaw = form.get("index");
  const chunk = form.get("chunk");

  if (typeof uploadId !== "string" || !UPLOAD_ID_RE.test(uploadId)) {
    throw new HttpError(400, "invalid_upload_id");
  }
  const index = Number(indexRaw);
  if (!Number.isInteger(index) || index < 0) throw new HttpError(400, "invalid_chunk_index");
  if (!(chunk instanceof Blob)) throw new HttpError(400, "missing_chunk");

  const buffer = Buffer.from(await chunk.arrayBuffer());
  try {
    await saveChunk(uploadId, index, buffer);
  } catch (err) {
    throw new HttpError(400, err.message || "upload_failed");
  }
  return json({ ok: true });
});
