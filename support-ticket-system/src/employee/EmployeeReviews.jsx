import { useEffect, useState } from 'react';
import {
  FaStar,
  FaRegStar,
  FaSearch,
  FaRegCommentDots,
} from 'react-icons/fa';

import styles from './EmployeeReviews.module.css';
import { supabase } from '../lib/supabaseClient';

function EmployeeReviews() {
  const [reviews, setReviews] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadReviews = async () => {
      try {
        setLoading(true);
        setLoadError('');

        // التحقق من الموظف المسجل
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error('يرجى تسجيل الدخول مجددًا');
        }

        const employeeId = authData.user.id;

        // جلب التذاكر التي عالجها الموظف
        const { data: tickets, error: ticketsError } =
          await supabase
            .from('tickets')
            .select('id, title, handled_by_employee_id, closed_at')
            .eq('handled_by_employee_id', employeeId);

        if (ticketsError) throw ticketsError;

        if (!tickets || tickets.length === 0) {
          if (isMounted) setReviews([]);
          return;
        }

        const ticketIds = tickets.map((ticket) => ticket.id);

        // جلب التقييمات الخاصة بهذه التذاكر
        const { data: ratings, error: ratingsError } =
          await supabase
            .from('ticket_ratings')
            .select('ticket_id, rating, created_at')
            .in('ticket_id', ticketIds);

        if (ratingsError) throw ratingsError;

        // ربط التقييمات بالتذاكر
        const formattedReviews = (ratings || [])
          .map((rating) => {
            const ticket = tickets.find(
              (item) => item.id === rating.ticket_id
            );

            if (!ticket) return null;

            return {
              id: ticket.id,
              title: ticket.title,
              rating: Number(rating.rating),
              ratedAt: rating.created_at,
            };
          })
          .filter(Boolean)
          .sort(
            (a, b) =>
              new Date(b.ratedAt) - new Date(a.ratedAt)
          );

        if (isMounted) {
          setReviews(formattedReviews);
        }

      } catch (error) {
        console.error('Loading employee reviews error:', error);

        if (isMounted) {
          setLoadError(
            error.message || 'حدث خطأ أثناء تحميل التقييمات'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadReviews();

    return () => {
      isMounted = false;
    };
  }, []);

  // متوسط التقييم
  const averageRating = reviews.length
    ? (
        reviews.reduce(
          (total, review) => total + review.rating,
          0
        ) / reviews.length
      ).toFixed(1)
    : '0.0';

  // البحث
  const filteredReviews = reviews.filter((review) => {
    const searchValue = search.trim().toLowerCase();

    return (
      String(review.id).includes(searchValue) ||
      review.title?.toLowerCase().includes(searchValue)
    );
  });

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

      {/* سجل التقييمات */}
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

        {/* محتوى التقييمات */}
        {loading ? (
          <div className={styles.empty}>
            جارٍ تحميل التقييمات...
          </div>

        ) : loadError ? (
          <div className={styles.empty}>
            {loadError}
          </div>

        ) : filteredReviews.length > 0 ? (

          <div className={styles.reviewList}>
            {filteredReviews.map((review) => (
              <article
                className={styles.reviewItem}
                key={review.id}
              >

                <div className={styles.reviewTop}>
                  <div>
                    <h3>
                      {review.title || 'تذكرة دعم فني'}
                    </h3>

                    <span>
                      رقم التذكرة: #{review.id}
                    </span>
                  </div>

                  <span className={styles.closedBadge}>
                    مغلقة
                  </span>
                </div>

                <div className={styles.reviewBottom}>
                  {renderStars(review.rating)}

                  <strong className={styles.ratingValue}>
                    {review.rating} / 5
                  </strong>

                  <span className={styles.reviewDate}>
                    {formatDate(review.ratedAt)}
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
                ? 'ستظهر تقييمات العملاء هنا بعد تقييم التذاكر التي عالجتها.'
                : 'جرّب البحث برقم تذكرة أو عنوان آخر.'}
            </p>
          </div>
        )}

      </section>
    </main>
  );
}

export default EmployeeReviews;