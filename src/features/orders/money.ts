export const money = (value: number, currency = 'NGN') =>
  currency.toUpperCase() === 'NGN'
    ? `₦${value.toLocaleString()}`
    : `${currency.toUpperCase()} ${value.toLocaleString()}`;

/** What a guest reads for a price: zero is the hotel's gift, not "₦0". */
export const priceLabel = (amount: number) => (amount === 0 ? 'Complimentary' : money(amount));
