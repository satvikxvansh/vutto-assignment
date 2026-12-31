export const formatNumber = (value: number) => value.toLocaleString('en-IN');
export const formatRupees = (value: number) => `₹${formatNumber(value)}`;

/** Shows the sign in front of the rupee symbol: −₹1,500 or +₹1,500. */
export const formatChange = (value: number) => `${value < 0 ? '−' : '+'}${formatRupees(Math.abs(value))}`;
