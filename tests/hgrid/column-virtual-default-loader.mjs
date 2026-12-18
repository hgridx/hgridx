// Test-only default override; production remains opt-in. Explicit false wins.
import {registerHooks} from 'node:module';
if (process.env.HGRID_COLUMN_VIRTUAL === '1') registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (/\/src\/HGridX\.ts(?:\?|$)/.test(url) && result.source != null) {
      const source = String(result.source);
      const token = 'this.columnVirtualScroll = options.columnVirtualScroll ?? false;';
      if (!source.includes(token)) throw Error('Column virtual test default was not applied');
      return {...result, source: source.replace(token, token.replace('false', 'true'))};
    }
    return result;
  }
});
