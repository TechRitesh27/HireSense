export const REGEX = {
  NAME: /^[a-zA-Z\s.'-]{2,100}$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  PHONE: /^[+]?[0-9\s\-()]{7,15}$/,
  OTP: /^\d{6}$/,
  URL: /^https?:\/\/.+/i,
  SKILLS_CSV: /^[a-zA-Z0-9\s+#./,-]{2,1000}$/,
};

export const VALIDATION_RULES = {
  fullName: {
    required: 'Full name is required',
    pattern: { value: REGEX.NAME, message: 'Enter a valid name (2-100 letters/spaces)' },
  },
  email: {
    required: 'Email address is required',
    pattern: { value: REGEX.EMAIL, message: 'Enter a valid email address' },
  },
  phone: {
    required: 'Phone number is required',
    pattern: { value: REGEX.PHONE, message: 'Enter a valid phone number (7-15 digits)' },
  },
  password: {
    required: 'Password is required',
    minLength: { value: 6, message: 'Password must be at least 6 characters' },
  },
  otp: {
    required: '6-digit OTP is required',
    pattern: { value: REGEX.OTP, message: 'OTP must be exactly 6 digits' },
  },
  url: {
    required: 'URL is required',
    pattern: { value: REGEX.URL, message: 'URL must start with http:// or https://' },
  },
  graduationYear: {
    required: 'Graduation year is required',
    min: { value: 1970, message: 'Year must be >= 1970' },
    max: { value: 2035, message: 'Year must be <= 2035' },
  },
};
