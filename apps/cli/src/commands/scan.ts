import { Command } from 'commander';

/**
 * Creates the `shipkit scan <url>` command.
 * Full implementation in Phase 2b–2d.
 * @returns The configured Command instance
 */
export function createScanCommand(): Command {
  return new Command('scan')
    .description('Scan a GitHub repository for production-readiness issues')
    .argument('<url>', 'GitHub repository URL to scan')
    .action((_url: string) => {
      console.log('Scan starting...');
      process.exit(0);
    });
}
