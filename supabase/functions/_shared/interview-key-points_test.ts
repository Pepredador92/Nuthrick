import { assertEquals } from 'jsr:@std/assert@1';
import { keyPointsInterview } from './interview-key-points.ts';

Deno.test('key points require at least 60% of the visible interview with saved answers', () => {
  const sections = [{ questions: [
    ...['one', 'two', 'three', 'four', 'five', 'recall_24h', 'pes_problem'].map(question_key => ({ question_key, label: question_key })),
    { question_key: 'conditional', label: 'conditional', visibility_condition: { question_key: 'one', equals: true } },
  ] }];
  assertEquals(keyPointsInterview(sections, { one: false, two: 0 }).eligible, false);
  assertEquals(keyPointsInterview(sections, { one: false, two: 0, three: ' ', recall_24h: 'Some food' }).eligible, false);
  assertEquals(keyPointsInterview(sections, { one: false, two: 0, three: 'Answer', conditional: 'hidden' }), {
    eligible: true,
    answers: [{ question: 'one', value: false }, { question: 'two', value: 0 }, { question: 'three', value: 'Answer' }],
  });
  assertEquals(keyPointsInterview(sections, { one: true, two: 0, three: 'Answer' }).eligible, false);
});
