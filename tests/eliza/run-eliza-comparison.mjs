/** Optional read-only hash verification, never a historical interpreter launch. */
import {runComparisonChecks} from './host/comparison-checks.mjs';
const args=process.argv.slice(2);
if(args.length>1 || (args.length===1 && args[0]!=='--verify-sources'))
  throw new Error('Usage: node tests/eliza/run-eliza-comparison.mjs [--verify-sources]');
await runComparisonChecks({verifySources:args.includes('--verify-sources')});
