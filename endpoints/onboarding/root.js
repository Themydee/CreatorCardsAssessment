const { createHandler } = require('@app-core/server');

module.exports = createHandler({
  path: '/',
  method: 'get',
  middlewares: [],
  async handler(rc, helpers) {
    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: 'Creator Cards API is running successfully.',
      data: {
        timestamp: Date.now(),
      },
    };
  },
});
