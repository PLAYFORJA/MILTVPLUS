import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRemoteBackAction } from '../src/utils/remoteBackNavigation.ts';

test('lets Android native back exit from Home when no modal or input is active', () => {
  assert.equal(resolveRemoteBackAction({
    activeTab: 'inicio', settingsSubView: 'menu', dialogOpen: false, editableTarget: false,
  }), 'exit');
});

test('closes overlays and blurs editable controls before navigating', () => {
  assert.equal(resolveRemoteBackAction({
    activeTab: 'inicio', settingsSubView: 'menu', dialogOpen: true, editableTarget: false,
  }), 'dismiss-dialog');
  assert.equal(resolveRemoteBackAction({
    activeTab: 'config', settingsSubView: 'cuentas', dialogOpen: false, editableTarget: true,
  }), 'blur-input');
});

test('returns from settings subviews and other tabs to their parent destinations', () => {
  assert.equal(resolveRemoteBackAction({
    activeTab: 'config', settingsSubView: 'privacidad', dialogOpen: false, editableTarget: false,
  }), 'settings-menu');
  assert.equal(resolveRemoteBackAction({
    activeTab: 'tv', settingsSubView: 'menu', dialogOpen: false, editableTarget: false,
  }), 'home');
  assert.equal(resolveRemoteBackAction({
    activeTab: 'zona-privada', settingsSubView: 'menu', dialogOpen: false, editableTarget: false,
  }), 'home');
});
