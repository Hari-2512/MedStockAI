import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createSeedData, todayISO } from './data/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STORE_PATH =
  process.env.MEDSTOCK_STORE_PATH || path.join(__dirname, 'data', 'store.json');

export function ensureStore(storePath = DEFAULT_STORE_PATH) {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(storePath)) {
    const seed = createSeedData(todayISO());
    fs.writeFileSync(storePath, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(storePath, 'utf8');
  return JSON.parse(raw);
}

export function readStore(storePath = DEFAULT_STORE_PATH) {
  return ensureStore(storePath);
}

export function writeStore(data, storePath = DEFAULT_STORE_PATH) {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${storePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
  return data;
}

export function resetStore(storePath = DEFAULT_STORE_PATH, asOfDate = todayISO()) {
  const seed = createSeedData(asOfDate);
  return writeStore(seed, storePath);
}

export { DEFAULT_STORE_PATH };
