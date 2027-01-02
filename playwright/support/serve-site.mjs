import process from 'node:process';
import {
  createSiteServer,
  PREVIEW_DIRECTORY,
  readCurrentManifest,
  SITE_DIRECTORY,
  SITE_ORIGIN,
  SITE_PORT,
} from './site.mjs';

try {
  const manifest = readCurrentManifest(SITE_DIRECTORY, process.cwd());
  createSiteServer(SITE_DIRECTORY, {
    ...manifest,
    preview: PREVIEW_DIRECTORY,
  })
    .on('error', (error) => {
      console.error(`Can't serve the test site: ${error.message}`);
      process.exit(1);
    })
    .listen(SITE_PORT, 'localhost', () =>
      console.log(`Serving the test site at ${SITE_ORIGIN}`)
    );
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
