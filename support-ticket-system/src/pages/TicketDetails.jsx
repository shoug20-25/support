import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  FaArrowRight,
  FaPaperclip,
  FaUser,
  FaStar,
} from 'react-icons/fa';

import styles from './TicketDetails.module.css';

const statusLabels = {
  new: 'جديدة',
  inProgress: 'قيد المعالجة',
  resolved: 'تم الحل',
  closed: 'مغلقة',

  // الحالات القديمة
  processing: 'قيد المعالجة',
  completed: 'تمت المعالجة',
  rejected: 'مرفوضة',
};

function TicketDetails() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [ticket, setTicket] = useState(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  useEffect(() => {
    const loadTicket = () => {
      try {
        const savedTickets = JSON.parse(
          localStorage.getItem('tickets') || '[]'
        );

        const foundTicket = savedTickets.find(
          (item) => String(item.id) === String(id)
        );

        setTicket(foundTicket || null);
      } catch (error) {
        console.error('Error loading ticket:', error);
        setTicket(null);
      }
    };

    loadTicket();

    window.addEventListener('storage', loadTicket);

    return () => {
      window.removeEventListener('storage', loadTicket);
    };
  }, [id]);

  const handleRatingSubmit = () => {
  if (rating === 0 || !ticket || ticket.ratingSubmitted) return;

  const updatedTicket = {
    ...ticket,
    rating,
    ratingSubmitted: true,
    ratedAt: new Date().toISOString(),
    status: 'closed',
    updatedAt: new Date().toISOString(),
  };

  const savedTickets = JSON.parse(
    localStorage.getItem('tickets') || '[]'
  );

  const updatedTickets = savedTickets.map((item) =>
    String(item.id) === String(id) ? updatedTicket : item
  );

  localStorage.setItem('tickets', JSON.stringify(updatedTickets));

  setTicket(updatedTicket);
  setRatingSubmitted(true);
};
  window.dispatchEvent(new Event('ticketsUpdated'));

  const formatDate = (date) => {
    if (!date) return '';

    return new Date(date).toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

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
          <p>لم يتم العثور على بيانات هذه التذكرة.</p>
        </section>
      </div>
    );
  }

  const attachments = ticket.attachments || [];

  // قراءة ردود الموظف والعميل
  const responses = ticket.responses || [];

  // دعم الردود القديمة
  const allResponses = [
    ...(ticket.response
      ? [{
          id: 'old-response',
          sender: 'موظف الدعم الفني',
          senderRole: 'employee',
          message: ticket.response,
          createdAt: ticket.responseTime,
        }]
      : []),
    ...responses,
  ];

  const isResolved =
    ticket.status === 'resolved' ||
    ticket.status === 'completed';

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
          <h3>{ticket.system}</h3>
        </div>

        <div className={styles.infoCard}>
          <span>القسم المختص</span>
          <h3>{ticket.department}</h3>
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

        {allResponses.length > 0 ? (
          <div>
            {allResponses.map((response) => (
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
                      ? `رد ${response.sender || 'موظف الدعم الفني'}`
                      : response.sender || 'العميل'}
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
{(ticket.status === 'resolved' ||
  ticket.status === 'completed' ||
  ticket.ratingSubmitted) && (
  <section className={styles.ratingCard}>
    <h3>تقييم الخدمة</h3>

    {ticket.ratingSubmitted ? (
      <>
        <div className={styles.stars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              className={`${styles.starButton} ${
                star <= ticket.rating ? styles.starActive : ''
              }`}
            >
              <FaStar />
            </span>
          ))}
        </div>

        <p>تم إرسال تقييمك بنجاح.</p>
        <p>حالة التذكرة: مغلقة</p>
      </>
    ) : (
      <>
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
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`تقييم ${star} من 5`}
            >
              <FaStar />
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.submitRating}
          onClick={handleRatingSubmit}
          disabled={rating === 0}
        >
          إرسال التقييم
        </button>
      </>
    )}
  </section>
)}

    </div>
  );
}

export default TicketDetails;