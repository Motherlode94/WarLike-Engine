import test from 'node:test';
import assert from 'node:assert/strict';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);

