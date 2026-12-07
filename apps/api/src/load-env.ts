import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Local development: read the .env at the repository root (Node's built-in
// loader, no dotenv). Real environment variables always win, and in Docker
// there is no file, so nothing happens.
const file = resolve(import.meta.dirname, '../../../.env');
if (existsSync(file)) process.loadEnvFile(file);
