import React, { useLayoutEffect, useRef } from 'react';
import { useBackToClose } from '../hooks.js';

// Confirmation for a destructive action. The title names what will change,
// the confirm button names the action, Cancel has the focus and Escape cancels.
export default function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel }) {
  useBackToClose(true, onCancel);
  const ref = useRef(null);
  const cancelRef = useRef(null);
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    cancelRef.current?.focus();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} className="dialog confirm" aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <div className="dialog-body">
        <h2 id="confirm-title">{title}</h2>
        {children}
        <div className="row confirm-actions">
          <button ref={cancelRef} className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  );
}
