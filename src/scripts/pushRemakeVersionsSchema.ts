/**
 * Prefer the non-interactive SQL migration:
 *   npx tsx src/scripts/addRemakeVersionsSchema.ts
 *
 * Interactive Drizzle push hangs on enum create-vs-rename prompts against this DB.
 * This file remains only as a pointer for anyone who finds the old command.
 */
console.error(
  'Use: npx tsx src/scripts/addRemakeVersionsSchema.ts\n' +
    '(Interactive PAYLOAD_DATABASE_PUSH is not safe for remakeVersions on this database.)',
)
process.exit(1)
