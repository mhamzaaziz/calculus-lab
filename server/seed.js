const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const store = require('./store');

if (!process.env.MONGO_URI) {
  const rootEnv = path.resolve(__dirname, '../.env');
  if (fs.existsSync(rootEnv)) {
    process.loadEnvFile(rootEnv);
  }
}

const SEED_USERS = [
  {
    email: 'admin@calculuslab.dev',
    password: 'AdminPassword123!',
    role: 'admin',
  },
  {
    email: 'student@calculuslab.dev',
    password: 'StudentPassword123!',
    role: 'student',
  },
];

async function seed() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/calculus_lab';
  await store.initialize(mongoUri);
  try {
    for (const account of SEED_USERS) {
      const passwordHash = await bcrypt.hash(account.password, 12);
      await store.upsertSeedUser(account.email.toLowerCase(), passwordHash, account.role);
      console.log(`Seeded ${account.role}: ${account.email}`);
    }
  } finally {
    await store.disconnect();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});
