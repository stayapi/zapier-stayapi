'use strict';

const { get } = require('./common');

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText: 'Copy your API key from your [StayAPI dashboard](https://stayapi.com/user).',
    },
  ],
  // Account Usage doesn't use a credit.
  test: (z) => get(z, '/v1/account/usage'),
  connectionLabel: (z, bundle) => `StayAPI ${bundle.inputData.tier} plan`,
};
