import { useState } from 'react';
import { FaEye, FaEyeSlash, FaSave } from 'react-icons/fa';
import styles from './Profile.module.css';

function Profile() {
  const [formData, setFormData] = useState({
    userNumber: localStorage.getItem('userNumber') || 'CUS001',
    username: localStorage.getItem('username') || '',
    phone: localStorage.getItem('phone') || '0500000000',
    email: localStorage.getItem('email') || 'customer@example.com',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [showPasswords, setShowPasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));

    setError('');
    setSuccessMessage('');
  };

  const togglePasswordVisibility = (fieldName) => {
    setShowPasswords((previousState) => ({
      ...previousState,
      [fieldName]: !previousState[fieldName],
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    setError('');
    setSuccessMessage('');

    const currentPassword = localStorage.getItem('demoPassword') || '';

    // التحقق من كلمة المرور الحالية عند طلب تغييرها
    if (formData.newPassword || formData.confirmPassword) {
      if (!formData.currentPassword) {
        setError('يرجى إدخال كلمة المرور الحالية');
        return;
      }

      if (formData.currentPassword !== currentPassword) {
        setError('كلمة المرور الحالية غير صحيحة');
        return;
      }

      if (formData.newPassword.length < 6) {
        setError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل');
        return;
      }

      if (formData.newPassword !== formData.confirmPassword) {
        setError('كلمة المرور الجديدة وإعادة كلمة المرور غير متطابقتين');
        return;
      }

      localStorage.setItem('demoPassword', formData.newPassword);
    }

    // حفظ اسم المستخدم
    localStorage.setItem('username', formData.username);

    setFormData((previousData) => ({
      ...previousData,
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    }));

    setSuccessMessage('تم حفظ البيانات بنجاح');
  };

  const renderPasswordField = (name, placeholder) => (
    <div className={styles.passwordInputWrapper}>
      <input
        id={name}
        name={name}
        type={showPasswords[name] ? 'text' : 'password'}
        value={formData[name]}
        onChange={handleChange}
        placeholder={placeholder}
        autoComplete="new-password"
      />

      <button
        type="button"
        className={styles.passwordToggle}
        onClick={() => togglePasswordVisibility(name)}
        aria-label={
          showPasswords[name] ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
        }
      >
        {showPasswords[name] ? <FaEye /> : <FaEyeSlash />}
      </button>
    </div>
  );

  return (
    <div className={styles.profile} dir="rtl">
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>البيانات الشخصية</h1>
        <p>يمكنك الاطلاع على بيانات حسابك وتحديث اسم المستخدم وكلمة المرور.</p>
      </div>

      <form className={styles.profileForm} onSubmit={handleSubmit}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>المعلومات الشخصية</h2>

          <div className={styles.profileFields}>
            <div className={styles.formGroup}>
              <label htmlFor="userNumber">رقم المستخدم</label>
              <input
                id="userNumber"
                type="text"
                value={formData.userNumber}
                readOnly
                className={styles.readOnlyInput}
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="username">اسم المستخدم</label>
              <input
                id="username"
                name="username"
                type="text"
                value={formData.username}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="phone">رقم الجوال</label>
              <input
                id="phone"
                type="tel"
                value={formData.phone}
                readOnly
                className={styles.readOnlyInput}
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="email">البريد الإلكتروني</label>
              <input
                id="email"
                type="email"
                value={formData.email}
                readOnly
                className={styles.readOnlyInput}
              />
            </div>
          </div>
        </section>

        <section className={styles.passwordSection}>
          <h2 className={styles.sectionTitle}>تغيير كلمة المرور</h2>

          <div className={styles.passwordFields}>
            <div className={styles.formGroup}>
              <label htmlFor="currentPassword">كلمة المرور الحالية</label>
              {renderPasswordField('currentPassword', 'أدخل كلمة المرور الحالية')}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="newPassword">كلمة المرور الجديدة</label>
              {renderPasswordField('newPassword', 'أدخل كلمة المرور الجديدة')}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="confirmPassword">تأكيد كلمة المرور</label>
              {renderPasswordField('confirmPassword', 'أعد إدخال كلمة المرور')}
            </div>
          </div>
        </section>

        {error && (
          <p className={styles.errorMessage} role="alert">
            {error}
          </p>
        )}

        {successMessage && (
          <p className={styles.successMessage} role="status">
            {successMessage}
          </p>
        )}

        <div className={styles.formActions}>
          <button type="submit" className={styles.saveButton}>
            <FaSave />
            <span>حفظ التغييرات</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default Profile;