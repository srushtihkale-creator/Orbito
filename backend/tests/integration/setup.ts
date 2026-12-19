import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

export function getTestDatabaseUrl(): string {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) {
    throw new Error(
      'DATABASE_URL_TEST is not set. Configure it in backend/.env or backend/.env.local to run integration tests against orbito_test.',
    );
  }

  let dbName = '';
  try {
    dbName = new URL(testUrl).pathname.replace(/^\//, '');
  } catch {
    throw new Error('DATABASE_URL_TEST is not a valid PostgreSQL connection URL.');
  }

  if (dbName === 'orbito_dev') {
    throw new Error(
      'Refusing to run integration tests against orbito_dev. Point DATABASE_URL_TEST at orbito_test.',
    );
  }

  return testUrl;
}
