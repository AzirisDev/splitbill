/**
 * R2 layout: one object per bill at `receipts/<billId>`.
 * It holds the receipt photo (empty for manual bills) and its custom metadata
 * doubles as the bill-history index, so no database is needed.
 */
export const RECEIPT_PREFIX = "receipts/";
export const receiptKey = (billId: string) => `${RECEIPT_PREFIX}${billId}`;

/** R2 custom metadata on each receipt object (values must be strings). */
export type ReceiptMeta = Record<string, string> & {
  title: string;
  /** ms since epoch, as a string */
  createdAt: string;
  /** "1" for manual bills without a photo */
  empty?: string;
};
