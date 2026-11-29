import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import CloseButton from "@/components/CloseButton";
import { forgetReview, rememberedReview, type RememberedReview } from "@/pages/reviews/reviewUtils";

/**
 * A thin bar back to the review someone was working on, anywhere else in the
 * app ("November review for the admins · 26 need you · Back to it"). Remembered in this
 * browser for a day; gone once the round is finished, or when closed.
 */
export default function ReviewReturnBar() {
  const { pathname } = useLocation();
  const [review, setReview] = useState<RememberedReview | null>(null);
  useEffect(() => setReview(rememberedReview()), [pathname]);
  if (!review || pathname === `/reviews/${review.id}` || review.left === 0) return null;
  const back = `/reviews/${review.id}${review.item ? `?item=${review.item}` : ""}`;
  return (
    <div
      role="region"
      aria-label="Your review"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-secondary bg-brand-secondary px-3 py-1.5 text-sm print:hidden"
    >
      <span className="font-semibold">{review.title}</span>
      <span className="text-tertiary">{review.left} need you</span>
      <Link to={back} className="font-semibold">
        Back to it →
      </Link>
      <span className="flex-1" />
      <CloseButton
        label="Hide until I open a review again"
        onClick={() => {
          forgetReview();
          setReview(null);
        }}
      />
    </div>
  );
}
