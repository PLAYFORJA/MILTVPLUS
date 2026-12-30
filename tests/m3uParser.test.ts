import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { parseM3U } from '../src/lib/m3uParser.ts'

test('parses standard M3U attributes, names with commas and relative stream URLs', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="news.ar" tvg-name="Noticias" tvg-logo="https://img.example/logo.png" group-title="Noticias",Noticias, Argentina',
    'streams/news/index.m3u8',
  ].join('\n')
  const result = parseM3U(input, 'https://cdn.example/lists/main.m3u')
  assert.equal(result.channels.length, 1)
  assert.equal(result.channels[0].title, 'Noticias, Argentina')
  assert.equal(result.channels[0].section, 'live_tv')
  assert.equal(result.channels[0].streamType, 'hls')
  assert.equal(result.channels[0].streamUrl, 'https://cdn.example/lists/streams/news/index.m3u8')
  assert.equal(result.channels[0].tvgId, 'news.ar')
  assert.equal(result.channels[0].logoUrl, 'https://img.example/logo.png')
})

test('classifies radio and music without creating VOD sections', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Radios Argentina",Radio Nacional',
    'https://audio.example/nacional.mp3',
    '#EXTINF:-1 group-title="Música",Música instrumental',
    'https://music.example/live.m3u8',
    '#EXTINF:-1 group-title="Películas",Película de prueba',
    'https://vod.example/movie/123.m3u8',
    '#EXTINF:-1 group-title="Series",Episodio',
    'https://vod.example/series/123.m3u8',
  ].join('\n')
  const result = parseM3U(input)
  assert.deepEqual(result.channels.map(channel => channel.section), ['radio', 'music'])
  assert.equal(result.skippedVideoOnDemand, 2)
})

test('ignores duplicate stream URLs and reports invalid entries', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1,Canal A',
    'https://stream.example/live.m3u8',
    '#EXTINF:-1,Canal A duplicado',
    'https://stream.example/live.m3u8',
    '#EXTINF:-1,URL no válida',
    'javascript:alert(1)',
  ].join('\n')
  const result = parseM3U(input)
  assert.equal(result.channels.length, 1)
  assert.equal(result.skippedDuplicates, 1)
  assert.equal(result.skippedInvalid, 1)
})

test('keeps explicit music groups in Música even when the stream is MP3', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Música",Música ambiental',
    'https://music.example/live.mp3',
    '#EXTINF:-1 group-title="Radios",Radio local',
    'https://radio.example/live.mp3',
  ].join('\n')
  const result = parseM3U(input)
  assert.deepEqual(result.channels.map(channel => channel.section), ['music', 'radio'])
})

test('rejects empty, non-M3U and over-sized input', () => {
  assert.throws(() => parseM3U(''), /vacío/i)
  assert.throws(() => parseM3U('Canal 1'), /#EXTM3U/i)
  assert.throws(() => parseM3U('#EXTM3U\n' + 'x'.repeat(10 * 1024 * 1024 + 1)), /10 MB/i)
})

test('supports CRLF and quoted commas in group metadata', () => {
  const input = '#EXTM3U\r\n#EXTINF:-1 tvg-name="Canal" group-title="Noticias, Internacional",Canal uno\r\nhttps://x.example/live.ts\r\n'
  const result = parseM3U(input)
  assert.equal(result.channels[0].groupTitle, 'Noticias, Internacional')
  assert.equal(result.channels[0].title, 'Canal uno')
})

test('infers Argentina from country codes in M3U group labels and tvg-id values', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="Canal10Cordoba.ar@SD" group-title="General",Canal 10 Córdoba',
    'https://streams.example/canal10.m3u8',
    '#EXTINF:-1 group-title="ARG ❖ NOTICIAS",Canal provincial',
    'https://streams.example/noticias.m3u8',
  ].join('\n')
  const result = parseM3U(input)
  assert.deepEqual(result.channels.map(channel => channel.country), ['Argentina', 'Argentina'])
})

test('infers Argentina from explicit country metadata and country-labelled groups', () => {
  const input = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-country="AR" group-title="Noticias",Canal con país',
    'https://ar.example/live.m3u8',
    '#EXTINF:-1 group-title="Argentina | Deportes",Canal por grupo',
    'https://sports.example/live.m3u8',
  ].join('\n')
  const result = parseM3U(input)
  assert.deepEqual(result.channels.map(channel => channel.country), ['Argentina', 'Argentina'])
  assert.equal(result.channels[1].groupTitle, 'Argentina | Deportes')
})


test('bundled open Argentina catalog has playable, logo-backed TV and music entries only', () => {
  const content = readFileSync(new URL('../src/data/argentina-public.m3u', import.meta.url), 'utf8')
  const result = parseM3U(content)
  assert.ok(result.channels.length >= 80, 'expected a useful non-empty open catalog')
  assert.ok(result.channels.every(channel => channel.country === 'Argentina'))
  assert.ok(result.channels.every(channel => Boolean(channel.logoUrl)), 'every bundled entry must have a logo')
  assert.ok(result.channels.every(channel => channel.section === 'live_tv' || channel.section === 'radio' || channel.section === 'music'))
  assert.ok(result.channels.some(channel => channel.section === 'radio'), 'the default list should populate Radios')
  assert.ok(result.channels.some(channel => channel.section === 'music'), 'the default list should populate Música')
  assert.equal(result.skippedVideoOnDemand, 0)
})
