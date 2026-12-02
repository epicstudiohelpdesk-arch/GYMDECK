import type { Config } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.central' });
dotenv.config();

export default {
  schema: './shared/central-database/schema/*.ts',
  out: './shared/central-database/migrations',
  driver: 'pg',
  dbCredentials: {
    connectionString:
      process.env.CENTRAL_DATABASE_URL ||
      'postgresql://gymdeck_central_user:gymdeck_central_dev_password@localhost:5432/gymdeck_central',
  },
  verbose: true,
  strict: true,
} satisfies Config;
