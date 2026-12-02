import { useEffect, useState } from 'react';
import {
  FaStar,
  FaRegStar,
  FaSearch,
  FaRegCommentDots,
} from 'react-icons/fa';

import styles from './EmployeeReviews.module.css';

function EmployeeReviews() {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');

  const employeeId = localStorage.getItem('employeeId');

  useEffect(() => {
    const loadTickets = () => {
      try {
        const savedTickets = JSON.parse(
          localStorage.getItem('tickets') || '[]'
        );

        setTickets(
          Array.isArray(savedTickets) ? savedTickets : []
        );
      } catch (error) {
        console.error('Error loading employee reviews:', error);
        setTickets([]);
      }
    };

    loadTickets();

    window.addEventListener('storage', loadTickets);
    window.addEventListener('ticketsUpdated', loadTickets);

    return () => {
      window.removeEventListener('storage', loadTickets);
      window.removeEventListener('ticketsUpdated', loadTickets);
    };
  }, []);

  // تقييمات العملاء الخاصة بالموظف
  const reviews = tickets.filter(
    (ticket) =>
      String(ticket.handledByEmployeeId) === String(employeeId) &&
      ticket.ratingSubmitted === true &&
      Number(ticket.rating) >= 1 &&
      Number(ticket.rating) <= 5
  );

  // متوسط تقييم العملاء
  const averageRating = reviews.length
    ? (
        reviews.reduce(
          (total, ticket) => total + Number(ticket.rating),
          0
        ) / reviews.length
      ).toFixed(1)
    : '0.0';

  // البحث برقم التذكرة أو عنوانها
  const filteredReviews = reviews.filter((ticket) => {
    const searchValue = search.trim().toLowerCase();

    return (
      String(ticket.id).includes(searchValue) ||
      ticket.title?.toLowerCase().includes(searchValue)
    );
  });

  // ترتيب التقييمات من الأحدث إلى الأقدم
  const sortedReviews = [...filteredReviews].sort(
    (a, b) => {
      const dateA = new Date(a.ratedAt || 0).getTime();
      const dateB = new Date(b.ratedAt || 0).getTime();

      return (
        (Number.isNaN(dateB) ? 0 : dateB) -
        (Number.isNaN(dateA) ? 0 : dateA)
      );
    }
  );

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير محدد';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'غير محدد';
    }

    return parsedDate.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // عرض النجوم
  const renderStars = (rating) => (
    <div className={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) =>
        star <= Number(rating) ? (
          <FaStar
            key={star}
            className={styles.activeStar}
          />
        ) : (
          <FaRegStar
            key={star}
            className={styles.inactiveStar}
          />
        )
      )}
    </div>
  );

  return (
    <main className={styles.page} dir="rtl">

      {/* رأس الصفحة */}
      <div className={styles.header}>
        <div>
          <h1>تقييمات العملاء</h1>
          <p>
            اطّلع على تقييمات العملاء للخدمات التي قدمتها.
          </p>
        </div>
      </div>

      {/* ملخص التقييمات */}
      <section className={styles.summaryCard}>
        <div className={styles.summaryIcon}>
          <FaStar />
        </div>

        <div className={styles.summaryInfo}>
          <span>متوسط تقييمك</span>

          <div className={styles.average}>
            <strong>{averageRating}</strong>
            {renderStars(Number(averageRating))}
          </div>

          <p>{reviews.length} تقييم من العملاء</p>
        </div>
      </section>

      {/* قائمة التقييمات */}
      <section className={styles.reviewsCard}>

        <div className={styles.sectionHeader}>
          <div>
            <h2>سجل التقييمات</h2>
            <p>جميع التقييمات التي حصلت عليها.</p>
          </div>

          <span className={styles.count}>
            {reviews.length} تقييم
          </span>
        </div>

        {/* البحث */}
        <div className={styles.searchBox}>
          <FaSearch />

          <input
            type="text"
            placeholder="ابحث برقم التذكرة أو عنوان المشكلة"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* التقييمات */}
        {sortedReviews.length > 0 ? (
          <div className={styles.reviewList}>
            {sortedReviews.map((ticket) => (
              <article
                className={styles.reviewItem}
                key={ticket.id}
              >
                <div className={styles.reviewTop}>
                  <div>
                    <h3>
                      {ticket.title || 'تذكرة دعم فني'}
                    </h3>

                    <span>
                      رقم التذكرة: #{ticket.id}
                    </span>
                  </div>

                  <span className={styles.closedBadge}>
                    مغلقة
                  </span>
                </div>

                <div className={styles.reviewBottom}>
                  {renderStars(ticket.rating)}

                  <strong className={styles.ratingValue}>
                    {ticket.rating} / 5
                  </strong>

                  <span className={styles.reviewDate}>
                    {formatDate(ticket.ratedAt)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <FaRegCommentDots />

            <h3>
              {reviews.length === 0
                ? 'لا توجد تقييمات حتى الآن'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {reviews.length === 0
                ? 'ستظهر تقييمات العملاء هنا بعد إغلاق التذاكر وتقييم الخدمة.'
                : 'جرّب البحث برقم تذكرة أو عنوان آخر.'}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

export default EmployeeReviews;