import { Command } from 'commander';
import { execSync } from 'node:child_process';
import readline from 'node:readline';
import { saveConfig } from '../config.js';

const AUTH_URL = 'https://shipkit.dev/cli-auth';

/**
 * Opens the given URL in the system default browser, cross-platform.
 * @param url - The URL to open
 */
function openBrowser(url: string): void {
  const platform = process.platform;
  try {
    if (platform === 'darwin') {
      execSync(`open "${url}"`, { stdio: 'ignore' });
    } else if (platform === 'win32') {
      execSync(`start "" "${url}"`, { stdio: 'ignore' });
    } else {
      execSync(`xdg-open "${url}"`, { stdio: 'ignore' });
    }
  } catch {
    // Browser open failed — user will paste token manually
  }
}

/**
 * Prompts the user to paste their API token from stdin.
 * @returns A promise that resolves to the trimmed token string
 */
function promptForToken(): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question('Paste your API token here: ', (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/**
 * Creates the `shipkit login` command.
 * Opens a browser to the CLI auth page, prompts for the token,
 * saves it to ~/.shipkit/config.json, and prints a success message.
 * @returns The configured Command instance
 */
export function createLoginCommand(): Command {
  return new Command('login')
    .description('Authenticate with ShipKit using your API token')
    .action(async () => {
      console.log(`\nOpening ${AUTH_URL} in your browser...\n`);
      openBrowser(AUTH_URL);
      console.log(
        'If the browser did not open, visit the URL above manually.\n'
      );

      const token = await promptForToken();

      if (!token) {
        console.error('No token provided. Login cancelled.');
        process.exit(1);
      }

      saveConfig({ apiKey: token });

      console.log('\n✓ Logged in successfully!');
      console.log('  Config saved to ~/.shipkit/config.json');
      console.log('\nRun `shipkit scan <github-url>` to start scanning.\n');
    });
}
