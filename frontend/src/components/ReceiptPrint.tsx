import { forwardRef } from 'react';
import { formatCurrency } from '../lib/utils';

interface ReceiptItem {
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
}

interface ReceiptPayment {
  method: string;
  amount: number;
}

export interface ReceiptData {
  receiptNo: string;
  createdAt: string;
  cashier: { firstName: string; lastName: string };
  customer: { firstName: string; lastName: string } | null;
  items: ReceiptItem[];
  payments: ReceiptPayment[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  serviceCharge: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  notes?: string;
}

interface Props {
  receipt: ReceiptData | null;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
}

const ReceiptPrint = forwardRef<HTMLDivElement, Props>(
  ({ receipt, storeName = 'POS Store', storeAddress, storePhone }, ref) => {
    if (!receipt) return null;

    const date = new Date(receipt.createdAt);
    const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    return (
      <div ref={ref} className="receipt-print font-mono text-xs text-black bg-white" style={{ width: '80mm', padding: '4mm' }}>
        {/* Header */}
        <div className="text-center mb-3">
          <p className="text-sm font-bold uppercase tracking-wider">{storeName}</p>
          {storeAddress && <p className="text-xs">{storeAddress}</p>}
          {storePhone && <p className="text-xs">{storePhone}</p>}
        </div>

        <div className="border-t border-dashed border-black mb-2" />

        {/* Receipt info */}
        <div className="mb-2 space-y-0.5">
          <div className="flex justify-between">
            <span>Receipt #</span>
            <span className="font-bold">{receipt.receiptNo}</span>
          </div>
          <div className="flex justify-between">
            <span>Date</span>
            <span>{dateStr} {timeStr}</span>
          </div>
          <div className="flex justify-between">
            <span>Cashier</span>
            <span>{receipt.cashier.firstName} {receipt.cashier.lastName}</span>
          </div>
          {receipt.customer && (
            <div className="flex justify-between">
              <span>Customer</span>
              <span>{receipt.customer.firstName} {receipt.customer.lastName}</span>
            </div>
          )}
        </div>

        <div className="border-t border-dashed border-black mb-2" />

        {/* Items */}
        <div className="mb-2">
          {receipt.items.map((item, i) => (
            <div key={i} className="mb-1.5">
              <p className="font-medium truncate">{item.productName}</p>
              <div className="flex justify-between pl-2">
                <span>{item.quantity} x {formatCurrency(item.unitPrice)}</span>
                <span>{formatCurrency(item.totalAmount)}</span>
              </div>
              {item.discountAmount > 0 && (
                <div className="flex justify-between pl-2 text-gray-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(item.discountAmount)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-black mb-2" />

        {/* Totals */}
        <div className="mb-2 space-y-0.5">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(receipt.subtotal)}</span>
          </div>
          {receipt.discountAmount > 0 && (
            <div className="flex justify-between">
              <span>Discount</span>
              <span>-{formatCurrency(receipt.discountAmount)}</span>
            </div>
          )}
          {receipt.taxAmount > 0 && (
            <div className="flex justify-between">
              <span>Tax</span>
              <span>{formatCurrency(receipt.taxAmount)}</span>
            </div>
          )}
          {receipt.serviceCharge > 0 && (
            <div className="flex justify-between">
              <span>Service Charge</span>
              <span>{formatCurrency(receipt.serviceCharge)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm border-t border-black pt-1 mt-1">
            <span>TOTAL</span>
            <span>{formatCurrency(receipt.totalAmount)}</span>
          </div>
        </div>

        {/* Payments */}
        <div className="mb-2 space-y-0.5">
          {receipt.payments.map((p, i) => (
            <div key={i} className="flex justify-between">
              <span>{p.method.replace('_', ' ')}</span>
              <span>{formatCurrency(p.amount)}</span>
            </div>
          ))}
          {receipt.changeAmount > 0 && (
            <div className="flex justify-between font-bold">
              <span>Change</span>
              <span>{formatCurrency(receipt.changeAmount)}</span>
            </div>
          )}
        </div>

        {receipt.notes && (
          <>
            <div className="border-t border-dashed border-black mb-2" />
            <p className="text-xs italic">{receipt.notes}</p>
          </>
        )}

        <div className="border-t border-dashed border-black mt-2 mb-2" />

        <div className="text-center text-xs">
          <p>Thank you for your purchase!</p>
          <p className="mt-1">Items sold are non-refundable</p>
          <p className="mt-2 text-gray-500">*** END OF RECEIPT ***</p>
        </div>
      </div>
    );
  }
);

ReceiptPrint.displayName = 'ReceiptPrint';
export default ReceiptPrint;
