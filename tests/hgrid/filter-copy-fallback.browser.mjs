import {verifyCopyModes, withFilterCopyPage} from './fixtures/filter-copy-page.mjs';

await withFilterCopyPage(fixture => verifyCopyModes(fixture, ['fallback-success', 'fallback-false', 'fallback-throw']), {insecure: true});
