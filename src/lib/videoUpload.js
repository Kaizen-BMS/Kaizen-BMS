"use strict";

const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

/**
 * Chunked video upload for blog posts. Video is too large to store as a
 * data URL in the database the way cover_image/gallery_images are (see
 * migration 063's own comment) — the file is uploaded in small pieces,
 * staged on disk, then assembled into the final file once complete. This
 * avoids ever holding the whole video in memory on either the browser or
 * the server, and sidesteps any single-request size limit a host might
 * impose, which is the whole reason the owner asked for "chunks."
 *
 * Staging lives OUTSIDE `public/` (never web-reachable until assembled)
 * and outside both git and the automatic mysqldump DB backup — see
 * .gitignore and migration 063's comment for that tradeoff.
 */

const TMP_ROOT = path.join(process.cwd(), "tmp-uploads", "blog-video");
const PUBLIC_DIR = path.join(process.cwd(), "public", "uploads", "blog-videos");
const PUBLIC_URL_PREFIX = "/uploads/blog-videos";

const ALLOWED_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v"]);
const MAX_CHUNK_BYTES = 8 * 1024 * 1024; // generous ceiling per chunk — the client sends smaller ones
const MAX_TOTAL_BYTES = 300 * 1024 * 1024; // 300MB per video
// Letters/digits/hyphens only, generated client-side with crypto.randomUUID()
// — validated strictly because it is used to build a filesystem path.
const UPLOAD_ID_RE = /^[a-f0-9-]{16,80}$/i;

function safeExtension(filename) {
  const ext = String(filename || "").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  return ALLOWED_EXTENSIONS.has(ext) ? ext : null;
}

function chunkDir(uploadId) {
  if (!UPLOAD_ID_RE.test(uploadId)) throw new Error("invalid_upload_id");
  return path.join(TMP_ROOT, uploadId);
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function saveChunk(uploadId, index, buffer) {
  if (!Number.isInteger(index) || index < 0 || index > 9999) throw new Error("invalid_chunk_index");
  if (buffer.length > MAX_CHUNK_BYTES) throw new Error("chunk_too_large");
  const dir = chunkDir(uploadId);
  await ensureDir(dir);
  await fs.writeFile(path.join(dir, String(index).padStart(5, "0")), buffer);
}

/**
 * Concatenates every staged chunk (in order) into the final public file.
 * The staging directory is removed in every case — a bad extension, a
 * short upload, or a real assembly failure must never leave orphaned
 * chunks sitting on disk forever (caught by this file's own test: a
 * failed assembleVideo() call used to skip cleanup entirely).
 */
async function assembleVideo(uploadId, originalFilename, totalChunks) {
  const dir = chunkDir(uploadId); // throws invalid_upload_id before anything touches disk
  try {
    const ext = safeExtension(originalFilename);
    if (!ext) throw new Error("unsupported_file_type");
    if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 10000) throw new Error("invalid_chunk_count");

    const files = (await fs.readdir(dir).catch(() => [])).sort();
    if (files.length !== totalChunks) throw new Error("incomplete_upload");

    await ensureDir(PUBLIC_DIR);
    const finalName = `${crypto.randomUUID()}.${ext}`;
    const finalPath = path.join(PUBLIC_DIR, finalName);

    try {
      const handle = await fs.open(finalPath, "w");
      try {
        let totalSize = 0;
        for (const file of files) {
          const buf = await fs.readFile(path.join(dir, file));
          totalSize += buf.length;
          if (totalSize > MAX_TOTAL_BYTES) throw new Error("file_too_large");
          await handle.write(buf);
        }
      } finally {
        await handle.close();
      }
    } catch (err) {
      await fs.rm(finalPath, { force: true }).catch(() => {});
      throw err;
    }

    return `${PUBLIC_URL_PREFIX}/${finalName}`;
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Deletes a video file previously returned by assembleVideo() — called when a post's video is replaced/removed. */
async function deleteVideo(videoUrl) {
  if (!videoUrl || !videoUrl.startsWith(`${PUBLIC_URL_PREFIX}/`)) return;
  const name = path.basename(videoUrl);
  await fs.rm(path.join(PUBLIC_DIR, name), { force: true }).catch(() => {});
}

/** Best-effort cleanup for an upload the client abandoned (e.g. closed the tab mid-upload). */
async function discardUpload(uploadId) {
  await fs.rm(chunkDir(uploadId), { recursive: true, force: true }).catch(() => {});
}

module.exports = {
  saveChunk,
  assembleVideo,
  deleteVideo,
  discardUpload,
  safeExtension,
  MAX_CHUNK_BYTES,
  MAX_TOTAL_BYTES,
  UPLOAD_ID_RE,
};
