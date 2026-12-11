export const formatCurrencyINR = (amount: number): string => {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} Lakh`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
};

export const formatArea = (sqm: number): { sqm: string; sqft: string } => {
  const sqft = sqm * 10.7639;
  return {
    sqm: `${sqm.toFixed(1)} m²`,
    sqft: `${sqft.toFixed(0)} sq.ft`
  };
};

export const formatDate = (dateString: string): string => {
  if (!dateString) return 'Just now';
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
};
