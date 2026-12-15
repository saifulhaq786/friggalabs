import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false }
);

/**
 * Atomically increments and returns the next sequence number for a named counter.
 */
counterSchema.statics.nextSeq = async function nextSeq(key = 'incident') {
  const doc = await this.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
};

/**
 * Generates the next sequential incident key (e.g. INC-101).
 */
counterSchema.statics.getNextIncidentKey = async function getNextIncidentKey() {
  const seq = await this.nextSeq('incident');
  return `INC-${100 + seq}`;
};

export const Counter = mongoose.model('Counter', counterSchema);
