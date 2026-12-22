export const CUISINE_OPTIONS = [
  ['nigerian', 'Nigerian'],
  ['afro-fusion', 'Afro-Fusion'],
  ['continental', 'Continental'],
  ['chinese', 'Chinese'],
  ['pan-asian', 'Pan-Asian'],
  ['italian', 'Italian'],
  ['lebanese', 'Lebanese'],
  ['american', 'American'],
  ['seafood', 'Seafood'],
  ['grills', 'Grills & Suya'],
  ['mediterranean', 'Mediterranean'],
  ['indian', 'Indian'],
  ['french', 'French'],
  ['mexican', 'Mexican'],
  ['caribbean', 'Caribbean'],
  ['japanese', 'Japanese'],
  ['thai', 'Thai'],
  ['brunch-and-cafe', 'Brunch & Cafe'],
  ['pastry-and-bakery', 'Pastry & Bakery'],
  ['vegetarian-vegan', 'Vegetarian & Vegan'],
] as const;

export const DAY_OPTIONS = [
  ['monday', 'Mon'],
  ['tuesday', 'Tue'],
  ['wednesday', 'Wed'],
  ['thursday', 'Thu'],
  ['friday', 'Fri'],
  ['saturday', 'Sat'],
  ['sunday', 'Sun'],
] as const;

export const AGE_POLICY_OPTIONS = [
  ['all-ages', 'All ages'],
  ['18+', '18 and over'],
  ['21+', '21 and over'],
] as const;

export const PHONE_REGEX = /^(\+?234|0)[789]\d{9}$/;
export const URL_REGEX = /^https?:\/\/.+/;
export const ACCOUNT_NUMBER_REGEX = /^\d{10}$/;
