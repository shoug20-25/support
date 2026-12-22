import { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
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
import { supabase } from '../lib/supabaseClient';
import { logActivity } from '../lib/activityLogger';

function EmployeeTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [employeeId, setEmployeeId] = useState(null);
  const [employeeName, setEmployeeName] = useState('موظف الدعم الفني');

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

  // جلب بيانات التذكرة والردود والتقييم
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

      const currentEmployeeId = authData.user.id;
      setEmployeeId(currentEmployeeId);

      // جلب بيانات الموظف
      const { data: employeeProfile } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', currentEmployeeId)
        .maybeSingle();

      setEmployeeName(
        employeeProfile?.full_name ||
        employeeProfile?.username ||
        'موظف الدعم الفني'
      );

      // جلب التذكرة
      const { data: ticketData, error: ticketError } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (ticketError) throw ticketError;

      if (!ticketData) {
        throw new Error('التذكرة غير موجودة أو لا تملك صلاحية الوصول إليها');
      }

      // التأكد من أن التذكرة مسندة للموظف أو تمت معالجتها بواسطته
      const isAssigned =
        ticketData.assigned_employee_id === currentEmployeeId;

      const isHandled =
        ticketData.handled_by_employee_id === currentEmployeeId;

      if (!isAssigned && !isHandled) {
        throw new Error('هذه التذكرة غير مسندة إليك');
      }

      // جلب الردود
      const { data: responsesData, error: responsesError } =
        await supabase
          .from('responses')
          .select('*')
          .eq('ticket_id', id)
          .order('created_at', { ascending: true });

      if (responsesError) throw responsesError;

      // جلب تقييم العميل
      const { data: ratingData, error: ratingError } = await supabase
        .from('ticket_ratings')
        .select('rating, created_at')
        .eq('ticket_id', id)
        .maybeSingle();

      // قد لا تسمح سياسة RLS الحالية للموظف بقراءة التقييم.
      if (ratingError) {
        console.warn('Could not load ticket rating:', ratingError.message);
      }

      // جلب بيانات العميل
      const { data: customerProfile } = await supabase
        .from('profiles')
        .select('full_name, username, phone')
        .eq('id', ticketData.customer_id)
        .maybeSingle();

      // تجهيز الردود للعرض
      const formattedResponses = (responsesData || []).map((response) => ({
        id: response.id,
        message: response.message,
        sender:
          response.author_id === currentEmployeeId
            ? employeeName
            : 'العميل',
        senderRole:
          response.author_id === currentEmployeeId
            ? 'employee'
            : 'customer',
        createdAt: response.created_at,
      }));

      // تجهيز بيانات التذكرة للواجهة
      setTicket({
        ...ticketData,
        assignedEmployeeId: ticketData.assigned_employee_id,
        handledByEmployeeId: ticketData.handled_by_employee_id,
        title: ticketData.title,
        content: ticketData.content,
        system: ticketData.system,
        department: ticketData.department,
        priority: ticketData.priority,
        status: ticketData.status,
        date: ticketData.created_at
          ? new Date(ticketData.created_at).toLocaleDateString('en-CA')
          : 'غير متوفر',
        createdAt: ticketData.created_at,
        startedAt: ticketData.started_at,
        resolvedAt: ticketData.resolved_at,
        attachments: ticketData.attachments || [],
        responses: formattedResponses,
        rating: ratingData?.rating || null,
        ratingSubmitted: Boolean(ratingData?.rating),
        customerName:
          customerProfile?.full_name ||
          customerProfile?.username ||
          'العميل',
        customerEmail: '',
        customerPhone: customerProfile?.phone || '',
      });
    } catch (err) {
      console.error('Loading ticket error:', err);
      setLoadError(err.message || 'حدث خطأ أثناء تحميل التذكرة');
      setTicket(null);
    } finally {
      setLoading(false);
    }
  }, [id, employeeName]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket, location.key]);

  // تغيير حالة التذكرة
// تغيير حالة التذكرة
const handleStatusChange = async (event) => {
  if (!ticket || !employeeId) return;

  const newStatus = event.target.value;

  const allowedTransitions = {
    new: ['inProgress'],
    inProgress: ['resolved'],
  };

  if (!allowedTransitions[ticket.status]?.includes(newStatus)) {
    return;
  }

  try {
    setError('');
    setSuccessMessage('');

    const now = new Date().toISOString();

    const updates = {
      status: newStatus,
      updated_at: now,
    };

    if (newStatus === 'inProgress') {
      updates.started_at = ticket.startedAt || now;
    }

    if (newStatus === 'resolved') {
      updates.resolved_at = now;
      updates.handled_by_employee_id = employeeId;
    }

    const { error: updateError } = await supabase
      .from('tickets')
      .update(updates)
      .eq('id', id)
      .eq('assigned_employee_id', employeeId);

    if (updateError) throw updateError;

    // تسجيل النشاط بعد نجاح تحديث الحالة
    const statusNames = {
      new: 'جديدة',
      inProgress: 'قيد المعالجة',
      resolved: 'تمت المعالجة',
      closed: 'مغلقة',
    };

    await logActivity({
      action: 'update_status',
      entityType: 'ticket',
      entityId: id,
      description: `قام الموظف ${employeeName} بتغيير حالة التذكرة #${id} إلى ${statusNames[newStatus]}`,
    });

    setSuccessMessage('تم تحديث حالة التذكرة بنجاح');

    await loadTicket();

  } catch (err) {
    console.error('Updating ticket status error:', err);
    setError(err.message || 'تعذر تحديث حالة التذكرة');
  }
};

  // إرسال رد الموظف
  // إرسال رد الموظف
const handleReply = async (event) => {
  event.preventDefault();

  if (!reply.trim()) {
    setError('اكتب الرد قبل الإرسال');
    return;
  }

  if (ticket.status !== 'inProgress') {
    setError('لا يمكن إرسال رد إلا أثناء معالجة التذكرة');
    return;
  }

  try {
    setError('');
    setSuccessMessage('');

    const replyMessage = reply.trim();

    const { error: insertError } = await supabase
      .from('responses')
      .insert({
        ticket_id: id,
        author_id: employeeId,
        message: replyMessage,
      });

    if (insertError) throw insertError;

    // تسجيل النشاط بعد نجاح إرسال الرد
    await logActivity({
      action: 'reply',
      entityType: 'ticket',
      entityId: id,
      description: `قام الموظف ${employeeName} بإضافة رد على التذكرة #${id}`,
    });

    setReply('');
    setSuccessMessage('تم إرسال الرد بنجاح');

    await loadTicket();

  } catch (err) {
    console.error('Sending reply error:', err);
    setError(err.message || 'تعذر إرسال الرد');
  }
};

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير متوفر';

    return new Date(date).toLocaleString('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  // حالة التحميل
  if (loading) {
    return (
      <main className={styles.page} dir="rtl">
        <div className={styles.notFound}>
          جارٍ تحميل بيانات التذكرة...
        </div>
      </main>
    );
  }

  // حالة الخطأ أو عدم العثور على التذكرة
  if (!ticket) {
    return (
      <main className={styles.page} dir="rtl">
        <div className={styles.notFound}>
          <h2>{loadError || 'التذكرة غير موجودة'}</h2>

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

      {error && (
        <div className={styles.card} role="alert">
          {error}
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
                <strong>{ticket.customerName}</strong>

                <span>
                  {ticket.customerPhone || 'بيانات التواصل غير متوفرة'}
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
