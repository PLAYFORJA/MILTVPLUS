import test from 'node:test';
import assert from 'node:assert/strict';
import { isTargetedIptvRecheckChannel } from '../src/utils/iptvChannelMatchers';

test('targeted IPTV rechecks match exact channel tokens and ignore misleading substrings', () => {
  for (const name of [
    '6PR (1080p)',
    '6 TV Telugu (576p)',
    '7TV Jerez',
    'Abai TV (720p)',
    '7 News (720p)',
    'TV27 News (1080p)',
    'Adult Swim - Robot Chicken [Geo-blocked]',
  ]) assert.equal(isTargetedIptvRecheckChannel(name), true, name);

  assert.equal(isTargetedIptvRecheckChannel('JK 24x7 News'), false);
  assert.equal(isTargetedIptvRecheckChannel('7S Music (576p)'), false);
  assert.equal(isTargetedIptvRecheckChannel('7X Music (1080p)'), false);
  assert.equal(isTargetedIptvRecheckChannel('Canal 7 Noticias'), false);
});
