'use strict';

const { get, hotelIdField, languageField, sampleReview } = require('../common');

module.exports = {
  key: 'new_review',
  noun: 'Review',
  display: {
    label: 'New Review',
    description:
      'Triggers when a new guest review of a Booking.com hotel is published. Each check uses one StayAPI request.',
  },
  operation: {
    type: 'polling',
    inputFields: [hotelIdField, languageField],
    // Newest first; Zapier deduplicates on each review's id.
    perform: async (z, bundle) => {
      const { hotel_id, language } = bundle.inputData;
      const data = await get(
        z,
        '/v1/booking/hotel/reviews',
        { hotel_id, language, sort: 'recent_desc', per_page: 25 },
        // No reviews yet (in this language) is nothing new; an unknown hotel still fails.
        (problem) => problem.error_code === 'NO_MATCHING_REVIEWS',
      );
      return data ? data.data.reviews : [];
    },
    sample: sampleReview,
    outputFields: [
      { key: 'id', label: 'Review ID' },
      { key: 'score', label: 'Score', type: 'number' },
      { key: 'reviewed_date', label: 'Reviewed Date' },
      { key: 'review__title', label: 'Title' },
      { key: 'review__positive', label: 'Liked' },
      { key: 'review__negative', label: 'Disliked' },
    ],
  },
};
