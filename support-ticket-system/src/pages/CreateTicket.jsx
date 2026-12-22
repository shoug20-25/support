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
import { supabase } from '../lib/supabaseClient';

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
  const [subscribedSystems, setSubscribedSystems] = useState([]);
  const [loadingSystems, setLoadingSystems] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = isValid && captchaVerified;

  useEffect(() => {
    let active = true;

    const loadSubscribedSystems = async () => {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error('يرجى تسجيل الدخول مجددًا.');

        const today = new Date().toISOString().slice(0, 10);
        const { data, error: queryError } = await supabase
          .from('subscriptions')
          .select('system_name')
          .eq('customer_id', authData.user.id)
          .eq('status', 'active')
          .eq('payment_status', 'paid')
          .gte('end_date', today);

        if (queryError) throw queryError;
        if (active) {
          setSubscribedSystems([...new Set((data || []).map((item) => item.system_name).filter(Boolean))]);
        }
      } catch (loadError) {
        console.error('Subscribed systems loading error:', loadError);
        if (active) setError(loadError.message || 'تعذر تحميل أنظمتك المشتركة.');
      } finally {
        if (active) setLoadingSystems(false);
      }
    };

    loadSubscribedSystems();
    return () => { active = false; };
  }, []);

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

 const onSubmit = async (data) => {
  if (!captchaVerified) {
    setError('يرجى إكمال رمز التحقق أولاً');
    return;
  }

  if (!subscribedSystems.includes(data.system)) {
    setError('اختاري نظامًا لديك اشتراك نشط فيه.');
    return;
  }

  setSubmitting(true);
  try {
    setError('');

    // التحقق من المستخدم الحالي
    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      throw new Error('انتهت الجلسة، يرجى تسجيل الدخول مجددًا');
    }

    const user = authData.user;

    // تحديد الأولوية
    const priority = priorityMapping[data.requestType];

    // حفظ التذكرة في Supabase
    const { data: newTicket, error: insertError } = await supabase
      .from('tickets')
      .insert({
        customer_id: user.id,

        title: data.title.trim(),
        content: data.content.trim(),

        system: data.system,
        department: departmentLabels[data.department],

        request_type: data.requestType,
        request_type_label: requestTypeLabels[data.requestType],

        priority,
        priority_label: priorityLabels[priority],

        status: 'new',

        attachments: attachments.map((file) => ({
          name: file.name,
          size: file.size,
          type: file.type,
        })),
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    console.log('Ticket created:', newTicket);

    setSuccessMessage('تم إرسال التذكرة وستُوزع بالتناوب على الموظفين.');

    resetForm();

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });

  } catch (error) {
    console.error('Ticket creation error:', error);

    setError(
      error.message || 'تعذر إرسال التذكرة، يرجى المحاولة مرة أخرى'
    );
  } finally {
    setSubmitting(false);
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
            تظهر هنا الأنظمة ذات الاشتراك النشط فقط، وتُوزع التذاكر بالتناوب على الموظفين.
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

            <select id="system" {...register('system')} disabled={loadingSystems || subscribedSystems.length === 0}>
              <option value="">{loadingSystems ? 'جارٍ تحميل الاشتراكات…' : 'اختيار النظام المشترك به'}</option>
              {subscribedSystems.map((system) => (
                <option key={system} value={system}>{system}</option>
              ))}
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
            disabled={!canSubmit || loadingSystems || subscribedSystems.length === 0 || submitting}
          >
            {submitting ? 'جارٍ الإرسال…' : 'إرسال التذكرة'}
          </button>
        </div>

      </form>
    </div>
  );
}

export default CreateTicket;
