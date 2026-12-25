import { z } from '@hono/zod-openapi';

/** Address of an image or a page, always over https. */
export const HttpsUrl = z
  .url({ protocol: /^https$/ })
  .max(500)
  .openapi({ example: 'https://exemple.fr/image.png' });

/** Id of a Dreadcast character. */
export const DreadcastId = z
  .string()
  .regex(/^[0-9]{5}$/)
  .openapi({ example: '12345' });
