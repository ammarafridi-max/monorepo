import mongoose from 'mongoose';
import validator from 'validator';
import bcrypt from 'bcryptjs';

const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{7,49}$/;
export const ADMIN_ROLES = ['admin', 'agent', 'blog-manager', 'support'];

const authorProfileFields = {
  slug: { type: String, lowercase: true, trim: true, maxlength: 80, default: '' },
  jobTitle: { type: String, trim: true, maxlength: 120, default: '' },
  bio: { type: String, trim: true, maxlength: 1500, default: '' },
  credentials: { type: [String], default: [] },
  expertise: { type: [String], default: [] },
  avatarUrl: { type: String, trim: true, default: '' },
  sameAs: { type: [String], default: [] },
};

const OrganizationAuthorProfileSchema = new mongoose.Schema(
  {
    organization: { type: String, lowercase: true, trim: true, required: true },
    ...authorProfileFields,
  },
  { _id: false },
);

const MembershipSchema = new mongoose.Schema(
  {
    organization: { type: String, lowercase: true, trim: true, required: true },
    role: { type: String, lowercase: true, enum: ADMIN_ROLES, required: true },
  },
  { _id: false },
);

const AdminUserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name for the user'],
      trim: true,
      maxlength: 100,
    },
    username: {
      type: String,
      lowercase: true,
      unique: true,
      required: [true, 'Username is required'],
      trim: true,
      minlength: [8, 'Username must be at least 8 characters long'],
      maxlength: 50,
      match: [USERNAME_REGEX, 'Username must use lowercase letters, numbers, dots, underscores, or hyphens'],
    },
    email: {
      type: String,
      lowercase: true,
      unique: true,
      required: [true, 'Email is required'],
      trim: true,
      validate: [validator.isEmail, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters long'],
      select: false,
    },
    role: {
      type: String,
      lowercase: true,
      enum: ADMIN_ROLES,
      default: 'agent',
      required: true,
    },
    isSuperAdmin: {
      type: Boolean,
      default: false,
    },
    memberships: {
      type: [MembershipSchema],
      default: undefined,
    },
    status: {
      type: String,
      uppercase: true,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    passwordChangedAt: {
      type: Date,
      select: false,
    },
    authorProfile: authorProfileFields,
    authorProfiles: {
      type: [OrganizationAuthorProfileSchema],
      default: undefined,
    },
  },
  { timestamps: true, toJSON: true },
);

AdminUserSchema.index(
  { 'authorProfile.slug': 1 },
  {
    name: 'authorProfile.slug_1',
    unique: true,
    partialFilterExpression: { 'authorProfile.slug': { $gt: '' } },
  },
);

AdminUserSchema.index({ 'authorProfiles.organization': 1, 'authorProfiles.slug': 1 });

AdminUserSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) {
    this.passwordChangedAt = new Date(Date.now() - 1000); 
  }
});

AdminUserSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return bcrypt.compare(candidatePassword, userPassword);
};

export default AdminUserSchema;
