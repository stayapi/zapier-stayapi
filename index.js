'use strict';

const authentication = require('./authentication');
const { addApiKey } = require('./common');
const newReview = require('./triggers/new_review');
const findHotel = require('./searches/find_hotel');
const getRoomRates = require('./searches/get_room_rates');
const getHotelReviews = require('./searches/get_hotel_reviews');

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,

  authentication,
  beforeRequest: [addApiKey],

  triggers: { [newReview.key]: newReview },
  searches: {
    [findHotel.key]: findHotel,
    [getRoomRates.key]: getRoomRates,
    [getHotelReviews.key]: getHotelReviews,
  },
  creates: {},
};
