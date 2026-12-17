import assert from 'node:assert/strict';
import { wireD, bendIndex } from '../js/ui/wire_geo.js';

const a = { x: 0, y: 0, ux: 1, uy: 0 }, b = { x: 100, y: 100, ux: -1, uy: 0 };
assert.match(wireD(a, b), / C/);
assert.equal(wireD(a, b, [{ x: 50, y: 0 }]), 'M0 0 L14 0 L50 0 L86 100 L100 100');
const pts = [{ x: 100, y: 0 }];
assert.equal(bendIndex(a, b, pts, { x: 40, y: 3 }), 0);
assert.equal(bendIndex(a, b, pts, { x: 97, y: 60 }), 1);
assert.equal(bendIndex(a, b, [], { x: 50, y: 50 }), 0);
console.log('ok   жилы: путь и место изгиба');
