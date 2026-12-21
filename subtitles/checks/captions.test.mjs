import { test } from 'node:test'
import assert from 'node:assert/strict'
import { caption } from '../captions.mjs'
test('Scribe revises a false acknowledgement to the actual greeting', () => {
  const parts = ['うん。', 'おはよう。', 'おはようござ', 'おはようございます。']
  assert.deepEqual(parts.map((s) => caption(s)).filter(Boolean), parts.slice(1))
  assert.equal(caption('おはようございます。', true), 'おはようございます。')
})
test('isolated fillers and repetitions never reach translation or display', () => {
  for (const x of [
    'うん。',
    'はい',
    'ハイ、',
    'あ…',
    'あっ。',
    'あー',
    'うーん。',
    'うん、はい。',
    'あ。 はい、うん。',
    '…',
    '  ',
  ]) {
    for (const final of [true, false]) assert.equal(caption(x, final), '', x)
  }
})
test('strip detached leading fillers only at a boundary', () => {
  for (const final of [true, false]) {
    assert.equal(
      caption('うん。 あ、はい、なんでやねん！', final),
      'なんでやねん！',
    )
    for (const x of [
      'あかん！',
      'ありがとう',
      'はいた靴',
      'うんざり',
      'うんどう',
      'なんで？',
      'はいはい',
      'あそこ',
      'そう。',
      'え？',
      'は？',
      'それはいい。',
    ])
      assert.equal(caption(x, final), x)
  }
})
test('keep emphatic and questioning retorts once confirmed', () => {
  for (const x of ['はい！', 'うん？', 'あっ！']) {
    assert.equal(caption(x), '')
    assert.equal(caption(x, true), x)
  }
})
