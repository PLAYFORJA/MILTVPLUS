import test from 'node:test';
import assert from 'node:assert/strict';
import { createStartupActivities } from '../src/utils/startupActivities.ts';

test('startup activity checklist contains the expected ordered stages', () => {
  const activities = createStartupActivities();
  assert.deepEqual(
    activities.map((activity) => activity.id),
    ['runtime', 'device', 'performance', 'storage', 'preferences', 'screens', 'connectivity', 'ready'],
  );
  assert.ok(activities.every((activity) => activity.label.length > 0 && activity.detail.length > 0));
  assert.ok(activities.every((activity) => activity.status === 'pending'));
});

test('each startup cycle gets independent activity records', () => {
  const first = createStartupActivities();
  const second = createStartupActivities();
  first[0].status = 'done';
  first[0].detail = 'Completado';
  assert.equal(second[0].status, 'pending');
  assert.notEqual(first[0], second[0]);
});
