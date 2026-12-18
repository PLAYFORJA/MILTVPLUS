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
    'ATV Andorra (1080p)',
    'ATV Web Andorra',
    'Antena TV (1080p)',
    'Adult Swim - Robot Chicken [Geo-blocked]',
  ]) assert.equal(isTargetedIptvRecheckChannel(name), true, name);

  assert.equal(isTargetedIptvRecheckChannel('JK 24x7 News'), false);
  assert.equal(isTargetedIptvRecheckChannel('7S Music (576p)'), false);
  assert.equal(isTargetedIptvRecheckChannel('7X Music (1080p)'), false);
  assert.equal(isTargetedIptvRecheckChannel('Canal 7 Noticias'), false);
  assert.equal(isTargetedIptvRecheckChannel('ATV Music'), false);
  assert.equal(isTargetedIptvRecheckChannel('9 Plus Sports'), false);
  assert.equal(isTargetedIptvRecheckChannel('9 Plus News (1080p)'), false);
});


test('rechecks Argentina directory channels flagged by the exhaustive audit', () => {
  const argentinaChannels = [
    'El Trece',
    'Bravo TV (1080p)',
    'Canal 2 de Ushuaia (1080p)',
    'Canal 3 Las Heras (720p)',
    'Canal 4 Jujuy (1080p)',
    'Canal 4 Villa Dolores',
    'Canal 5 Santa Fe (240p)',
    'Canal 5 TV Chepes',
    'Canal 6 Viento Recio',
    'Canal 9 Litoral (720p)',
    'Canal 10 Cordoba',
    'Canal 12 Venado Tuerto (1080i)',
    'Mercurio Noticias',
    'Radio Yguazu TV (480p)',
    'Sion TV (1080p)',
    'Telecinco (240p)',
    'TIV Television (720p)',
    'TV Publica Marcos Paz (720p)',
    'Aunar',
    'Cine.AR',
    'Tec TV',
    'DeporTV',
    'TV Universidad',
    'Villa Altagracia TV',
    'Bayres TV',
    'Bragado TV',
    'Canal 2 Misiones',
    'Canal 5 Del Pueblo',
    'Canal 8 San Juan',
    'Canal 13 Jujuy',
    'Canal 13 San Luis',
    'Canal 79 Puan',
    'Canal Pulpo TV',
    'Celta TV',
    'Ciudad Magica',
    'El Siete',
    'MusicTop',
    'Panc TV',
    'Radio Maria TV',
    'Radio Sublime Gracia TV',
    'San Luis +',
    'San Pedro TV',
    'Señal U',
    'Somos Entre Rios',
    'Space Brazil',
    'Telefe Rosario',
    'Telesol',
    'The Cabbin FM',
    'TV Solidaria',
  ];

  for (const channel of argentinaChannels) {
    assert.equal(isTargetedIptvRecheckChannel(channel), true, channel);
  }

  assert.equal(isTargetedIptvRecheckChannel('Canal 10 Mendoza'), false);
  assert.equal(isTargetedIptvRecheckChannel('JK 24x7 News'), false);
});
