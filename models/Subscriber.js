const mongoose = require('mongoose');

const subscriberSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

subscriberSchema.index({ createdAt: -1 });

const Subscriber = mongoose.model('Subscriber', subscriberSchema);
module.exports = Subscriber;
