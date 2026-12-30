import Counter from '../models/Counter.js';

export async function nextNumber(key, prefix = '', padLength = 4) {
  const doc = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}${String(doc.seq).padStart(padLength, '0')}`;
}
