'use strict';

const { get, anyProblem, hotelIdField, languageField, sampleReview } = require('../common');

module.exports = {
  key: 'get_hotel_reviews',
  noun: 'Hotel Reviews',
  display: {
    label: 'Get Hotel Reviews',
    description: 'Gets one page of guest reviews of a Booking.com hotel.',
  },
  operation: {
    inputFields: [
      hotelIdField,
      {
        key: 'sort',
        label: 'Sort',
        choices: {
          most_relevant: 'Most Relevant',
          recent_desc: 'Newest First',
          recent_asc: 'Oldest First',
          score_desc: 'Highest Score',
          score_asc: 'Lowest Score',
        },
        default: 'most_relevant',
      },
      languageField,
      {
        key: 'per_page',
        label: 'Reviews Per Page',
        type: 'integer',
        helpText: '1–25. Defaults to 10.',
      },
      { key: 'page', label: 'Page', type: 'integer', helpText: 'Page number, starting at 1.' },
    ],
    perform: async (z, bundle) => {
      const { hotel_id, sort, language, per_page, page } = bundle.inputData;
      const data = await get(
        z,
        '/v1/booking/hotel/reviews',
        { hotel_id, sort, language, per_page, page },
        anyProblem,
      );
      return data ? [{ id: String(data.hotel_id), hotel_id: String(data.hotel_id), ...data.data }] : [];
    },
    sample: {
      id: '14713',
      hotel_id: '14713',
      reviews_returned: 1,
      reviews: [sampleReview],
      pagination: { current_page: 1, per_page: 10, has_next_page: true, has_previous_page: false },
    },
  },
};
