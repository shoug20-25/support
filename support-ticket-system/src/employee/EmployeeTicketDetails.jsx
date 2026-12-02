import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  FaArrowRight,
  FaPaperclip,
  FaPaperPlane,
  FaUser,
  FaCalendarAlt,
  FaLaptop,
  FaBuilding,
  FaFlag,
  FaStar,
} from 'react-icons/fa';

import styles from './EmployeeTicketDetails.module.css';

function EmployeeTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const employeeName =
    localStorage.getItem('employeeUsername') ||
    localStorage.getItem('username') ||
    'موظف الدعم الفني';

  const employeeId = localStorage.getItem('employeeId');

  const statusLabels = {
    new: 'جديدة',
    inProgress: 'قيد المعالجة',
    resolved: 'تمت المعالجة',
    closed: 'مغلقة',
  };

  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  // تحميل بيانات التذكرة
  const loadTicket = () => {
    const savedTickets = JSON.parse(
      localStorage.getItem('tickets') || '[]'
    );

    const foundTicket = savedTickets.find(
      (item) => String(item.id) === String(id)
    );

    // التأكد من أن التذكرة مرتبطة بالموظف الحالي
    const isAssignedToEmployee =
      String(foundTicket?.assignedEmployeeId) === String(employeeId);

    const isHandledByEmployee =
      String(foundTicket?.handledByEmployeeId) === String(employeeId);

    setTicket(
      isAssignedToEmployee || isHandledByEmployee
        ? foundTicket
        : null
    );
  };

  useEffect(() => {
    loadTicket();

    window.addEventListener('storage', loadTicket);
    window.addEventListener('ticketsUpdated', loadTicket);

    return () => {
      window.removeEventListener('storage', loadTicket);
      window.removeEventListener('ticketsUpdated', loadTicket);
    };
  }, [id, employeeId]);

  // تحديث بيانات التذكرة
  const updateTicket = (updatedTicket) => {
    const savedTickets = JSON.parse(
      localStorage.getItem('tickets') || '[]'
    );

    const updatedTickets = savedTickets.map((item) =>
      String(item.id) === String(id) ? updatedTicket : item
    );

    localStorage.setItem('tickets', JSON.stringify(updatedTickets));

    window.dispatchEvent(new Event('ticketsUpdated'));

    setTicket(updatedTicket);
  };

  // تغيير حالة التذكرة
  const handleStatusChange = (event) => {
    if (!ticket) return;

    const newStatus = event.target.value;

    // السماح بالانتقال بين الحالات وفق تسلسل العمل
    const allowedTransitions = {
      new: ['inProgress'],
      inProgress: ['resolved'],
    };

    if (!allowedTransitions[ticket.status]?.includes(newStatus)) {
      return;
    }

    const now = new Date().toISOString();

    const updatedTicket = {
      ...ticket,
      status: newStatus,
      updatedAt: now,

      ...(newStatus === 'inProgress' && {
        startedAt: ticket.startedAt || now,
      }),

      ...(newStatus === 'resolved' && {
        resolvedAt: now,
        handledByEmployeeId: employeeId,
        handledByEmployeeName: employeeName,
      }),
    };

    updateTicket(updatedTicket);

    setError('');
    setSuccessMessage('تم تحديث حالة التذكرة بنجاح');
  };

  // إرسال رد الموظف
  const handleReply = (event) => {
    event.preventDefault();

    if (!reply.trim()) {
      setError('اكتب الرد قبل الإرسال');
      return;
    }

    if (ticket.status !== 'inProgress') {
      setError('لا يمكن إرسال رد إلا أثناء معالجة التذكرة');
      return;
    }

    const now = new Date().toISOString();

    const newResponse = {
      id: Date.now(),
      message: reply.trim(),
      sender: employeeName,
      senderRole: 'employee',
      createdAt: now,
    };

    const updatedTicket = {
      ...ticket,
      responses: [...(ticket.responses || []), newResponse],
      updatedAt: now,
    };

    updateTicket(updatedTicket);

    setReply('');
    setError('');
    setSuccessMessage('تم إرسال الرد بنجاح');
  };

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير متوفر';

    return new Date(date).toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  if (!ticket) {
    return (
      <main className={styles.page} dir="rtl">
        <div className={styles.notFound}>
          <h2>التذكرة غير موجودة أو غير مسندة إليك</h2>

          <button onClick={() => navigate('/employee/tickets')}>
            العودة إلى التذاكر المسندة
          </button>
        </div>
      </main>
    );
  }

  const responses = ticket.responses || [];
  const attachments = ticket.attachments || [];

  const canReply = ticket.status === 'inProgress';

  const canChangeStatus =
    ticket.status === 'new' || ticket.status === 'inProgress';

  // تحديد صفحة العودة حسب حالة التذكرة
  const isClosed = ticket.status === 'closed';

  return (
    <main className={styles.page} dir="rtl">

      <button
        className={styles.backButton}
        onClick={() =>
          navigate(
            isClosed
              ? '/employee/all-tickets'
              : '/employee/tickets'
          )
        }
      >
        <FaArrowRight />
        {isClosed
          ? 'العودة إلى جميع التذاكر'
          : 'العودة إلى التذاكر المسندة'}
      </button>

      <div className={styles.pageHeader}>
        <div>
          <h1>تفاصيل التذكرة</h1>
          <p>عرض تفاصيل المشكلة ومتابعة معالجتها.</p>
        </div>

        <span className={styles.ticketNumber}>
          #{ticket.id}
        </span>
      </div>

      {successMessage && (
        <div className={styles.card} role="status">
          {successMessage}
        </div>
      )}

      <div className={styles.grid}>

        <section className={styles.mainColumn}>

          {/* تفاصيل المشكلة */}
          <div className={styles.card}>
            <div className={styles.ticketHeader}>
              <div>
                <span className={styles.label}>عنوان المشكلة</span>
                <h2>{ticket.title}</h2>
              </div>

              <span className={`${styles.status} ${styles[ticket.status]}`}>
                {statusLabels[ticket.status] || 'غير محددة'}
              </span>
            </div>

            <div className={styles.divider} />

            <span className={styles.label}>وصف المشكلة</span>

            <p className={styles.description}>
              {ticket.content}
            </p>
          </div>

          {/* المحادثة والردود */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>
              المحادثة والردود
            </h3>

            {responses.length > 0 ? (
              <div className={styles.responses}>
                {responses.map((response) => (
                  <div
                    key={response.id}
                    className={`${styles.response} ${
                      response.senderRole === 'employee'
                        ? styles.employeeResponse
                        : ''
                    }`}
                  >
                    <div className={styles.responseHeader}>
                      <strong>
                        {response.senderRole === 'employee'
                          ? `رد ${response.sender}`
                          : response.sender || 'العميل'}
                      </strong>

                      <span>{formatDate(response.createdAt)}</span>
                    </div>

                    <p>{response.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.noResponses}>
                لا توجد ردود حتى الآن.
              </div>
            )}

            {canReply && (
              <form onSubmit={handleReply} className={styles.replyForm}>
                <label htmlFor="reply">إضافة رد</label>

                <textarea
                  id="reply"
                  rows="4"
                  placeholder="اكتب ردك للعميل هنا..."
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                />

                {error && (
                  <p className={styles.error}>{error}</p>
                )}

                <button type="submit">
                  <FaPaperPlane />
                  إرسال الرد
                </button>
              </form>
            )}

            {!canReply && ticket.status === 'new' && (
              <p className={styles.noResponses}>
                ابدأ معالجة التذكرة لتتمكن من إرسال رد للعميل.
              </p>
            )}

            {ticket.status === 'resolved' && (
              <p className={styles.noResponses}>
                تمت معالجة التذكرة، وبانتظار تقييم العميل.
              </p>
            )}

            {ticket.status === 'closed' && (
              <p className={styles.noResponses}>
                تم إغلاق التذكرة بعد تقييم العميل.
              </p>
            )}
          </div>

          {/* المرفقات */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>المرفقات</h3>

            {attachments.length > 0 ? (
              <div className={styles.attachments}>
                {attachments.map((file, index) => (
                  <div className={styles.attachment} key={index}>
                    <FaPaperclip />
                    <span>{file.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.noResponses}>
                لا توجد مرفقات لهذه التذكرة.
              </p>
            )}
          </div>

        </section>

        <aside className={styles.sideColumn}>

          {/* معلومات التذكرة */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>معلومات التذكرة</h3>

            <div className={styles.infoItem}>
              <FaLaptop />
              <div>
                <span>النظام</span>
                <strong>{ticket.system || 'غير محدد'}</strong>
              </div>
            </div>

            <div className={styles.infoItem}>
              <FaBuilding />
              <div>
                <span>القسم المختص</span>
                <strong>{ticket.department || 'غير محدد'}</strong>
              </div>
            </div>

            <div className={styles.infoItem}>
              <FaFlag />
              <div>
                <span>الأولوية</span>
                <strong>
                  {priorityLabels[ticket.priority] || 'غير محددة'}
                </strong>
              </div>
            </div>

            <div className={styles.infoItem}>
              <FaCalendarAlt />
              <div>
                <span>تاريخ الإنشاء</span>
                <strong>{ticket.date || 'غير متوفر'}</strong>
              </div>
            </div>
          </div>

          {/* بيانات العميل */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>العميل</h3>

            <div className={styles.customerInfo}>
              <div className={styles.avatar}>
                <FaUser />
              </div>

              <div>
                <strong>
                  {ticket.customerName ||
                    ticket.customerUsername ||
                    ticket.createdBy ||
                    'بيانات العميل'}
                </strong>

                <span>
                  {ticket.customerEmail ||
                    'غير متوفرة'}
                </span>
              </div>
            </div>
          </div>

          {/* تحديث الحالة */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>
              تحديث حالة التذكرة
            </h3>

            <label className={styles.statusLabel} htmlFor="ticketStatus">
              الحالة الحالية
            </label>

            <select
              id="ticketStatus"
              value={ticket.status}
              onChange={handleStatusChange}
              disabled={!canChangeStatus}
            >
              <option value="new">جديدة</option>
              <option value="inProgress">قيد المعالجة</option>
              <option value="resolved">تمت المعالجة</option>

              {ticket.status === 'closed' && (
                <option value="closed">مغلقة</option>
              )}
            </select>

            {ticket.status === 'new' && (
              <p className={styles.noResponses}>
                غيّر الحالة إلى «قيد المعالجة» عند البدء بالعمل.
              </p>
            )}

            {ticket.status === 'inProgress' && (
              <p className={styles.noResponses}>
                بعد الانتهاء من حل المشكلة، غيّر الحالة إلى «تمت المعالجة».
              </p>
            )}

            {ticket.status === 'resolved' && (
              <p className={styles.noResponses}>
                التذكرة بانتظار تقييم العميل، وستنتقل إلى سجل التذاكر بعد إغلاقها.
              </p>
            )}

            {ticket.status === 'closed' && (
              <p className={styles.noResponses}>
                أُغلقت التذكرة بعد تقييم العميل.
              </p>
            )}
          </div>

          {/* تقييم العميل */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>تقييم العميل</h3>

            {ticket.ratingSubmitted && ticket.rating ? (
              <div className={styles.customerRating}>
                <div className={styles.ratingStars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <FaStar
                      key={star}
                      className={
                        star <= ticket.rating
                          ? styles.activeStar
                          : styles.inactiveStar
                      }
                    />
                  ))}
                </div>

                <strong>{ticket.rating} من 5</strong>
                <span>تم تقييم الخدمة من قبل العميل</span>
              </div>
            ) : ticket.status === 'resolved' ? (
              <p className={styles.noResponses}>
                بانتظار تقييم العميل.
              </p>
            ) : (
              <p className={styles.noResponses}>
                سيظهر تقييم العميل بعد اكتمال معالجة التذكرة.
              </p>
            )}
          </div>

        </aside>
      </div>
    </main>
  );
}

export default EmployeeTicketDetails;