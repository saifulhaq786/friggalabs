import mongoose from 'mongoose';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
  SERVICE_TIERS,
} from '../config/constants.js';
import { slugify } from '../utils/slugify.js';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name must be at most 80 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Service slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid service slug format'],
    },
    owner: {
      type: String,
      required: [true, 'Service owner is required'],
      trim: true,
      minlength: [1, 'Service owner is required'],
      maxlength: [80, 'Service owner must be at most 80 characters'],
    },
    tier: {
      type: String,
      required: true,
      enum: SERVICE_TIERS,
      default: 'medium',
    },
    environment: {
      type: String,
      required: true,
      enum: SERVICE_ENVIRONMENTS,
      default: 'production',
    },
    healthStatus: {
      type: String,
      required: true,
      enum: SERVICE_HEALTH_STATUSES,
      default: 'operational',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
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

serviceSchema.pre('validate', function generateServiceSlug(next) {
  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  }
  next();
});

serviceSchema.index({ healthStatus: 1, tier: 1 });
serviceSchema.index({ name: 1 });

export const Service = mongoose.model('Service', serviceSchema);
