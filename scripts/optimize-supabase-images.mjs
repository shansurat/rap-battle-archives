import * as fs from "fs";
import * as path from "path";
import { createRequire } from "module";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const BUCKET = "images";

// Ordered by max bounding box priority when an image row is referenced by multiple roles
const ROLE_PRESETS = {
  poster: { maxWidth: 1200, maxHeight: 1600, quality: 80, priority: 4 },
  cover: { maxWidth: 1280, maxHeight: 720, quality: 80, priority: 3 },
  avatar: { maxWidth: 800, maxHeight: 800, quality: 82, priority: 2 },
  logo: { maxWidth: 512, maxHeight: 512, quality: 82, priority: 1 },
};

function parseArgs(argv) {
  const getVal = (prefix) => {
    const exact = argv.find((a) => a.startsWith(`${prefix}=`));
    return exact ? exact.slice(prefix.length + 1) : null;
  };
  return {
    apply: argv.includes("--apply"),
    concurrency: Math.max(1, Number.parseInt(getVal("--concurrency") || "6", 10) || 6),
    limit: getVal("--limit") ? Number.parseInt(getVal("--limit"), 10) : null,
    reportOut: getVal("--report-out") || null,
    manifestOut: getVal("--manifest-out") || null,
  };
}

function buildOptimizedPath(storagePath) {
  const clean = storagePath.replace(/^\/+/, "");
  const ext = path.extname(clean);
  const base = ext ? clean.slice(0, -ext.length) : clean;
  if (base.endsWith("-opt") && ext.toLowerCase() === ".webp") {
    return `${base}-v2.webp`;
  }
  return `${base}-opt.webp`;
}

