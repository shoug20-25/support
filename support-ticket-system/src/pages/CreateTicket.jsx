import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaCloudUploadAlt,
  FaTimes,
  FaInfoCircle,
} from 'react-icons/fa';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import Captcha from '../components/Captcha';
import styles from './CreateTicket.module.css';

const ticketSchema = z.object({
  system: z.string().min(1, 'يرجى اختيار النظام'),
  department: z.string().min(1, 'يرجى اختيار القسم المختص'),
  requestType: z.string().min(1, 'يرجى اختيار نوع الطلب'),
  title: z
    .string()
    .trim()
    .min(3, 'عنوان الطلب يجب أن يكون 3 أحرف على الأقل'),
  content: z
    .string()
    .trim()
    .min(10, 'محتوى الطلب يجب أن يكون 10 أحرف على الأقل'),
});

const systemLabels = {
  matrix: 'نظام ماتركس',
  atlas: 'نظام أطلس',
  resanmah: 'نظام رزنامة',
};

const departmentLabels = {
  technical: 'الدعم الفني',
  accounts: 'الحسابات',
  management: 'الإدارة',
};

const requestTypeLabels = {
  complaint: 'شكوى',
  inquiry: 'استفسار',
  suggestion: 'اقتراح',
};

const priorityMapping = {
  complaint: 'high',
  inquiry: 'medium',
  suggestion: 'low',
};

const priorityLabels = {
  high: 'عالية',
  medium: 'متوسطة',
  low: 'منخفضة',
};

