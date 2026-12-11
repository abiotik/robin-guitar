import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useBackToClose } from '../hooks.js';

// A bottom sheet on phones (a centred dialog on wider screens). A native
// modal dialog: focus moves in and stays in, Escape and Back close it, and
// focus returns to the button that opened it.
export default function Sheet({ open, title, onClose, children, id: dialogId, className = '' }) {
  const ref = useRef(null);
  const id = useId();
  useBackToClose(open, onClose);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) {
      d.showModal?.();
      // Content can name what should get focus first (e.g. the current key), instead of Close.
      d.querySelector('[data-autofocus]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => () => { if (ref.current?.open) ref.current.close(); }, []);
  return (
    // unslop-anything-ignore clickable-div -- a tap on the backdrop closes the sheet; Escape, Back and Done do the same
    <dialog ref={ref} id={dialogId} className={`dialog sheet-dialog ${className}`} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="dialog-body">
        <div className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" data-tip="Close"><X aria-hidden="true" /></button>
        </div>
        <div className="sheet-content">{children}</div>
      </div>}
    </dialog>
  );
}
