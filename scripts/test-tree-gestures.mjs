/**
 * Tree pan/zoom math. No DOM and no family data.
 */
import { clampTreeZoom, gestureKind, panOffset, pinchZoom, TREE_TAP_SLOP, TREE_ZOOM_MAX, TREE_ZOOM_MIN } from '../src/tree.js';

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('PASS', message);
  }
}

assert(TREE_TAP_SLOP === 8, 'tap slop stays 8px');
assert(gestureKind(0, 1) === 'tap', 'a still touch is a tap');
assert(gestureKind(8, 1) === 'tap', 'movement within the slop is still a tap');
assert(gestureKind(8.1, 1) === 'pan', 'movement past the slop pans');
assert(gestureKind(2, 2) === 'pinch', 'two pointers pinch even when close');

assert(pinchZoom(1, 100, 200) === TREE_ZOOM_MAX, 'doubling a 100% pinch stops at 200%');
assert(pinchZoom(1, 100, 60) === 0.6, 'a smaller pinch zooms out to 60%');
assert(pinchZoom(0.7, 100, 40) === TREE_ZOOM_MIN, 'pinch zoom does not go below 50%');
assert(pinchZoom(1, 0, 40) === 1, 'a zero-length pinch keeps the current zoom');
assert(clampTreeZoom(0.74) === 0.7, 'zoom still snaps to 10% steps');

const moved = panOffset({ left: 120, top: 40 }, { x: 10, y: 10 }, { x: 40, y: 4 });
assert(moved.left === 90 && moved.top === 46, 'one-finger drag moves the scroll with the finger');

if (failed) {
  console.error(`Tree gesture tests FAILED (${failed})`);
  process.exit(1);
}
console.log('Tree gesture tests passed.');
