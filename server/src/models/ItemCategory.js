import mongoose from 'mongoose';

const itemCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
  },
  { timestamps: true }
);

export default mongoose.model('ItemCategory', itemCategorySchema);
