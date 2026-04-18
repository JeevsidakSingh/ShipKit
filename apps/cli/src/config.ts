import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export interface ShipKitConfig {
  apiKey: string | null;
}

const CONFIG_DIR = path.join(os.homedir(), '.shipkit');
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

/**
 * Loads the ShipKit config from ~/.shipkit/config.json.
 * Returns { apiKey: null } if the file does not exist.
 * @returns The current config object
 */
export function loadConfig(): ShipKitConfig {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { apiKey: null };
  }
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'apiKey' in parsed &&
      (typeof (parsed as Record<string, unknown>).apiKey === 'string' ||
        (parsed as Record<string, unknown>).apiKey === null)
    ) {
      return parsed as ShipKitConfig;
    }
    return { apiKey: null };
  } catch {
    return { apiKey: null };
  }
}

/**
 * Saves the ShipKit config to ~/.shipkit/config.json.
 * Creates the directory if it does not exist.
 * @param config - The config object to persist
 */
export function saveConfig(config: ShipKitConfig): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}
