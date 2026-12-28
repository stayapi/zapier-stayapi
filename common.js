'use strict';

const BASE_URL = 'https://api.stayapi.com';

const addApiKey = (request, z, bundle) => {
  request.headers['x-api-key'] = bundle.authData.apiKey;
  return request;
};

const anyProblem = () => true;

// GET a StayAPI path; empty optional params are left out. A 404 whose problem
// body passes `isEmpty` returns null ("nothing found") instead of failing.
// Other errors are RFC 7807 problems: show their title and detail instead of
// Zapier's raw response dump. 429s never get here (core throws ThrottledError).
const get = async (z, path, params, isEmpty = () => false) => {
  const response = await z.request({
    url: BASE_URL + path,
    params,
    removeMissingValuesFrom: { params: true },
    skipThrowForStatus: true,
  });
  if (response.status < 400) return response.data;
  const problem = response.data || {};
  if (response.status === 404 && isEmpty(problem)) return null;
  const ref = problem.correlation_id ? ` (correlation ID ${problem.correlation_id})` : '';
  if (response.status === 401) {
    throw new z.errors.Error(
      `StayAPI rejected the API key. Copy it again from https://stayapi.com/user.${ref}`,
      'AuthenticationError',
      401,
    );
  }
  const message =
    [problem.title, problem.detail].filter(Boolean).join(': ') ||
    `StayAPI answered HTTP ${response.status}`;
  throw new z.errors.Error(message + ref, problem.error_code || 'ApiError', response.status);
};

// Zapier datetime fields arrive as ISO 8601; the API wants YYYY-MM-DD.
const day = (value) => String(value).slice(0, 10);

const hotelIdField = {
  key: 'hotel_id',
  label: 'Booking.com Hotel ID',
  required: true,
  helpText: 'Numeric Booking.com hotel ID, for example from the **Find Hotel** search.',
};

const languageField = {
  key: 'language',
  label: 'Language',
  helpText: 'Only reviews in this two-letter language code, for example `en`.',
};

const sampleReview = {
  id: '04c8a5e35f13d32d',
  score: 9.0,
  reviewed_date: '2026-11-28 04:13:54',
  guest: { name: 'Alex', country: 'GB', traveler_type: 'Couple' },
  stay_details: { room_type: 'Superior Double Room', nights: 2 },
  review: {
    title: 'Great stay by the sea',
    positive: 'Friendly staff and a lovely view from the room.',
    negative: 'Breakfast was a little crowded.',
    language: 'en',
  },
  partner_reply: null,
};

module.exports = {
  BASE_URL,
  addApiKey,
  anyProblem,
  get,
  day,
  hotelIdField,
  languageField,
  sampleReview,
};
