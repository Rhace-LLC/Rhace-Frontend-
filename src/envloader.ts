/**
 * Application Environment Configuration
 * Centralized object mimicking "const env = process.env"
 */
export const envConfig = Object.freeze({
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  socketUrl: import.meta.env.VITE_SOCKET_URL,
  cloudinaryUploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET,
  cloudinaryCloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME,

  // Public contact details. Any left unset are simply not shown.
  contactPhone: import.meta.env.VITE_CONTACT_PHONE,
  contactEmail: import.meta.env.VITE_CONTACT_EMAIL,
  contactAddress: import.meta.env.VITE_CONTACT_ADDRESS,
  contactHours: import.meta.env.VITE_CONTACT_HOURS,
  socialInstagram: import.meta.env.VITE_SOCIAL_INSTAGRAM,
  socialTwitter: import.meta.env.VITE_SOCIAL_TWITTER,
  socialFacebook: import.meta.env.VITE_SOCIAL_FACEBOOK,
  socialLinkedin: import.meta.env.VITE_SOCIAL_LINKEDIN,

  // Built-in Vite environment helpers
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
});

// Optional: Fallback check to alert you during development if a variable is missing
if (import.meta.env.DEV) {
  Object.entries(envConfig).forEach(([key, value]) => {
    if (key.startsWith('contact') || key.startsWith('social')) return;
    if (value === undefined || value === '') {
      console.warn(`⚠️ Environmental variable warning: "${key}" is currently undefined or empty.`);
    }
  });
}
