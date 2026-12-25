/**
 * Nightly corpus artifact build — one assembler for disk + optional R2 copy.
 *
 * Usage:
 *   pnpm corpus:build
 *   pnpm corpus:build -- --skip-r2
 *
 * Writes:
 *   data/corpus/corpus.json
 *   data/corpus/briefing.json
 *   data/corpus/build-report.json
 */
import { writeFile } from 'node:fs/promises'

import dotenv from 'dotenv'

dotenv.config({ path: '.env', override: true })
dotenv.config({ path: '.env.local', override: true })

import { getPayload } from 'payload'

import { assembleCorpusArtifact } from '@/lib/corpus/artifact/assembleCorpusArtifact'
import { acquireCorpusBuildLock } from '@/lib/corpus/artifact/corpusBuildLock'
import { corpusBuildReportPath } from '@/lib/corpus/artifact/paths'
import { uploadCorpusArtifactToR2 } from '@/lib/corpus/artifact/uploadCorpusArtifactR2'
import config from '@payload-config'

async function main() {
  const skipR2 = process.argv.includes('--skip-r2')
  const lock = await acquireCorpusBuildLock('nightly-or-manual-corpus-build')
  try {
  const payload = await getPayload({ config })
  const assembled = await assembleCorpusArtifact(payload)
  const report = assembled.report
  const paths = assembled.paths

  const briefingRefused = report.warnings.some((warning) =>
    warning.startsWith('BRIEFING OVER HARD LIMIT:'),
  )

  if (briefingRefused) {
    report.r2Upload = { ok: false, error: 'skipped (briefing over hard limit)' }
    await writeFile(corpusBuildReportPath(), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    console.error('[corpus:build] briefing over 100,000 characters; previous briefing kept; R2 not updated')
  } else if (!skipR2) {
    const upload = await uploadCorpusArtifactToR2()
    report.r2Upload = upload
    if (!upload.ok) {
      report.warnings.push(`R2 upload failed: ${upload.error ?? 'unknown'}`)
      console.error('[corpus:build] R2 upload failed:', upload.error)
    } else {
      console.log('[corpus:build] R2 uploaded:', upload.keys.join(', '))
    }
    await writeFile(corpusBuildReportPath(), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  } else {
    report.r2Upload = { ok: false, error: 'skipped (--skip-r2)' }
    await writeFile(corpusBuildReportPath(), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  }

  console.log('[corpus:build] wrote', paths)
  console.log(
    JSON.stringify(
      {
        generatedAt: report.generatedAt,
        counts: report.counts,
        sizesBytes: report.sizesBytes,
        briefingTokenEstimate: report.briefingTokenEstimate,
        warnings: report.warnings,
        reasoningStatusAudit: {
          completeWithNoIntent: report.reasoningStatusAudit.completeWithNoIntent.length,
          intentNotMarkedComplete: report.reasoningStatusAudit.intentNotMarkedComplete.length,
        },
        reasoningEvidence: {
          derivedDistribution: report.reasoningEvidence.derivedDistribution,
          partialSplit: {
            sessionButNoWhy: report.reasoningEvidence.partialSplit.sessionButNoWhy.length,
            whyButNoSession: report.reasoningEvidence.partialSplit.whyButNoSession.length,
          },
          completeEvidence: {
            liveTimeline: report.reasoningEvidence.completeEvidence.liveTimeline.length,
            envelopeTranscript:
              report.reasoningEvidence.completeEvidence.envelopeTranscriptEmptyTimeline.length,
          },
          ghostShellSessions: report.reasoningEvidence.ghostShellSessions.length,
        },
        brokenInternalLinks: report.brokenInternalLinks.length,
        publicProseMarkers: report.publicProseMarkers.length,
        privacyScan: report.privacyScan,
        r2Upload: report.r2Upload,
      },
      null,
      2,
    ),
  )

  if (!report.privacyScan.briefingClean) {
    process.exit(2)
  }
  if (briefingRefused) {
    process.exitCode = 1
    return
  }
  } finally {
    await lock.release()
  }
  // Payload/getPayload leaves open handles — exit explicitly so systemd oneshot
  // does not sit until TimeoutStartSec and report "failed (Result: timeout)".
  process.exit(process.exitCode ?? 0)
}

main().catch((error) => {
  console.error('[corpus:build] failed', error)
  process.exit(1)
})
