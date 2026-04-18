#!/usr/bin/env node
import { Command } from 'commander';
import { createScanCommand } from './commands/scan.js';
import { createLoginCommand } from './commands/login.js';

const program = new Command();

program
  .name('shipkit')
  .description('Production-readiness scanner for AI-generated apps')
  .version('0.1.0');

program.addCommand(createScanCommand());
program.addCommand(createLoginCommand());

program.parse();
