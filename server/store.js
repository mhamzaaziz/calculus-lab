const mongoose = require('mongoose');

const owner = { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true };
const timestamps = { timestamps: { createdAt: true, updatedAt: false }, versionKey: false };
const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      email: { type: String, required: true, unique: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['student', 'admin'], default: 'student' },
    },
    timestamps,
  ),
);
const historySchema = new mongoose.Schema(
  {
    owner,
    topic: { type: String, required: true },
    problem: { type: mongoose.Schema.Types.Mixed, required: true },
    solution: { type: mongoose.Schema.Types.Mixed, required: true },
    favorite: { type: Boolean, default: false },
  },
  timestamps,
);
historySchema.index({ owner: 1, createdAt: -1, _id: -1 });
historySchema.index({ owner: 1, favorite: 1, createdAt: -1, _id: -1 });
const History = mongoose.model('History', historySchema);

const attemptSchema = new mongoose.Schema(
  {
    owner,
    tokenId: { type: String, required: true },
    topic: { type: String, required: true },
    difficulty: { type: String, required: true },
    correct: { type: Boolean, required: true },
  },
  timestamps,
);
attemptSchema.index({ owner: 1, tokenId: 1 }, { unique: true });
attemptSchema.index({ owner: 1, createdAt: -1 });
const Attempt = mongoose.model('Attempt', attemptSchema);

let connectionPromise = null;

async function initialize(uri) {
  if (mongoose.connection.readyState === 1) return;
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 7000, maxPoolSize: 10 })
      .then(() => Promise.all([User.init(), History.init(), Attempt.init()]))
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }
  await connectionPromise;
}

async function record(owner, tokenId, topic, difficulty, correct) {
  try {
    await Attempt.updateOne(
      { owner, tokenId },
      { $setOnInsert: { owner, tokenId, topic, difficulty, correct, createdAt: new Date() } },
      { upsert: true, timestamps: false },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

async function history(owner, onlyFavorites, page) {
  const filter = { owner, ...(onlyFavorites && { favorite: true }) };
  const rows = await History.find(filter, { owner: 0 })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * 15)
    .limit(16)
    .lean();
  return { items: rows.slice(0, 15), hasMore: rows.length > 15 };
}

async function progress(userId) {
  const owner = new mongoose.Types.ObjectId(userId);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 29);
  const [solves, attempts, daily] = await Promise.all([
    History.aggregate([{ $match: { owner } }, { $group: { _id: '$topic', solved: { $sum: 1 } } }]),
    Attempt.aggregate([
      { $match: { owner } },
      { $group: { _id: '$topic', attempted: { $sum: 1 }, correct: { $sum: { $toInt: '$correct' } } } },
    ]),
    Attempt.aggregate([
      { $match: { owner, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
          attempted: { $sum: 1 },
          correct: { $sum: { $toInt: '$correct' } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const topics = {};
  for (const { _id, solved } of solves) topics[_id] = { solved };
  for (const { _id, attempted, correct } of attempts)
    topics[_id] = { ...topics[_id], attempted, correct };
  return { topics, daily: daily.map(({ _id, ...rest }) => ({ date: _id, ...rest })) };
}

module.exports = {
  ping: () => {
    if (!mongoose.connection.db) throw new Error('Database not connected');
    return mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
  },
  initialize,
  disconnect: () => mongoose.disconnect(),
  upsertSeedUser: (email, passwordHash, role) =>
    User.findOneAndUpdate(
      { email },
      { $set: { passwordHash, role } },
      { upsert: true, new: true },
    ).lean(),
  record,
  history,
  progress,
  createUser: (email, passwordHash) => User.create({ email, passwordHash }),
  findUserByEmail: (email) => User.findOne({ email }).lean(),
  findUserById: (id) => User.findById(id).select('email').lean(),
  saveSolve: async (owner, problem, solution) =>
    String((await History.create({ owner, topic: problem.topic, problem, solution }))._id),
  favorite: async (owner, id, favorite) =>
    (await History.updateOne({ owner, _id: id }, { $set: { favorite } })).matchedCount === 1,
};
