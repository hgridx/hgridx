import {columnVirtualDefaultResponses} from './browser-regression-runner.mjs';
import {productBrowserFiles} from './browser-files.mjs';
import {runPublicBrowserFiles} from './run-browser-file.mjs';

const {engine, channel, results} = await runPublicBrowserFiles(productBrowserFiles, import.meta.url);
const columnVirtual = process.env.HGRID_COLUMN_VIRTUAL === '1';
const virtualDefaultResponses = columnVirtualDefaultResponses();
if (columnVirtual && !virtualDefaultResponses) throw new Error('Enabled mode not exercised');
console.log(JSON.stringify({
  columnVirtual, virtualDefaultResponses, pass: results.every(result => result.status !== 'failed'),
  engine, channel, results, actualScreenReaderSpeech: 'not verified',
}, null, 2));
