import mongoose from 'mongoose';
import { RUNBOOK_CATEGORIES } from '../config/constants.js';
import { slugify } from '../utils/slugify.js';

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Runbook title is required'],
      trim: true,
      minlength: [3, 'Runbook title must be at least 3 characters'],
      maxlength: [120, 'Runbook title must be at most 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Runbook slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid runbook slug format'],
    },
    category: {
      type: String,
      required: true,
      enum: RUNBOOK_CATEGORIES,
      default: 'incident-response',
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'A runbook may have at most 10 tags',
      },
    },
    stepsMarkdown: {
      type: String,
      required: [true, 'Runbook steps markdown is required'],
      minlength: [10, 'Runbook steps must be at least 10 characters'],
      maxlength: [20000, 'Runbook steps must be at most 20000 characters'],
    },
    estimatedMinutes: {
      type: Number,
      min: [1, 'Estimated duration must be at least 1 minute'],
      max: [1440, 'Estimated duration must be at most 1440 minutes'],
      default: 15,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

runbookSchema.virtual('service', {
  ref: 'Service',
  localField: 'serviceId',
  foreignField: '_id',
  justOne: true,
});

runbookSchema.pre('validate', function normalizeRunbook(next) {
  if (!this.slug && this.title) {
    this.slug = slugify(this.title);
  }
  if (Array.isArray(this.tags)) {
    const normalized = this.tags
      .map((tag) => String(tag).trim().toLowerCase())
      .filter(Boolean);
    this.tags = [...new Set(normalized)].slice(0, 10);
  }
  next();
});

runbookSchema.index({ serviceId: 1, category: 1 });
runbookSchema.index({ tags: 1 });
runbookSchema.index({ updatedAt: -1 });

export const Runbook = mongoose.model('Runbook', runbookSchema);
