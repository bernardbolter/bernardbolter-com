/**
 * Sync Art/Official /ns/ definitions into art-official.org sources.
 *
 *   pnpm exec tsx src/scripts/syncArtOfficialNs.ts
 *
 * Writes terms into the Pages Function, static/ns.jsonld, content/ns.html,
 * and jsonld.js. Override destination with ART_OFFICIAL_ORG_ROOT.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ART_OFFICIAL_ALL_TERMS,
  buildArtOfficialNsDocument,
} from '@/lib/artOfficial/namespace/terms'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../..')
const defaultOrgRoot = path.resolve(repoRoot, '../../../art-official/web/art-official-org')
const orgRoot = process.env.ART_OFFICIAL_ORG_ROOT?.trim() || defaultOrgRoot

function writeJson(filePath: string, value: unknown) {
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function buildNsHtmlTable(): string {
  return ART_OFFICIAL_ALL_TERMS.map((term) => {
    const comment = term.comment
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;')
    return `<tr><td><code>${term.name}</code></td><td>${term.appliesTo}</td><td>${comment}</td></tr>`
  }).join('\n')
}

function patchNsHtml(htmlPath: string) {
  if (!existsSync(htmlPath)) {
    console.warn(`skip ns.html — not found at ${htmlPath}`)
    return
  }
  const html = readFileSync(htmlPath, 'utf8')
  const tableBody = buildNsHtmlTable()
  const replaced = html.replace(/<tbody>[\s\S]*?<\/tbody>/, `<tbody>\n${tableBody}\n</tbody>`)
  if (replaced === html) {
    console.warn('ns.html tbody not matched — left unchanged')
    return
  }
  // Keep the embedded pre example short — point machines at the live document.
  const withNote = replaced.replace(
    /<pre><code>\{[\s\S]*?\}\n<\/code><\/pre>/,
    `<pre><code>// Full @context + @graph (${ART_OFFICIAL_ALL_TERMS.length} terms) served to
// Accept: application/ld+json — also at /ns.jsonld
curl -sH 'Accept: application/ld+json' https://art-official.org/ns/ | head
</code></pre>`,
  )
  writeFileSync(htmlPath, withNote === replaced ? replaced : withNote, 'utf8')
}

function patchJsonldJs(jsPath: string) {
  if (!existsSync(jsPath)) {
    console.warn(`skip jsonld.js — not found at ${jsPath}`)
    return
  }
  const termsLiteral = ART_OFFICIAL_ALL_TERMS.map(
    (term) =>
      `  { name: ${JSON.stringify(term.name)}, appliesTo: ${JSON.stringify(term.appliesTo)}, comment: ${JSON.stringify(term.comment)} },`,
  ).join('\n')
  const source = readFileSync(jsPath, 'utf8')
  const replaced = source.replace(
    /\/\/ Mirrors the "Terms in this namespace" table[\s\S]*?const TERMS = \[[\s\S]*?\];/,
    `// Generated from bernardbolter-com namespace catalog — do not hand-edit.\nconst TERMS = [\n${termsLiteral}\n];`,
  )
  if (replaced === source) {
    // Second pattern: already-generated block
    const again = source.replace(
      /\/\/ Generated from bernardbolter-com namespace catalog[\s\S]*?const TERMS = \[[\s\S]*?\];/,
      `// Generated from bernardbolter-com namespace catalog — do not hand-edit.\nconst TERMS = [\n${termsLiteral}\n];`,
    )
    if (again === source) {
      console.warn('jsonld.js TERMS block not matched — left unchanged')
      return
    }
    writeFileSync(jsPath, again, 'utf8')
    return
  }
  writeFileSync(jsPath, replaced, 'utf8')
}

function writePagesFunction(fnPath: string, doc: Record<string, unknown>) {
  const source = `// Cloudflare Pages Function — content negotiation for /ns/.
// Generated from bernardbolter-com src/lib/artOfficial/namespace/terms.ts
// via \`pnpm exec tsx src/scripts/syncArtOfficialNs.ts\` — do not hand-edit.

const NS_CONTEXT = ${JSON.stringify(doc, null, 2)};

function wantsJsonLd(acceptHeader) {
  const accept = (acceptHeader || "").toLowerCase();
  if (!accept.trim()) return false;

  const parts = accept.split(",").map((part) => {
    const [type, ...params] = part.trim().split(";");
    let q = 1;
    for (const param of params) {
      const match = param.trim().match(/^q=([0-9.]+)$/);
      if (match) q = Number(match[1]);
    }
    return { type: type.trim(), q: Number.isFinite(q) ? q : 1 };
  });

  const jsonTypes = parts.filter(
    (part) =>
      part.type === "application/ld+json" ||
      part.type === "application/json" ||
      part.type.endsWith("+json"),
  );
  const htmlTypes = parts.filter(
    (part) => part.type === "text/html" || part.type === "application/xhtml+xml",
  );

  const bestJson = jsonTypes.reduce((max, part) => Math.max(max, part.q), 0);
  const bestHtml = htmlTypes.reduce((max, part) => Math.max(max, part.q), 0);

  if (bestJson > 0 && bestJson >= bestHtml) return true;
  if (
    (accept.includes("application/ld+json") || accept.includes("application/json")) &&
    (!accept.includes("text/html") || bestJson >= bestHtml)
  ) {
    return true;
  }
  return false;
}

export async function onRequest(context) {
  if (wantsJsonLd(context.request.headers.get("Accept"))) {
    return new Response(JSON.stringify(NS_CONTEXT, null, 2), {
      headers: {
        "content-type": "application/ld+json; charset=utf-8",
        "cache-control": "public, max-age=3600",
        vary: "Accept",
      },
    });
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set("vary", "Accept");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
`
  writeFileSync(fnPath, source, 'utf8')
}

function main() {
  if (!existsSync(orgRoot)) {
    console.error(`art-official-org root not found: ${orgRoot}`)
    console.error('Set ART_OFFICIAL_ORG_ROOT or clone art-official/web/art-official-org beside this repo.')
    process.exit(1)
  }

  const doc = buildArtOfficialNsDocument()
  const termsJsonPath = path.join(orgRoot, 'functions/ns/terms.json')
  const staticJsonldPath = path.join(orgRoot, 'static/ns.jsonld')

  writeJson(termsJsonPath, doc)
  writeJson(staticJsonldPath, doc)
  writePagesFunction(path.join(orgRoot, 'functions/ns/index.js'), doc)
  patchNsHtml(path.join(orgRoot, 'content/ns.html'))
  patchJsonldJs(path.join(orgRoot, 'jsonld.js'))

  writeJson(path.join(orgRoot, 'generated/art-official-ns-terms.json'), {
    generatedFrom: 'bernardbolter-com/src/lib/artOfficial/namespace/terms.ts',
    termCount: ART_OFFICIAL_ALL_TERMS.length,
    terms: ART_OFFICIAL_ALL_TERMS,
  })

  // Also mirror into this repo for tests / offline verify
  writeJson(path.join(repoRoot, 'src/lib/artOfficial/namespace/ns.jsonld'), doc)

  console.log(`Synced ${ART_OFFICIAL_ALL_TERMS.length} terms to ${orgRoot}`)
  console.log(`  ${termsJsonPath}`)
  console.log(`  ${staticJsonldPath}`)
}

main()
