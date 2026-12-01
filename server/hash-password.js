import { hashPassword } from './staffAuth.js';

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run staff:hash-password -- "your-password"');
  process.exit(1);
}
console.log(hashPassword(password));
