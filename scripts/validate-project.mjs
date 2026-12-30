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
      try { JSON.parse(fs.readFileSync(path.join(root, resolved), "utf8")); }
      catch (error) { fail(`Invalid JSON in ${resolved}: ${error.message}`); }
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
