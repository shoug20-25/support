import { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  FaArrowRight,
  FaPaperclip,
  FaUser,
  FaStar,
} from 'react-icons/fa';

import styles from './TicketDetails.module.css';
import { supabase } from '../lib/supabaseClient';

const statusLabels = {
  new: 'جديدة',
  inProgress: 'قيد المعالجة',
  resolved: 'تمت المعالجة',
  closed: 'مغلقة',
};

function TicketDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();

  const [ticket, setTicket] = useState(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);

  const [ratingError, setRatingError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // جلب تفاصيل التذكرة من Supabase
  const loadTicket = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');

      // التحقق من المستخدم الحالي
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('يرجى تسجيل الدخول مجددًا');
      }

      const customerId = authData.user.id;

      // جلب التذكرة الخاصة بالعميل
      const { data: ticketData, error: ticketError } =
        await supabase
          .from('tickets')
          .select('*')
          .eq('id', id)
          .eq('customer_id', customerId)
          .maybeSingle();

      if (ticketError) throw ticketError;

      if (!ticketData) {
        throw new Error('لم يتم العثور على بيانات هذه التذكرة');
      }

      // جلب الردود
      const { data: responsesData, error: responsesError } =
        await supabase
          .from('responses')
          .select('*')
          .eq('ticket_id', id)
          .order('created_at', { ascending: true });

      if (responsesError) throw responsesError;

      // جلب تقييم العميل إن وجد
      const { data: ratingData, error: ratingFetchError } =
        await supabase
          .from('ticket_ratings')
          .select('rating, created_at')
          .eq('ticket_id', id)
          .maybeSingle();

      if (ratingFetchError) throw ratingFetchError;

      // تجهيز الردود
      const formattedResponses = (responsesData || []).map(
        (response) => ({
          id: response.id,
          message: response.message,
          sender: 'موظف الدعم الفني',
          senderRole:
            response.author_id === customerId
              ? 'customer'
              : 'employee',
          createdAt: response.created_at,
        })
      );

      // تجهيز بيانات التذكرة
      const formattedTicket = {
        ...ticketData,

        date: ticketData.created_at
          ? new Date(ticketData.created_at).toLocaleDateString('en-CA')
          : 'غير متوفر',

        priorityLabel: ticketData.priority_label || '',

        attachments: ticketData.attachments || [],

        responses: formattedResponses,

        rating: ratingData?.rating || null,

        ratingSubmitted: Boolean(ratingData),

        ratedAt: ratingData?.created_at || null,
      };

      setTicket(formattedTicket);

    } catch (error) {
      console.error('Loading ticket error:', error);

      setLoadError(
        error.message || 'حدث خطأ أثناء تحميل التذكرة'
      );

      setTicket(null);

    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket, location.key]);

  useEffect(() => {
    const channel = supabase
      .channel(`customer-ticket-rating-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tickets', filter: `id=eq.${id}` },
        () => loadTicket()
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'ticket_ratings', filter: `ticket_id=eq.${id}` },
        () => loadTicket()
      )
      .subscribe();

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadTicket();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      supabase.removeChannel(channel);
    };
  }, [id, loadTicket]);

  // إرسال تقييم العميل
  const handleRatingSubmit = async () => {
    if (!ticket || rating === 0 || submitting) {
      return;
    }

    if (ticket.ratingSubmitted) {
      return;
    }

    if (ticket.status !== 'resolved') {
      setRatingError(
        'لا يمكن تقييم التذكرة إلا بعد اكتمال معالجتها'
      );
      return;
    }

    try {
      setSubmitting(true);
      setRatingError('');

      // التحقق من المستخدم
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('يرجى تسجيل الدخول مجددًا');
      }

      // حفظ التقييم
      const { error: insertError } = await supabase
        .from('ticket_ratings')
        .insert({
          ticket_id: ticket.id,
          customer_id: authData.user.id,
          rating: rating,
        });

      if (insertError) {
        throw insertError;
      }

      // قاعدة البيانات تغلق التذكرة تلقائيًا
      // بعد نجاح إضافة التقييم من خلال Trigger

      setRatingError('');

      // إعادة تحميل البيانات للتأكد من الإغلاق
      await loadTicket();

    } catch (error) {
      console.error('Submitting rating error:', error);

      setRatingError(
        error.message || 'تعذر إرسال التقييم، يرجى المحاولة مرة أخرى'
      );

    } finally {
      setSubmitting(false);
    }
  };

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return '';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '';
    }

    return parsedDate.toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  // حالة التحميل
  if (loading) {
    return (
      <div className={styles.ticketDetails} dir="rtl">
        <section className={styles.contentCard}>
          <p>جارٍ تحميل بيانات التذكرة...</p>
        </section>
      </div>
    );
  }

  // حالة عدم العثور على التذكرة
  if (!ticket) {
    return (
      <div className={styles.ticketDetails} dir="rtl">

        <button
          type="button"
          className={styles.backButton}
          onClick={() => navigate('/tickets')}
        >
          <FaArrowRight />
          العودة إلى التذاكر السابقة
        </button>

        <section className={styles.contentCard}>
          <h3>التذكرة غير موجودة</h3>
          <p>
            {loadError || 'لم يتم العثور على بيانات هذه التذكرة.'}
          </p>
        </section>

      </div>
    );
  }

  const attachments = ticket.attachments || [];
  const responses = ticket.responses || [];

  const isResolved = ticket.status === 'resolved';
  const isClosed = ticket.status === 'closed';

  return (
    <div className={styles.ticketDetails} dir="rtl">

      {/* العودة إلى التذاكر السابقة */}
      <button
        type="button"
        className={styles.backButton}
        onClick={() => navigate('/tickets')}
      >
        <FaArrowRight />
        العودة إلى التذاكر السابقة
      </button>

      {/* عنوان التذكرة */}
      <div className={styles.ticketHeader}>
        <div className={styles.titleSection}>

          <h1>
            #{ticket.id} {ticket.title}
          </h1>

          <div className={styles.ticketMeta}>

            {ticket.priority && (
              <span className={styles.priority}>
                <span className={styles.priorityDot}></span>
                {ticket.priorityLabel || ticket.priority}
              </span>
            )}

            <span className={styles.statusBadge}>
              {statusLabels[ticket.status] || ticket.status}
            </span>

          </div>
        </div>
      </div>

      {/* معلومات النظام والقسم */}
      <div className={styles.infoCards}>

        <div className={styles.infoCard}>
          <span>النظام</span>
          <h3>{ticket.system || 'غير محدد'}</h3>
        </div>

        <div className={styles.infoCard}>
          <span>القسم المختص</span>
          <h3>{ticket.department || 'غير محدد'}</h3>
        </div>

        <div className={styles.infoCard}>
          <span>تاريخ الإنشاء</span>
          <h3>{ticket.date}</h3>
        </div>

      </div>

      {/* محتوى التذكرة */}
      <section className={styles.contentCard}>

        <h3>عنوان المشكلة</h3>
        <p>{ticket.title}</p>

        <h3>تفاصيل المشكلة</h3>
        <p>{ticket.content}</p>

        {/* المرفقات */}
        <div className={styles.attachment}>
          <FaPaperclip />

          <div>
            <strong>المرفقات:</strong>

            {attachments.length > 0 ? (
              attachments.map((file, index) => (
                <p key={`${file.name}-${index}`}>
                  {file.name}
                </p>
              ))
            ) : (
              <p>لا توجد مرفقات</p>
            )}

          </div>
        </div>

      </section>

      {/* المحادثة والردود */}
      <section className={styles.responseCard}>

        <div className={styles.responseHeader}>
          <div>
            <FaUser />
            <strong>المحادثة والردود</strong>
          </div>
        </div>

        {responses.length > 0 ? (

          <div>
            {responses.map((response) => (
              <div
                key={response.id}
                style={{
                  padding: '16px',
                  marginTop: '15px',
                  borderRadius: '10px',
                  backgroundColor:
                    response.senderRole === 'employee'
                      ? '#EAF3FA'
                      : '#F5F5F5',
                }}
              >

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginBottom: '10px',
                  }}
                >
                  <strong>
                    {response.senderRole === 'employee'
                      ? 'رد موظف الدعم الفني'
                      : 'العميل'}
                  </strong>

                  <span>
                    {formatDate(response.createdAt)}
                  </span>
                </div>

                <p>{response.message}</p>

              </div>
            ))}
          </div>

        ) : (
          <p>لا توجد ردود حتى الآن.</p>
        )}

      </section>

      {/* تقييم الخدمة */}
      {(isResolved || isClosed) && (

        <section className={styles.ratingCard}>

          <h3>تقييم الخدمة</h3>

          {ticket.ratingSubmitted ? (

            <>
              <div className={styles.stars}>

                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    className={`${styles.starButton} ${
                      star <= ticket.rating
                        ? styles.starActive
                        : ''
                    }`}
                  >
                    <FaStar />
                  </span>
                ))}

              </div>

              <p>تم إرسال تقييمك بنجاح.</p>

              {isClosed && (
                <p>تم إغلاق التذكرة بعد إرسال التقييم.</p>
              )}

            </>

          ) : isResolved ? (

            <>
              <p>
                نرجو تقييم تجربتك مع خدمة الدعم الفني.
              </p>

              <div className={styles.stars}>

                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`${styles.starButton} ${
                      star <= (hoverRating || rating)
                        ? styles.starActive
                        : ''
                    }`}
                    onClick={() => {
                      setRating(star);
                      setRatingError('');
                    }}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`تقييم ${star} من 5`}
                  >
                    <FaStar />
                  </button>
                ))}

              </div>

              {ratingError && (
                <p
                  className={styles.errorMessage}
                  role="alert"
                >
                  {ratingError}
                </p>
              )}

              <button
                type="button"
                className={styles.submitRating}
                onClick={handleRatingSubmit}
                disabled={rating === 0 || submitting}
              >
                {submitting
                  ? 'جارٍ إرسال التقييم...'
                  : 'إرسال التقييم'}
              </button>

            </>

          ) : (
            <p>لا يمكن تقييم التذكرة في حالتها الحالية.</p>
          )}

        </section>

      )}

    </div>
  );
}

export default TicketDetails;
