import styles from './LogoutModal.module.css';

function LogoutModal({ isOpen, onConfirm, onCancel, loading = false }) {
  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onCancel} dir="rtl">
      <div
        className={styles.modal}
        onClick={(event) => event.stopPropagation()}
      >
        <h3>تسجيل الخروج</h3>

        <p>هل أنت متأكد من تسجيل الخروج؟</p>

        <div className={styles.actions}>
            <button
            className={styles.confirmButton}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'جار تسجيل الخروج...' : 'نعم، تسجيل الخروج'}
          </button>
          <button
            className={styles.cancelButton}
            onClick={onCancel}
            disabled={loading}
          >
            لا، إلغاء
          </button>

          
        </div>
      </div>
    </div>
  );
}

export default LogoutModal;
