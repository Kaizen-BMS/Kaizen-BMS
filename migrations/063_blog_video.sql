-- Blog CMS, Part 3 — one video per post. Unlike cover_image/gallery_images
-- (small, client-compressed JPEGs stored as data URLs — fine as text),
-- video is genuinely too large for that pattern: a multi-MB base64 blob in
-- a database column would have to be fully loaded before anything plays,
-- which is exactly the "lag" the owner asked to avoid. The actual video
-- file is instead uploaded (in chunks) to this server's own disk under
-- public/uploads/blog-videos/ (gitignored, outside the DB entirely, and
-- deliberately outside the automatic mysqldump backup — a real tradeoff
-- the owner was told about and chose directly) — this column only stores
-- its public URL path, a short string.
--
-- Backed up automatically by scripts/dbApplyGuard.js before this runs.

ALTER TABLE blog_posts
  ADD COLUMN video_url VARCHAR(500) NULL AFTER gallery_images;
