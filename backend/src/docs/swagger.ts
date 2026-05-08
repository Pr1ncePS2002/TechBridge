import swaggerJSDoc from 'swagger-jsdoc';
import path from 'node:path';

// scan route files for @swagger jsdoc blocks. keeping the spec next to the
// handler means it can't drift from the actual route — much better than
// a separate spec file that nobody updates.
const apisGlob = path.join(__dirname, '..', 'routes', '*.routes.{ts,js}');

export const openApiSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Personal Finance Tracker API',
      version: '0.1.0',
      description: 'JWT-protected API for transactions, categories, analytics, and AI insights.',
    },
    servers: [{ url: '/api', description: 'Current host' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Access token returned by /auth/login',
        },
      },
    },
  },
  apis: [apisGlob],
});
