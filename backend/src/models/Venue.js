import mongoose from 'mongoose';

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: (val) => Array.isArray(val) && val.length === 2,
        message: 'GeoJSON coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Venue name is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Venue address is required'],
      trim: true,
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    coordinates: {
      type: geoPointSchema,
      default: undefined,
    },
    capacity: {
      type: Number,
      required: [true, 'Venue capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },
    facilities: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

venueSchema.index({ name: 1 });
venueSchema.index({ city: 1 });
venueSchema.index({ coordinates: '2dsphere' });

const Venue = mongoose.model('Venue', venueSchema);

export default Venue;
