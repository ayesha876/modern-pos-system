import { useEffect, useCallback } from 'react';

const isTypingInField = (): boolean => {
  const el = document.activeElement as HTMLElement | null;
  const tag = el?.tagName?.toLowerCase();
  return ['input', 'textarea', 'select'].includes(tag ?? '') ||
    el?.isContentEditable === true;
};

export interface UseBillingKeyboardOptions {
  onFocusSearch: () => void;
  onProcessPayment: () => void;
  onClearCart: () => void;
  onRemoveLastItem: () => void;
  onCancelPayment: () => void;
  onHoldSale: () => void;
  onNewSale: () => void;
  onPrintLastReceipt: () => void;
  onToggleHelp: () => void;
  onIncreaseSelectedQty: () => void;
  onDecreaseSelectedQty: () => void;
  onSelectPrevCartItem: () => void;
  onSelectNextCartItem: () => void;
  isPaymentModalOpen: boolean;
  cartHasItems: boolean;
  cartLength: number;
}

const useBillingKeyboard = (options: UseBillingKeyboardOptions): void => {
  const {
    onFocusSearch, onProcessPayment, onClearCart, onRemoveLastItem,
    onCancelPayment, onHoldSale, onNewSale, onPrintLastReceipt,
    onToggleHelp, onIncreaseSelectedQty, onDecreaseSelectedQty,
    onSelectPrevCartItem, onSelectNextCartItem,
    isPaymentModalOpen, cartHasItems, cartLength,
  } = options;

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // RULE 2 — never intercept when the user is typing in any field
    if (isTypingInField()) return;

    const key = e.key;
    const ctrl = e.ctrlKey || e.metaKey;

    switch (key) {
      case 'F1':
        e.preventDefault();
        onFocusSearch();
        break;

      case 'F2':
        e.preventDefault();
        if (cartHasItems) onProcessPayment();
        break;

      case 'F3':
        e.preventDefault();
        if (cartHasItems) onHoldSale();
        break;

      case 'F4':
        e.preventDefault();
        onNewSale();
        break;

      case 'F8':
        e.preventDefault();
        if (cartHasItems) onRemoveLastItem();
        break;

      case 'F9':
        e.preventDefault();
        onPrintLastReceipt();
        break;

      case 'F12':
        e.preventDefault();
        onToggleHelp();
        break;

      case 'Escape':
        if (isPaymentModalOpen) {
          e.preventDefault();
          onCancelPayment();
        }
        break;

      case 'Delete':
        // Ctrl+Delete = clear entire cart with confirmation
        if (ctrl && cartHasItems) {
          e.preventDefault();
          onClearCart();
        }
        break;

      case 'ArrowUp':
        if (cartLength > 0) {
          e.preventDefault();
          onIncreaseSelectedQty();
        }
        break;

      case 'ArrowDown':
        if (cartLength > 0) {
          e.preventDefault();
          onDecreaseSelectedQty();
        }
        break;

      case 'ArrowLeft':
        if (cartLength > 1) {
          e.preventDefault();
          onSelectPrevCartItem();
        }
        break;

      case 'ArrowRight':
        if (cartLength > 1) {
          e.preventDefault();
          onSelectNextCartItem();
        }
        break;
    }
  }, [
    onFocusSearch, onProcessPayment, onClearCart, onRemoveLastItem,
    onCancelPayment, onHoldSale, onNewSale, onPrintLastReceipt,
    onToggleHelp, onIncreaseSelectedQty, onDecreaseSelectedQty,
    onSelectPrevCartItem, onSelectNextCartItem,
    isPaymentModalOpen, cartHasItems, cartLength,
  ]);

  useEffect(() => {
    // RULE 1 — attach only when billing component is mounted
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      // RULE 1 — remove when billing component unmounts
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);
};

export default useBillingKeyboard;
