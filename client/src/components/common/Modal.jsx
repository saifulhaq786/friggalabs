import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import styles from './Modal.module.css';

function isPointerOutsideDialog(event, dialog) {
  if (!dialog || event.target !== dialog) return false;
  if (event.clientX === 0 && event.clientY === 0) return false;
  const rect = dialog.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Accessible modal built on native `<dialog>` with `showModal()`/`close()` and outside pointer light-dismiss.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  size = 'md',
  disableClose = false,
  footer = null,
  children,
}) {
  const dialogRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  isOpenRef.current = isOpen;
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else {
      if (dialog.open || dialog.hasAttribute('open')) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
      dialog.returnValue = '';
    }
  }, [isOpen]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (isOpenRef.current) {
      onCloseRef.current?.();
    }
  };

  const handleCancel = (event) => {
    if (disableClose) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    onCloseRef.current?.();
  };

  const handlePointerDown = (event) => {
    pointerDownOutsideRef.current = isPointerOutsideDialog(event, dialogRef.current);
  };

  const handlePointerUp = (event) => {
    const startedOutside = pointerDownOutsideRef.current;
    pointerDownOutsideRef.current = false;
    if (!disableClose && startedOutside && isPointerOutsideDialog(event, dialogRef.current)) {
      onCloseRef.current?.();
    }
  };

  const sizeClass = styles[size] || styles.md;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`${styles.dialog} ${sizeClass}`}
      onClose={handleClose}
      onCancel={handleCancel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {isOpen && (
        <>
          <div className={styles.header}>
            <div className={styles.titleWrap}>
              <h1 id={titleId} className={styles.title}>
                {title}
              </h1>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Close modal"
              disabled={disableClose}
              onClick={() => onCloseRef.current?.()}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.body}>{children}</div>
          {footer && <div className={styles.footer}>{footer}</div>}
        </>
      )}
    </dialog>
  );
}
