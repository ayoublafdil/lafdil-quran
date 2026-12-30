import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const entrypoints = ["index.html", "mushaf.html", "voice-following.html"];
const errors = [];
const checkedScripts = new Set();
const checkedStyles = new Set();

function fail(message) {
  errors.push(message);
}

function localPath(value, baseFile) {
  const clean = value.trim().replace(/[?#].*$/, "");
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean) || clean.startsWith("#")) return null;
  let decoded;
  try { decoded = decodeURIComponent(clean); }
  catch { fail(`Invalid URL encoding in ${baseFile}: ${value}`); return null; }
  const relative = decoded.startsWith("/") ? decoded.slice(1) : path.posix.join(path.posix.dirname(baseFile), decoded);
  return path.posix.normalize(relative);
}

function checkFile(reference, baseFile, kind) {
  const resolved = localPath(reference, baseFile);
  if (resolved === null) return null;
  const absolute = path.join(root, resolved);
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    fail(`Missing local ${kind}: ${reference} (referenced by ${baseFile})`);
    return null;
  }
  return resolved;
}

for (const htmlFile of entrypoints) {
  const absolute = path.join(root, htmlFile);
  if (!fs.existsSync(absolute)) {
    fail(`Missing entry page: ${htmlFile}`);
    continue;
  }
  const html = fs.readFileSync(absolute, "utf8");
  const ids = [...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) fail(`Duplicate id "${id}" in ${htmlFile}`);
    seen.add(id);
  }

  for (const match of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const value = match[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:|blob:|#|\/\/)/i.test(value)) continue;
    const resolved = checkFile(value, htmlFile, "asset");
    if (!resolved) continue;
    if (/\.m?js$/i.test(resolved)) checkedScripts.add(resolved);
    if (/\.css$/i.test(resolved)) checkedStyles.add(resolved);
    if (/\.json$/i.test(resolved) && /manifest\.json$/i.test(resolved)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(path.join(root, resolved), "utf8"));
        const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
        const requiredSizes = ["192x192", "512x512"];
        for (const size of requiredSizes) {
          if (!icons.some(icon => icon.type === "image/png" && (icon.sizes || "").split(/\\s+/).includes(size))) {
            fail(`Manifest ${resolved} is missing a PNG icon declared as ${size}.`);
          }
        }
        for (const icon of icons) {
          if (!icon.src) { fail(`Manifest ${resolved} contains an icon without a source.`); continue; }
          const iconFile = checkFile(icon.src, resolved, "manifest icon");
          if (!iconFile || icon.type !== "image/png") continue;
          const bytes = fs.readFileSync(path.join(root, iconFile));
          const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
          if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature)) {
            fail(`Invalid PNG icon file: ${iconFile}`);
            continue;
          }
          const actualSize = `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
          if (!(icon.sizes || "").split(/\\s+/).includes(actualSize)) {
            fail(`Manifest icon size mismatch for ${iconFile}: declared ${icon.sizes || "none"}, actual ${actualSize}.`);
          }
        }
      } catch (error) { fail(`Invalid manifest in ${resolved}: ${error.message}`); }
    }
  }

  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    if (/\btype\s*=\s*["'](?:application\/json|application\/ld\+json)["']/i.test(match[1])) continue;
    const source = match[2].trim();
    if (!source) continue;
    try { new vm.Script(source, { filename: `${htmlFile}:inline-script` }); }
    catch (error) { fail(`Invalid inline JavaScript in ${htmlFile}: ${error.message}`); }
  }
}

for (const script of checkedScripts) {
  try {
    new vm.Script(fs.readFileSync(path.join(root, script), "utf8"), { filename: script });
  } catch (error) {
    fail(`Invalid JavaScript in ${script}: ${error.message}`);
  }
}

for (const stylesheet of checkedStyles) {
  const css = fs.readFileSync(path.join(root, stylesheet), "utf8");
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const value = match[1].trim();
    if (/^(?:https?:|data:|blob:|#|\/\/)/i.test(value)) continue;
    checkFile(value, stylesheet, "CSS asset");
  }
}

if (errors.length) {
  console.error("Project validation failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log("Project validation passed.");
  console.log(`Checked ${entrypoints.length} HTML entry pages, ${checkedScripts.size} JavaScript files, and ${checkedStyles.size} stylesheets.`);
}
