import assert from 'node:assert/strict';
import test from 'node:test';
import { fileSize, mapsUrl, parseCoordinates } from '../src/coordinates.js';

test('coordinates come from plain pairs and Google Maps links', () => {
  assert.deepEqual(parseCoordinates('25.1857, 55.2721'), { latitude: 25.1857, longitude: 55.2721 });
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/@25.1972,55.2744,17z'), { latitude: 25.1972, longitude: 55.2744 });
  assert.deepEqual(parseCoordinates('https://maps.google.com/?q=-33.86,151.2'), { latitude: -33.86, longitude: 151.2 });
  assert.equal(parseCoordinates('Business Bay'), null);
  assert.equal(parseCoordinates('95, 10'), null);
  assert.equal(mapsUrl({ latitude: 25.1, longitude: 55.2 }), 'https://www.google.com/maps/search/?api=1&query=25.1,55.2');
  assert.equal(fileSize(900), '900 B');
  assert.equal(fileSize(2048), '2 KB');
  assert.equal(fileSize(3 * 1024 * 1024), '3.0 MB');
});
