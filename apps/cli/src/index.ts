#!/usr/bin/env node
// CLI entry point — implementation in Phase 2
import { Command } from 'commander';

const program = new Command();

program
  .name('shipkit')
  .description('Production-readiness scanner for AI-generated apps')
  .version('0.1.0');

// Commands wired up in Phase 2
// program.addCommand(scanCommand);
// program.addCommand(authCommand);

program.parse();
