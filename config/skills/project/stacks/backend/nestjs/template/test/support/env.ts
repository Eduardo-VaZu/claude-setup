// Runs before every integration file: the app under test connects to <DB_NAME>_test, never
// to the database you work with.
const url = process.env.TEST_DATABASE_URL ?? '';
if (!/_test$/.test(new URL(url).pathname)) {
  throw new Error('TEST_DATABASE_URL must point at a database whose name ends in _test');
}
process.env.DATABASE_URL = url;
