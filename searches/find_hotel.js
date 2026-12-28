'use strict';

const { get, anyProblem } = require('../common');

const fromBooking = async (z, { name, location }) => {
  const query = location ? `${name}, ${location}` : name;
  const data = await get(z, '/v1/booking/destinations/lookup', { query }, anyProblem);
  return (data?.suggestions || [])
    .filter((s) => s.dest_type === 'HOTEL')
    .map((s) => ({ id: String(s.dest_id), booking_hotel_id: String(s.dest_id), name: s.label }));
};

const fromMeta = async (z, { name, location }) => {
  const data = await get(z, '/v1/meta/search', { hotel_name: name, location }, anyProblem);
  if (!data) return [];
  const bookingUrl = data.links?.booking_com;
  // The link can be any Booking.com page (a city page, say); only hotel pages have an ID.
  const booking = /^https:\/\/www\.booking\.com\/hotel\//.test(bookingUrl || '')
    ? await get(z, '/v1/booking/hotel/url-to-id', { url: bookingUrl }, anyProblem)
    : null;
  const bookingHotelId = booking?.hotel_id ? String(booking.hotel_id) : null;
  return [
    {
      id: bookingHotelId || bookingUrl || data.hotel_name,
      booking_hotel_id: bookingHotelId,
      name: data.hotel_name,
      links: data.links,
    },
  ];
};

module.exports = {
  key: 'find_hotel',
  noun: 'Hotel',
  display: {
    label: 'Find Hotel',
    description:
      'Finds a hotel by name and returns its Booking.com hotel ID, for Get Room Rates, Get Hotel Reviews and New Review.',
  },
  operation: {
    inputFields: [
      {
        key: 'name',
        label: 'Hotel Name',
        required: true,
        helpText: 'Name of the hotel, for example `Hotel Arts Barcelona`.',
      },
      {
        key: 'location',
        label: 'Location',
        helpText: 'City or country that narrows the search, for example `Barcelona`.',
      },
      {
        key: 'source',
        label: 'Search With',
        choices: {
          booking: 'Booking.com (returns matching hotels)',
          meta: 'Meta Search (also returns links on Agoda, TripAdvisor, Expedia and more)',
        },
        default: 'booking',
        helpText:
          'Meta Search also looks up the Booking.com hotel ID when the hotel is on Booking.com, which uses one more request.',
      },
    ],
    perform: (z, bundle) =>
      bundle.inputData.source === 'meta'
        ? fromMeta(z, bundle.inputData)
        : fromBooking(z, bundle.inputData),
    sample: {
      id: '14713',
      booking_hotel_id: '14713',
      name: 'Hotel Arts Barcelona, Barcelona, Catalonia (Barcelona Province), Spain',
    },
    outputFields: [
      { key: 'booking_hotel_id', label: 'Booking.com Hotel ID' },
      { key: 'name', label: 'Name' },
    ],
  },
};
