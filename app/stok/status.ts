export const STATUS = ["aman", "menipis", "habis"] as const;
export type Status = (typeof STATUS)[number];
