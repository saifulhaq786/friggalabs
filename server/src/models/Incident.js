import mongoose from 'mongoose';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  TIMELINE_TYPES,
} from '../config/constants.js';

const actionItemSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Action item text is required'],
      trim: true,
      minlength: [1, 'Action item text cannot be empty'],
      maxlength: [300, 'Action item text must be at most 300 characters'],
    },
    owner: {
      type: String,
      trim: true,
      maxlength: [80, 'Action item owner must be at most 80 characters'],
      default: '',
    },
    done: {
      type: Boolean,
      default: false,
    },
  },
  { id: false }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    author: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
      default: 'System',
    },
    type: {
      type: String,
      required: true,
      enum: TIMELINE_TYPES,
      default: 'note',
    },
    message: {
      type: String,
      required: [true, 'Timeline message is required'],
      trim: true,
      minlength: [1, 'Timeline message cannot be empty'],
      maxlength: [2000, 'Timeline message must be at most 2000 characters'],
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
  },
  { id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^INC-\d+$/, 'Invalid incidentKey format'],
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [140, 'Incident title must be at most 140 characters'],
    },
    summary: {
      type: String,
      trim: true,
      maxlength: [2000, 'Incident summary must be at most 2000 characters'],
      default: '',
    },
    severity: {
      type: String,
      required: true,
      enum: INCIDENT_SEVERITIES,
      default: 'sev3',
    },
    status: {
      type: String,
      required: true,
      enum: INCIDENT_STATUSES,
      default: 'open',
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'serviceId is required'],
    },
    runbookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Runbook',
      default: null,
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: [80, 'Assignee must be at most 80 characters'],
      default: '',
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    mitigatedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [4000, 'Root cause must be at most 4000 characters'],
      default: '',
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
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

incidentSchema.virtual('service', {
  ref: 'Service',
  localField: 'serviceId',
  foreignField: '_id',
  justOne: true,
});

incidentSchema.virtual('runbook', {
  ref: 'Runbook',
  localField: 'runbookId',
  foreignField: '_id',
  justOne: true,
});

incidentSchema.virtual('resolutionMinutes').get(function getResolutionMinutes() {
  if (!this.resolvedAt || !this.startedAt) return null;
  return Math.max(0, Math.round((this.resolvedAt.getTime() - this.startedAt.getTime()) / 60000));
});

incidentSchema.index({ status: 1, severity: 1, startedAt: -1 });
incidentSchema.index({ serviceId: 1, status: 1 });
incidentSchema.index({ resolvedAt: 1 });

export const Incident = mongoose.model('Incident', incidentSchema);
