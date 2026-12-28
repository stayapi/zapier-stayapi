'use strict';

// Unit tests with mocked HTTP (nock); no request leaves the machine.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const nock = require('nock');
const zapier = require('zapier-platform-core');
// The check Zapier's CLI runs in `zapier-platform validate` (schema part).
const { prepareApp, validateApp } = require('zapier-platform-core/src/tools/schema');

const App = require('../index');

const appTester = zapier.createAppTester(App);
const API = 'https://api.stayapi.com';
const authData = { apiKey: 'test-key' };
const api = () => nock(API, { reqheaders: { 'x-api-key': 'test-key' } });
const run = (fn, inputData) => appTester(fn, { authData, inputData });

beforeEach(() => nock.disableNetConnect());
afterEach(() => {
  const pending = nock.pendingMocks();
  nock.cleanAll();
  nock.enableNetConnect();
  assert.deepEqual(pending, [], 'every mocked request was made');
});

test('app definition passes the Zapier schema', () => {
  assert.deepEqual(validateApp(prepareApp(App)), []);
});

test('auth test calls Account Usage with x-api-key; label shows the plan', async () => {
  api().get('/v1/account/usage').reply(200, { tier: 'pro', used: 10, remaining: 90 });
  const usage = await appTester(App.authentication.test, { authData });
  assert.equal(usage.tier, 'pro');
  const label = await appTester(App.authentication.connectionLabel, { authData, inputData: usage });
  assert.equal(label, 'StayAPI pro plan');
});

test('a rejected key fails with a clear message', async () => {
  api()
    .get('/v1/account/usage')
    .reply(401, { title: 'Unauthorized', status: 401, detail: 'Request failed', correlation_id: 'c-1' });
  await assert.rejects(appTester(App.authentication.test, { authData }), /rejected the API key.*c-1/);
});

test('API errors show the problem title, detail and correlation ID', async () => {
  api()
    .get('/v1/booking/hotel/prices')
    .query(true)
    .reply(400, {
      title: 'Bad Request',
      status: 400,
      detail: 'check_in must not be in the past',
      error_code: 'INVALID_DATE',
      correlation_id: 'c-2',
    });
  await assert.rejects(
    run(App.searches.get_room_rates.operation.perform, {
      hotel_id: '14713',
      check_in: '2020-01-01',
      check_out: '2020-01-02',
    }),
    /Bad Request: check_in must not be in the past \(correlation ID c-2\)/,
  );
});

test('Find Hotel (Booking.com) returns only hotel suggestions', async () => {
  api()
    .get('/v1/booking/destinations/lookup')
    .query({ query: 'Hotel Arts, Barcelona' })
    .reply(200, {
      suggestions: [
        { dest_id: 14713, dest_type: 'HOTEL', label: 'Hotel Arts Barcelona, Spain' },
        { dest_id: -372490, dest_type: 'CITY', label: 'Barcelona, Spain' },
      ],
    });
  const results = await run(App.searches.find_hotel.operation.perform, {
    name: 'Hotel Arts',
    location: 'Barcelona',
  });
  assert.deepEqual(results, [
    { id: '14713', booking_hotel_id: '14713', name: 'Hotel Arts Barcelona, Spain' },
  ]);
});

test('Find Hotel (Booking.com) returns nothing on 404', async () => {
  api().get('/v1/booking/destinations/lookup').query({ query: 'Nowhere Inn' }).reply(404, {
    title: 'Not Found',
    status: 404,
  });
  assert.deepEqual(await run(App.searches.find_hotel.operation.perform, { name: 'Nowhere Inn' }), []);
});

