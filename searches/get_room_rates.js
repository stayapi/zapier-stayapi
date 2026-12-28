'use strict';

const { get, anyProblem, day, hotelIdField } = require('../common');

module.exports = {
  key: 'get_room_rates',
  noun: 'Room Rates',
  display: {
    label: 'Get Room Rates',
    description: 'Gets the cheapest price and every room rate of a Booking.com hotel for a stay.',
  },
  operation: {
    inputFields: [
      hotelIdField,
      { key: 'check_in', label: 'Check-In Date', type: 'datetime', required: true },
      {
        key: 'check_out',
        label: 'Check-Out Date',
        type: 'datetime',
        required: true,
        helpText: 'Must be after the check-in date.',
      },
      { key: 'adults', label: 'Adults', type: 'integer', helpText: 'Defaults to 2.' },
      { key: 'rooms', label: 'Rooms', type: 'integer', helpText: 'Defaults to 1.' },
      { key: 'children', label: 'Children', type: 'integer' },
      {
        key: 'children_ages',
        label: 'Children Ages',
        helpText: 'Comma-separated ages (0–17), one per child, for example `5,8`.',
      },
      {
        key: 'currency',
        label: 'Currency',
        helpText: 'Three-letter currency code, for example `EUR`. Defaults to USD.',
      },
    ],
    perform: async (z, bundle) => {
      const input = bundle.inputData;
      const data = await get(
        z,
        '/v1/booking/hotel/prices',
        {
          hotel_id: input.hotel_id,
          check_in: day(input.check_in),
          check_out: day(input.check_out),
          adults: input.adults,
          rooms: input.rooms,
          children: input.children,
          children_ages: input.children_ages,
          currency: input.currency,
        },
        anyProblem,
      );
      return data ? [{ id: String(data.hotel_id), hotel_id: String(data.hotel_id), ...data.data }] : [];
    },
    sample: {
      id: '14713',
      hotel_id: '14713',
      hotel: { id: 14713, name: 'Hotel Arts Barcelona' },
      search_params: {
        check_in: '2027-01-20',
        check_out: '2027-01-22',
        adults: 2,
        rooms: 1,
        currency: 'USD',
        nights: 2,
      },
      pricing_summary: {
        price_per_night: '$551',
        price_per_night_value: 551.48,
        total_price: '$1,103',
        total_price_value: 1102.95,
        currency: 'USD',
      },
      rooms: [
        {
          room_id: 1471329,
          room_name: 'Scenic Double Room',
          max_occupancy: 2,
          is_refundable: true,
          breakfast_included: true,
          price_per_night: '$653',
          price_per_night_value: 653.26,
        },
      ],
    },
  },
};
