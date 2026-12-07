#!/usr/bin/env node
// Fetch LXGW WenKai (霞鹜文楷) font files at build/dev time.
//
// The TTF binaries (~26MB each) are intentionally NOT committed to the
// repository. This script downloads them from the official lxgw/LxgwWenKai
// GitHub Release, pinned to a fixed version and verified by SHA256.
// License: SIL Open Font License 1.1 (see public/fonts/OFL.txt).
//
// Behavior:
// - If a font file already exists and its SHA256 matches, it is kept.
// - Otherwise the file is downloaded, verified, and written atomically.
// - Any download or checksum failure exits non-zero with a clear message.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FONT_VERSION = "v1.530";
const RELEASE_BASE = `https://github.com/lxgw/LxgwWenKai/releases/download/${FONT_VERSION}`;

const FONTS = [
  {
    name: "LXGWWenKai-Regular.ttf",
    sha256: "2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b",
  },
  {
    name: "LXGWWenKai-Medium.ttf",
    sha256: "f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a",
  },
];

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const fontsDir = join(projectRoot, "public", "fonts");

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

async function fetchFont(font) {
  const target = join(fontsDir, font.name);

  if (existsSync(target)) {
    const current = sha256(readFileSync(target));
    if (current === font.sha256) {
      console.log(`[fetch-fonts] ${font.name} already present, SHA256 OK, skipping.`);
      return;
    }
    console.log(`[fetch-fonts] ${font.name} exists but SHA256 mismatch, re-downloading.`);
  }

  const url = `${RELEASE_BASE}/${font.name}`;
  console.log(`[fetch-fonts] Downloading ${font.name} from ${url}`);

  let response;
  try {
    response = await fetch(url, { redirect: "follow" });
  } catch (err) {
    throw new Error(`network error downloading ${font.name}: ${err.message}`);
  }
  if (!response.ok) {
    throw new Error(`download of ${font.name} failed: HTTP ${response.status} ${response.statusText}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const actual = sha256(buffer);
  if (actual !== font.sha256) {
    throw new Error(
      `SHA256 mismatch for ${font.name}: expected ${font.sha256}, got ${actual}. Refusing to write.`
    );
  }

  const tmp = `${target}.tmp`;
  writeFileSync(tmp, buffer);
  renameSync(tmp, target);
  console.log(`[fetch-fonts] ${font.name} downloaded and verified (${buffer.length} bytes).`);
}

try {
  for (const font of FONTS) {
    await fetchFont(font);
  }
} catch (err) {
  console.error(`[fetch-fonts] ERROR: ${err.message}`);
  console.error(
    "[fetch-fonts] Fonts are required for build/dev. Check network access to github.com, " +
      "or manually place LXGWWenKai-Regular.ttf / LXGWWenKai-Medium.ttf (v1.530) into public/fonts/."
  );
  process.exit(1);
}
