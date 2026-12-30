import test from 'node:test'
import assert from 'node:assert/strict'
import type { M3UChannel } from '../src/lib/m3uParser.ts'
import { parseXMLTV, parseXMLTVDateTime } from '../src/lib/xmltvParser.ts'

const m3uChannels: M3UChannel[] = [
  {
    id: 'list:news', title: 'Canal Noticias', streamUrl: 'https://stream.example/news.m3u8',
    section: 'live_tv', streamType: 'hls', tvgId: 'news.ar', tvgName: 'Noticias & Más',
    logoUrl: null, groupTitle: 'Noticias', country: 'AR', language: 'es', favorite: false,
  },
  {
    id: 'list:sports', title: 'Deportes', streamUrl: 'https://stream.example/sports.m3u8',
    section: 'live_tv', streamType: 'hls', tvgId: null, tvgName: null,
    logoUrl: null, groupTitle: 'Deportes', country: null, language: null, favorite: false,
  },
  {
    id: 'list:radio', title: 'Radio Nacional', streamUrl: 'https://audio.example/nacional.mp3',
    section: 'radio', streamType: 'mp3', tvgId: 'radio.ar', tvgName: 'Radio Nacional',
    logoUrl: null, groupTitle: 'Radios', country: 'AR', language: 'es', favorite: false,
  },
]

const xmltv = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<tv>',
  '  <channel id="news.ar"><display-name>Noticias &amp; Más</display-name></channel>',
  '  <channel id="sport-guide"><display-name>Deportes</display-name></channel>',
  '  <channel id="radio.ar"><display-name>Radio Nacional</display-name></channel>',
  '  <programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="news.ar">',
  '    <title lang="es">Noticias &amp; Actualidad</title>',
  '    <sub-title>Edición mañana</sub-title>',
  '    <desc><![CDATA[Resumen <b>especial</b> del día]]></desc>',
  '    <category>Noticias</category>',
  '  </programme>',
  '  <programme start="20261230110000 +0000" stop="20261230120000 +0000" channel="sport-guide">',
  '    <title>Deportes en vivo</title>',
  '  </programme>',
  '  <programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="radio.ar">',
  '    <title>Programa de radio que no debe importarse</title>',
  '  </programme>',
  '</tv>',
].join('\n')

test('associates XMLTV programmes to M3U TV channels using tvg-id', () => {
  const result = parseXMLTV(xmltv, 'list', m3uChannels)
  assert.equal(result.programs.length, 2)
  assert.equal(result.matchedChannels, 2)
  assert.equal(result.unmatchedPrograms, 1)
  assert.equal(result.invalidPrograms, 0)
  const news = result.programs.find(program => program.channelId === 'list:news')
  assert.ok(news)
  assert.equal(news.title, 'Noticias & Actualidad')
  assert.equal(news.subtitle, 'Edición mañana')
  assert.equal(news.description, 'Resumen especial del día')
  assert.equal(news.category, 'Noticias')
  assert.equal(news.startsAt, '2026-12-30T10:00:00.000Z')
})

test('matches XMLTV display-name when an M3U channel has no tvg-id', () => {
  const channel: M3UChannel = {
    ...m3uChannels[1], title: 'Deportes en Vivo', tvgName: 'Fútbol y Deportes',
  }
  const source = [
    '<tv>',
    '<channel id="sports-guide"><display-name>Futbol y Deportes</display-name></channel>',
    '<programme start="20261230120000 +0000" stop="20261230130000 +0000" channel="sports-guide"><title>Partido</title></programme>',
    '</tv>',
  ].join('\n')
  const result = parseXMLTV(source, 'sports', [channel])
  assert.equal(result.programs.length, 1)
  assert.equal(result.programs[0].channelId, channel.id)
})

test('ignores commented XMLTV examples and rejects ambiguous display-name matches', () => {
  const withComment = [
    '<tv>',
    '<!-- <channel id="fake"><display-name>Noticias &amp; Más</display-name></channel>',
    '<!-- <programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="fake"><title>Falso</title></programme> -->',
    '<channel id="news.ar"><display-name>Noticias &amp; Más</display-name></channel>',
    '<programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="news.ar"><title>Real</title></programme>',
    '</tv>',
  ].join('\\n')
  const result = parseXMLTV(withComment, 'list', [m3uChannels[0]])
  assert.equal(result.programs.length, 1)
  assert.equal(result.programs[0].title, 'Real')

  const ambiguous = [
    '<tv>',
    '<channel id="news-one"><display-name>Noticias</display-name></channel>',
    '<channel id="news-two"><display-name>Noticias</display-name></channel>',
    '<programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="news-one"><title>Ambiguo</title></programme>',
    '</tv>',
  ].join('\\n')
  const channelWithoutId = { ...m3uChannels[0], tvgId: null, tvgName: 'Noticias' }
  assert.throws(() => parseXMLTV(ambiguous, 'list', [channelWithoutId]), /no se encontraron programas asociados/i)
})

test('parses XMLTV timezone offsets correctly', () => {
  const date = parseXMLTVDateTime('20261230150000 +0530')
  assert.ok(date)
  assert.equal(date.toISOString(), '2026-12-30T09:30:00.000Z')
  assert.equal(parseXMLTVDateTime('20261330150000 +0000'), null)
  assert.equal(parseXMLTVDateTime('20261230150000 +1430'), null)
  assert.equal(parseXMLTVDateTime('not-a-date'), null)
})

test('rejects empty, non-XMLTV and DTD/entity-bearing documents', () => {
  assert.throws(() => parseXMLTV('', 'list', m3uChannels), /vacío/i)
  assert.throws(() => parseXMLTV('<root/>', 'list', m3uChannels), /XMLTV/i)
  const dangerous = '<!DOCTYPE tv [<!ENTITY x SYSTEM "file:///etc/passwd">]><tv></tv>'
  assert.throws(() => parseXMLTV(dangerous, 'list', m3uChannels), /DTD\/ENTITY/i)
})

test('does not import radio programmes and counts unmatched/invalid entries', () => {
  const source = [
    '<tv>',
    '<channel id="news.ar"><display-name>Noticias &amp; Más</display-name></channel>',
    '<channel id="unknown"><display-name>Canal sin lista</display-name></channel>',
    '<programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="news.ar"><title>Programa válido</title></programme>',
    '<programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="unknown"><title>Sin coincidencia</title></programme>',
    '<programme start="invalid" stop="invalid" channel="news.ar"><title>Horario roto</title></programme>',
    '<programme start="20261230100000 +0000" stop="20261230110000 +0000" channel="radio.ar"><title>Radio</title></programme>',
    '</tv>',
  ].join('\n')
  const result = parseXMLTV(source, 'list', m3uChannels)
  assert.equal(result.programs.length, 1)
  assert.equal(result.unmatchedPrograms, 2)
  assert.equal(result.invalidPrograms, 1)
})
