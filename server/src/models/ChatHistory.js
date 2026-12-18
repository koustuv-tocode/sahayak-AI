import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    provider: { type: String, default: '' },
    fallbackUsed: { type: Boolean, default: false },
    highlights: { type: mongoose.Schema.Types.Mixed, default: [] },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatHistorySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    retailerId: { type: String, required: true, index: true },
    datasetId: { type: String, default: 'ALL' },
    conversationId: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: 'Retail Analytics Session', trim: true, maxlength: 180 },
    messages: { type: [chatMessageSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id?.toString?.() || ret.conversationId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

chatHistorySchema.index({ userId: 1, retailerId: 1, updatedAt: -1 });

export const ChatHistory =
  mongoose.models.ChatHistory || mongoose.model('ChatHistory', chatHistorySchema);