function CreateTicket() {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit: handleFormSubmit,
    reset,
    formState: { errors, isValid },
  } = useForm({
    resolver: zodResolver(ticketSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      system: '',
      department: '',
      requestType: '',
      title: '',
      content: '',
    },
  });

  const [attachments, setAttachments] = useState([]);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showNotice, setShowNotice] = useState(true);

  const canSubmit = isValid && captchaVerified;

  useEffect(() => {
    if (!successMessage) return;

    const timer = setTimeout(() => {
      setSuccessMessage('');
    }, 4000);

    return () => clearTimeout(timer);
  }, [successMessage]);

  const resetForm = () => {
    reset();
    setAttachments([]);
    setCaptchaVerified(false);
    setCaptchaResetKey((previousKey) => previousKey + 1);
    setError('');
  };

  const handleCaptchaVerify = useCallback((isVerified) => {
    setCaptchaVerified(isVerified);
    setError('');
  }, []);

  const handleFileChange = (event) => {
    const selectedFiles = Array.from(event.target.files || []);

    setAttachments((previousFiles) => [
      ...previousFiles,
      ...selectedFiles,
    ]);

    event.target.value = '';
  };

  const handleRemoveFile = (indexToRemove) => {
    setAttachments((previousFiles) =>
      previousFiles.filter((_, index) => index !== indexToRemove)
    );
  };

  const onSubmit = (data) => {
  if (!captchaVerified) {
    setError('يرجى إكمال رمز التحقق أولاً');
    return;
  }

  try {
    const existingTickets = JSON.parse(
      localStorage.getItem('tickets') || '[]'
    );

    let ticketId;

    do {
      ticketId = Math.floor(100000 + Math.random() * 900000);
    } while (
      existingTickets.some(
        (ticket) => String(ticket.id) === String(ticketId)
      )
    );

    const priority = priorityMapping[data.requestType];

    // بيانات العميل الحالي
    const customerUsername =
      localStorage.getItem('customerUsername') ||
      localStorage.getItem('username') ||
      'customer';

    const customerEmail =
      localStorage.getItem('email') || '';

    const newTicket = {
      id: ticketId,

      // تفاصيل الطلب
      title: data.title.trim(),
      content: data.content.trim(),

      system: systemLabels[data.system],
      department: departmentLabels[data.department],

      requestType: data.requestType,
      requestTypeLabel: requestTypeLabels[data.requestType],

      // الأولوية
      priority,
      priorityLabel: priorityLabels[priority],

      // التواريخ والحالة
      date: new Date().toLocaleDateString('en-CA'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'new',

      // الردود والتقييم
      responses: [],
      rating: null,
      ratingSubmitted: false,
      ratedAt: null,

      // المرفقات
      attachments: attachments.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
      })),

      // بيانات الإسناد
      assignedEmployeeId: 'EMP001',
      assignedEmployeeName: 'موظف الدعم الفني',

      // بيانات العميل
      createdBy: customerUsername,
      customerUsername,
      customerEmail,
    };

    const updatedTickets = [newTicket, ...existingTickets];

    localStorage.setItem(
      'tickets',
      JSON.stringify(updatedTickets)
    );

    // تحديث الصفحات المفتوحة في نفس المتصفح
    window.dispatchEvent(new Event('ticketsUpdated'));

    setError('');
    setSuccessMessage('تم إرسال التذكرة بنجاح');

    resetForm();

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });

  } catch (storageError) {
    console.error('Ticket storage error:', storageError);
    setError('تعذر حفظ التذكرة، يرجى المحاولة مرة أخرى');
  }
};

  return (
    <div className={styles.createTicket} dir="rtl">

      {successMessage && (
        <div className={styles.successToast} role="status">
          <span className={styles.successIcon}>✓</span>
          <span>{successMessage}</span>
        </div>
      )}

      <div className={styles.pageHeader}>
        <h1>إنشاء تذكرة</h1>
      </div>

      {showNotice && (
        <div className={styles.noticeBanner} role="note">
          <FaInfoCircle className={styles.noticeIcon} />

          <p>
            يتم تحديد أولوية التذكرة وإسنادها تلقائيًا من قبل النظام
          </p>

          <button
            type="button"
            className={styles.closeNotice}
            onClick={() => setShowNotice(false)}
            aria-label="إغلاق التنبيه"
          >
            <FaTimes />
          </button>
        </div>
      )}

      <form
        className={styles.ticketForm}
        onSubmit={handleFormSubmit(onSubmit)}
        noValidate
      >
        <div className={styles.selectRow}>

          <div className={styles.formGroup}>
            <label htmlFor="system">النظام</label>

            <select id="system" {...register('system')}>
              <option value="">اختيار النظام</option>
              <option value="matrix">نظام ماتركس</option>
              <option value="atlas">نظام أطلس</option>
              <option value="resanmah">نظام رزنامة</option>
            </select>

            {errors.system && (
              <p className={styles.errorMessage}>
                {errors.system.message}
              </p>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="department">القسم المختص</label>

            <select id="department" {...register('department')}>
              <option value="">القسم المختص</option>
              <option value="technical">الدعم الفني</option>
              <option value="accounts">الحسابات</option>
              <option value="management">الإدارة</option>
            </select>

            {errors.department && (
              <p className={styles.errorMessage}>
                {errors.department.message}
              </p>
            )}
          </div>

        </div>

        <div className={styles.formGroup}>
          <label htmlFor="requestType">نوع الطلب</label>

          <select id="requestType" {...register('requestType')}>
            <option value="">اختر نوع الطلب</option>
            <option value="complaint">شكوى</option>
            <option value="inquiry">استفسار</option>
            <option value="suggestion">اقتراح</option>
          </select>

          {errors.requestType && (
            <p className={styles.errorMessage}>
              {errors.requestType.message}
            </p>
          )}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="title">عنوان الطلب</label>

          <input
            id="title"
            type="text"
            placeholder="اكتب العنوان بشكل مختصر"
            {...register('title')}
          />

          {errors.title && (
            <p className={styles.errorMessage}>
              {errors.title.message}
            </p>
          )}
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="content">تفاصيل الطلب</label>

          <textarea
            id="content"
            placeholder="اكتب تفاصيل الطلب بشكل مختصر"
            rows={4}
            {...register('content')}
          />

          {errors.content && (
            <p className={styles.errorMessage}>
              {errors.content.message}
            </p>
          )}
        </div>

        <div className={styles.formGroup}>
          <label>المرفقات</label>

          <label htmlFor="attachments" className={styles.uploadArea}>
            <FaCloudUploadAlt />
            <span>اسحب الملفات هنا أو اضغط للرفع</span>
            <small>الصور وملفات PDF وWord</small>

            <input
              id="attachments"
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              multiple
              onChange={handleFileChange}
            />
          </label>

          {attachments.length > 0 && (
            <div className={styles.fileList}>
              {attachments.map((file, index) => (
                <div
                  className={styles.fileItem}
                  key={`${file.name}-${index}`}
                >
                  <span>{file.name}</span>

                  <button
                    type="button"
                    onClick={() => handleRemoveFile(index)}
                    aria-label={`حذف ${file.name}`}
                  >
                    <FaTimes />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Captcha
          key={captchaResetKey}
          onVerify={handleCaptchaVerify}
        />

        {error && (
          <p className={styles.errorMessage} role="alert">
            {error}
          </p>
        )}

        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={() => navigate('/dashboard')}
          >
            إلغاء
          </button>

          <button
            type="submit"
            className={`${styles.submitButton} ${
              canSubmit ? styles.submitButtonActive : ''
            }`}
            disabled={!canSubmit}
          >
            إرسال التذكرة
          </button>
        </div>

      </form>
    </div>
  );
}

export default CreateTicket;