async function fetchAllRows(supabase, table, columns) {
  const rows = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`Failed querying ${table}: ${error.message}`);
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function listBucketFiles(supabase) {
  const files = [];
  const walk = async (prefix) => {
    let offset = 0;
    while (true) {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .list(prefix, { limit: 1000, offset });
      if (error) throw new Error(`Failed listing ${prefix}: ${error.message}`);
      if (!data || data.length === 0) break;
      for (const item of data) {
        const p = prefix ? `${prefix}/${item.name}` : item.name;
        if (!item.id) {
          await walk(p);
        } else {
          files.push({ path: p, size: item.metadata?.size || 0 });
        }
      }
      if (data.length < 1000) break;
      offset += 1000;
    }
  };
  await walk("");
  return files;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = idx++;
      if (i >= items.length) break;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }
  const supabase = createClient(supabaseUrl, serviceKey);

  console.log("Loading public.images and FK role references...");
  const [images, emcees, events, tournaments, organizations, crews, battles, battlePosters, bucketFiles] =
    await Promise.all([
      fetchAllRows(supabase, "images", "id,storage_path,public_url,file_size_bytes,width,height"),
      fetchAllRows(supabase, "emcees", "avatar_id"),
      fetchAllRows(supabase, "events", "poster_id,logo_id"),
      fetchAllRows(supabase, "tournaments", "poster_id,logo_id"),
      fetchAllRows(supabase, "organizations", "logo_id"),
      fetchAllRows(supabase, "crews", "logo_id"),
      fetchAllRows(supabase, "battles", "poster_id,cover_image_id"),
      fetchAllRows(supabase, "battle_posters", "image_id"),
      listBucketFiles(supabase),
    ]);

  const roleByImageId = new Map();
  const assignRole = (id, role) => {
    if (!id) return;
    const prev = roleByImageId.get(id);
    if (!prev || ROLE_PRESETS[role].priority > ROLE_PRESETS[prev].priority) {
      roleByImageId.set(id, role);
    }
  };

  for (const r of emcees) assignRole(r.avatar_id, "avatar");
  for (const r of events) {
    assignRole(r.poster_id, "poster");
    assignRole(r.logo_id, "logo");
  }
  for (const r of tournaments) {
    assignRole(r.poster_id, "poster");
    assignRole(r.logo_id, "logo");
  }
  for (const r of organizations) assignRole(r.logo_id, "logo");
  for (const r of crews) assignRole(r.logo_id, "logo");
  for (const r of battles) {
    assignRole(r.poster_id, "poster");
    assignRole(r.cover_image_id, "cover");
  }
  for (const r of battlePosters) assignRole(r.image_id, "poster");

  const dbPaths = new Set(images.map((i) => i.storage_path).filter(Boolean));
  const orphanStorageFiles = bucketFiles.filter(
    (f) => !dbPaths.has(f.path) && !f.path.endsWith(".emptyFolderPlaceholder")
  );
  const unreferencedDbRows = images.filter((i) => !roleByImageId.has(i.id));

  let targetImages = images.filter((i) => roleByImageId.has(i.id));
  if (args.limit) targetImages = targetImages.slice(0, args.limit);

  console.log(
    `Found ${images.length} public.images rows (${targetImages.length} referenced to inspect, ${unreferencedDbRows.length} unreferenced DB rows, ${orphanStorageFiles.length} orphan storage files).`
  );

  const stats = {
    mode: args.apply ? "apply" : "dry-run",
    inspected: targetImages.length,
    optimized: 0,
    skippedAlreadyOptimal: 0,
    alreadyOptPath: 0,
    errors: 0,
    beforeBytes: 0,
    afterBytes: 0,
    byRole: {},
    unreferencedDbRowsCount: unreferencedDbRows.length,
    orphanStorageFilesCount: orphanStorageFiles.length,
  };

  const results = [];
  const manifest = [];
  let done = 0;

  await runPool(targetImages, args.concurrency, async (img) => {
    const role = roleByImageId.get(img.id);
    const preset = ROLE_PRESETS[role];
    stats.byRole[role] = stats.byRole[role] || {
      count: 0,
      optimized: 0,
      beforeBytes: 0,
      afterBytes: 0,
    };
    const rs = stats.byRole[role];
    rs.count++;

    try {
      if (/-opt(-v\d+)?\.webp$/i.test(img.storage_path || "")) {
        const bytes = img.file_size_bytes || 0;
        stats.alreadyOptPath++;
        stats.beforeBytes += bytes;
        stats.afterBytes += bytes;
        rs.beforeBytes += bytes;
        rs.afterBytes += bytes;
        return;
      }

      const { data: blob, error: dlErr } = await supabase.storage
        .from(BUCKET)
        .download(img.storage_path);
      if (dlErr || !blob) {
        throw new Error(`download failed: ${dlErr?.message || "empty blob"}`);
      }

      const inputBuf = Buffer.from(await blob.arrayBuffer());
      const oldBytes = inputBuf.length;
      const meta = await sharp(inputBuf).rotate().metadata();
      const origW = meta.width || 0;
      const origH = meta.height || 0;
      const isWebp = (meta.format || "").toLowerCase() === "webp" || /\.webp$/i.test(img.storage_path);

      const outInfo = await sharp(inputBuf)
        .rotate()
        .resize({
          width: preset.maxWidth,
          height: preset.maxHeight,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: preset.quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });

      const newBytes = outInfo.data.length;
      const exceedsBounds = origW > preset.maxWidth || origH > preset.maxHeight;
      const savingsRatio = oldBytes > 0 ? (oldBytes - newBytes) / oldBytes : 0;

      // Skip if already right-sized WebP with <10% savings, or if re-encoding made file larger
      const shouldOptimize =
        newBytes < oldBytes && (!isWebp || exceedsBounds || savingsRatio >= 0.1);

      stats.beforeBytes += oldBytes;
      rs.beforeBytes += oldBytes;

      if (!shouldOptimize) {
        stats.skippedAlreadyOptimal++;
        stats.afterBytes += oldBytes;
        rs.afterBytes += oldBytes;
        results.push({
          id: img.id,
          role,
          action: "skip",
          oldPath: img.storage_path,
          oldBytes,
          newBytes,
          origDims: `${origW}x${origH}`,
          isWebp,
        });
        return;
      }

      const newPath = buildOptimizedPath(img.storage_path);
      stats.optimized++;
      rs.optimized++;
      stats.afterBytes += newBytes;
      rs.afterBytes += newBytes;

      if (args.apply) {
        const { error: upErr } = await supabase.storage
          .from(BUCKET)
          .upload(newPath, outInfo.data, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: true,
          });
        if (upErr) throw new Error(`upload failed: ${upErr.message}`);

        const { data: pubData } = supabase.storage.from(BUCKET).getPublicUrl(newPath);
        const newUrl = pubData.publicUrl;

        const verifyRes = await fetch(newUrl, { method: "HEAD" });
        if (!verifyRes.ok) {
          throw new Error(`HEAD verify failed (${verifyRes.status}) for ${newUrl}`);
        }

        const { error: dbErr } = await supabase
          .from("images")
          .update({
            storage_path: newPath,
            public_url: newUrl,
            width: outInfo.info.width,
            height: outInfo.info.height,
            file_size_bytes: newBytes,
            updated_at: new Date().toISOString(),
          })
          .eq("id", img.id);
        if (dbErr) throw new Error(`DB update failed: ${dbErr.message}`);

        manifest.push({
          id: img.id,
          role,
          oldPath: img.storage_path,
          oldUrl: img.public_url,
          newPath,
          newUrl,
          oldBytes,
          newBytes,
          newDims: `${outInfo.info.width}x${outInfo.info.height}`,
        });
      }

      results.push({
        id: img.id,
        role,
        action: args.apply ? "applied" : "would_optimize",
        oldPath: img.storage_path,
        newPath,
        oldBytes,
        newBytes,
        savedPct: Math.round(savingsRatio * 100),
        origDims: `${origW}x${origH}`,
        newDims: `${outInfo.info.width}x${outInfo.info.height}`,
      });
    } catch (err) {
      stats.errors++;
      results.push({
        id: img.id,
        role,
        action: "error",
        oldPath: img.storage_path,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      done++;
      if (done % 50 === 0 || done === targetImages.length) {
        console.log(`  [${done}/${targetImages.length}] optimized=${stats.optimized} skipped=${stats.skippedAlreadyOptimal} err=${stats.errors}`);
      }
    }
  });

  const beforeMb = (stats.beforeBytes / 1024 / 1024).toFixed(2);
  const afterMb = (stats.afterBytes / 1024 / 1024).toFixed(2);
  const savedPct =
    stats.beforeBytes > 0
      ? Math.round(((stats.beforeBytes - stats.afterBytes) / stats.beforeBytes) * 100)
      : 0;

  const summary = {
    ...stats,
    beforeMb,
    afterMb,
    savedMb: ((stats.beforeBytes - stats.afterBytes) / 1024 / 1024).toFixed(2),
    savedPct: `${savedPct}%`,
  };

  console.log("\n=== IMAGE OPTIMIZATION SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));

  const topSavings = results
    .filter((r) => r.action === "would_optimize" || r.action === "applied")
    .sort((a, b) => (b.oldBytes - b.newBytes) - (a.oldBytes - a.newBytes))
    .slice(0, 12);
  console.log("\nTop savings:");
  for (const r of topSavings) {
    console.log(
      `  [${r.role}] ${r.oldPath} (${Math.round(r.oldBytes / 1024)}KB ${r.origDims}) -> ${Math.round(r.newBytes / 1024)}KB ${r.newDims} (-${r.savedPct}%)`
    );
  }

  if (args.reportOut) {
    fs.mkdirSync(path.dirname(args.reportOut), { recursive: true });
    fs.writeFileSync(
      args.reportOut,
      JSON.stringify(
        {
          summary,
          orphanStorageFiles,
          unreferencedDbRows: unreferencedDbRows.map((i) => ({
            id: i.id,
            storage_path: i.storage_path,
            file_size_bytes: i.file_size_bytes,
          })),
          results,
        },
        null,
        2
      )
    );
    console.log(`Report saved to: ${args.reportOut}`);
  }

  if (args.apply && args.manifestOut) {
    fs.mkdirSync(path.dirname(args.manifestOut), { recursive: true });
    fs.writeFileSync(args.manifestOut, JSON.stringify(manifest, null, 2));
    console.log(`Rollback/cleanup manifest saved to: ${args.manifestOut}`);
  }

  if (stats.errors > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