test('Find Hotel (Meta) returns links plus the Booking.com hotel ID', async () => {
  const links = { booking_com: 'https://www.booking.com/hotel/es/arts-barcelona.html', agoda: null };
  api()
    .get('/v1/meta/search')
    .query({ hotel_name: 'Hotel Arts Barcelona' })
    .reply(200, { hotel_name: 'Hotel Arts Barcelona', links });
  api()
    .get('/v1/booking/hotel/url-to-id')
    .query({ url: links.booking_com })
    .reply(200, { hotel_id: '14713', url: links.booking_com });
  const results = await run(App.searches.find_hotel.operation.perform, {
    name: 'Hotel Arts Barcelona',
    location: '',
    source: 'meta',
  });
  assert.deepEqual(results, [
    { id: '14713', booking_hotel_id: '14713', name: 'Hotel Arts Barcelona', links },
  ]);
});

test('Find Hotel (Meta) without a Booking.com hotel page makes one request', async () => {
  const links = { booking_com: 'https://www.booking.com/city/es/barcelona.html', agoda: null };
  api().get('/v1/meta/search').query({ hotel_name: 'Small Inn' }).reply(200, { hotel_name: 'Small Inn', links });
  const [result] = await run(App.searches.find_hotel.operation.perform, {
    name: 'Small Inn',
    source: 'meta',
  });
  assert.equal(result.booking_hotel_id, null);
  assert.equal(result.id, links.booking_com);
});

test('Get Room Rates sends dates as YYYY-MM-DD and returns one result', async () => {
  api()
    .get('/v1/booking/hotel/prices')
    .query({ hotel_id: '14713', check_in: '2027-01-20', check_out: '2027-01-22', adults: '3' })
    .reply(200, {
      success: true,
      hotel_id: '14713',
      data: { hotel: { id: 14713 }, pricing_summary: { total_price_value: 1102.95 }, rooms: [] },
    });
  const [result] = await run(App.searches.get_room_rates.operation.perform, {
    hotel_id: '14713',
    check_in: '2027-01-20T00:00:00+01:00',
    check_out: '2027-01-22T00:00:00+01:00',
    adults: 3,
  });
  assert.equal(result.id, '14713');
  assert.equal(result.pricing_summary.total_price_value, 1102.95);
});

test('Get Hotel Reviews passes sort and paging', async () => {
  api()
    .get('/v1/booking/hotel/reviews')
    .query({ hotel_id: '14713', sort: 'recent_desc', per_page: '5' })
    .reply(200, { hotel_id: '14713', data: { reviews_returned: 1, reviews: [{ id: 'r1' }] } });
  const [result] = await run(App.searches.get_hotel_reviews.operation.perform, {
    hotel_id: '14713',
    sort: 'recent_desc',
    per_page: 5,
  });
  assert.equal(result.id, '14713');
  assert.deepEqual(result.reviews, [{ id: 'r1' }]);
});

test('New Review polls newest first and returns reviews keyed by id', async () => {
  api()
    .get('/v1/booking/hotel/reviews')
    .query({ hotel_id: '14713', sort: 'recent_desc', per_page: '25' })
    .reply(200, { hotel_id: '14713', data: { reviews: [{ id: 'r2' }, { id: 'r1' }] } });
  const reviews = await run(App.triggers.new_review.operation.perform, { hotel_id: '14713' });
  assert.deepEqual(
    reviews.map((r) => r.id),
    ['r2', 'r1'],
  );
});

test('New Review returns nothing while a hotel has no reviews (in that language)', async () => {
  api().get('/v1/booking/hotel/reviews').query(true).reply(404, {
    title: 'No Matching Reviews',
    status: 404,
    error_code: 'NO_MATCHING_REVIEWS',
  });
  assert.deepEqual(
    await run(App.triggers.new_review.operation.perform, { hotel_id: '14713', language: 'is' }),
    [],
  );
});

test('New Review fails loudly for an unknown hotel', async () => {
  api()
    .get('/v1/booking/hotel/reviews')
    .query(true)
    .reply(404, { title: 'Not Found', status: 404, detail: 'Hotel not found', error_code: 'NOT_FOUND' });
  await assert.rejects(
    run(App.triggers.new_review.operation.perform, { hotel_id: '1' }),
    /Not Found: Hotel not found/,
  );
});
