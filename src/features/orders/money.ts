import { formatPrice } from '@/utils/money';

export const money = (value: number, currency = 'NGN') => formatPrice(value, currency);

/** What a guest reads for a price: zero is the hotel's gift, not "₦0". */
export const priceLabel = (amount: number) => (amount === 0 ? 'Complimentary' : money(amount));
