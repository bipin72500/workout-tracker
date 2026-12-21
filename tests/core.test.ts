import assert from 'node:assert/strict'
import test from 'node:test'
import { addDaysToKey, getLocalDateKey, parseLocalDateKey } from '../src/lib/dateUtils'
import { buildBackupJson, buildSessionsCsv, escapeCsvCell } from '../src/lib/exportBackup'
import { getCoachInsights } from '../src/lib/smartCoach'
import {
  canonicalizeExerciseName,
  detectOutliers,
  diffChangedSets,
  filterAndRenumberSets,
  isSetUnchanged,
  shouldAllowAction,
} from '../src/lib/smartFilter'
import {
  applyQueuedMutationsToSessions,
  classifySyncError,
  coalesceQueue,
  computeBackoffMs,
  createClientId,
} from '../src/lib/syncQueue'
import { formatWeight, fromKg, toKg } from '../src/lib/units'
import type { QueuedMutation, WorkoutSession } from '../src/types/database'

test('dateUtils keeps local YYYY-MM-DD and DST-safe noon anchor', () => {
  assert.equal(getLocalDateKey('2026-12-21'), '2026-12-21')
  const parsed = parseLocalDateKey('2026-03-08')
  assert.equal(parsed.getHours(), 12)
  assert.equal(addDaysToKey('2026-03-08', 1), '2026-03-09')
  assert.equal(addDaysToKey('2026-11-01', -1), '2026-10-31')
})

test('units round-trip kg <-> lbs cleanly with numeric(8,3) precision', () => {
  for (const lbs of [2.5, 5, 12.5, 22.5, 45, 102.5, 135, 225, 315]) {
    const kg = toKg(lbs, 'lbs')
    assert.equal(fromKg(kg, 'lbs'), lbs, `round-trip failed for ${lbs} lbs`)
  }
  assert.equal(toKg(61.235, 'kg'), 61.235)
  assert.equal(formatWeight(60, 'kg', true), '60 kg')
  assert.equal(formatWeight(62.5, 'kg', true), '62.5 kg')
  assert.equal(formatWeight(61.235, 'lbs', true), '135 lbs')
})

test('canonicalizeExerciseName trims, collapses spaces, and reuses existing casing', () => {
  const known = ['Barbell Bench Press', 'Incline Dumbbell Bench Press']
  assert.equal(canonicalizeExerciseName('  barbell   bench press ', known), 'Barbell Bench Press')
  assert.equal(canonicalizeExerciseName('incline dumbbell bench press', known), 'Incline Dumbbell Bench Press')
  assert.equal(canonicalizeExerciseName('  Cable  Lateral  Raise ', known), 'Cable Lateral Raise')
  assert.equal(canonicalizeExerciseName('   ', known), '')
})

test('smartFilter drops blank rows, diffs changed sets, flags outliers, guards double clicks', () => {
  const cleaned = filterAndRenumberSets(
    [
      { exercise_name: ' Bench Press ', weightRaw: '', repsRaw: '' },
      { exercise_name: ' Bench Press ', weightRaw: '60', repsRaw: '10' },
      { exercise_name: 'Bench Press', weightRaw: '0', repsRaw: '0' },
      { exercise_name: 'Bench Press', weightRaw: '65', repsRaw: '8' },
      { exercise_name: 'Squat', weightRaw: '80', repsRaw: '5' },
    ],
    (v) => v
  )
  assert.equal(cleaned.length, 3)
  assert.equal(cleaned[0].exercise_name, 'Bench Press')
  assert.equal(cleaned[0].set_number, 1)
  assert.equal(cleaned[1].set_number, 2)
  assert.equal(cleaned[2].set_number, 1)

  assert.equal(isSetUnchanged({ weight: 60, reps: 10 }, { weight: 60.005, reps: 10 }), true)
  assert.equal(isSetUnchanged({ weight: 60, reps: 10 }, { weight: 62.5, reps: 10 }), false)

  const diff = diffChangedSets(
    [
      { id: '1', session_id: 's', user_id: 'u', exercise_name: 'Bench', set_number: 1, weight: 60, reps: 10, created_at: '' },
      { id: '2', session_id: 's', user_id: 'u', exercise_name: 'Bench', set_number: 2, weight: 60, reps: 8, created_at: '' },
    ],
    [
      { id: '1', session_id: 's', user_id: 'u', exercise_name: 'Bench', set_number: 1, weight: 60, reps: 10, created_at: '' },
      { id: '2', session_id: 's', user_id: 'u', exercise_name: 'Bench', set_number: 2, weight: 62.5, reps: 8, created_at: '' },
    ]
  )
  assert.equal(diff.length, 1)
  assert.equal(diff[0].id, '2')

  const sessions: WorkoutSession[] = [
    {
      id: 's1',
      user_id: 'u',
      log_date: '2026-12-01',
      day_name: 'Push',
      week_number: 1,
      created_at: '2026-12-01T10:00:00Z',
      sets: [
        { id: 'a', session_id: 's1', user_id: 'u', exercise_name: 'Bench Press', set_number: 1, weight: 60, reps: 10, created_at: '' },
      ],
    },
    {
      id: 's2',
      user_id: 'u',
      log_date: '2026-12-08',
      day_name: 'Push',
      week_number: 2,
      created_at: '2026-12-08T10:00:00Z',
      sets: [
        { id: 'b', session_id: 's2', user_id: 'u', exercise_name: 'Bench Press', set_number: 1, weight: 60, reps: 11, created_at: '' },
      ],
    },
  ]

  assert.equal(detectOutliers([{ exercise_name: 'Bench Press', set_number: 1, weight: 130, reps: 5 }], sessions, 'kg').length, 1)
  assert.equal(detectOutliers([{ exercise_name: 'Bench Press', set_number: 1, weight: 65, reps: 55 }], sessions, 'kg').length, 1)
  assert.equal(detectOutliers([{ exercise_name: 'Bench Press', set_number: 1, weight: 65, reps: 10 }], sessions, 'kg').length, 0)

  const ref = { current: 0 }
  assert.equal(shouldAllowAction(ref, 300), true)
  assert.equal(shouldAllowAction(ref, 300), false)

  const insights = getCoachInsights(sessions, 'Bench Press', 'kg')
  assert.ok(insights.length >= 1 && insights.length <= 2)
  assert.ok(insights[0].text.includes('+2.5 kg'))
})

test('syncQueue handles UUIDs, backoff, error classification, coalescing, and overlay projection', () => {
  const id1 = createClientId()
  const id2 = createClientId()
  assert.match(id1, /^[0-9a-f-]{36}$/)
  assert.notEqual(id1, id2)

  assert.equal(computeBackoffMs(1, () => 0.5), 3000)
  assert.equal(computeBackoffMs(10, () => 0.5), 300000)

  assert.equal(classifySyncError(new TypeError('Failed to fetch')), 'retryable')
  assert.equal(classifySyncError({ status: 503, message: 'Unavailable' }), 'retryable')
  assert.equal(classifySyncError({ status: 429, message: 'Rate limited' }), 'retryable')
  assert.equal(classifySyncError({ code: '23505', message: 'duplicate key' }), 'permanent')
  assert.equal(classifySyncError({ code: '42501', message: 'RLS denied' }), 'permanent')
  assert.equal(classifySyncError({ status: 400, message: 'Bad request' }), 'permanent')

  // Save + edit folds into save_session
  const saveM: QueuedMutation = {
    id: 'm1',
    user_id: 'u1',
    created_at: '2026-12-21T01:00:00Z',
    attempts: 0,
    next_retry_at: 0,
    status: 'pending',
    kind: 'save_session',
    payload: {
      id: 'sess-1',
      log_date: '2026-12-21',
      day_name: 'Push',
      week_number: 1,
      created_at: '2026-12-21T01:00:00Z',
      sets: [{ id: 'set-1', exercise_name: 'Bench Press', set_number: 1, weight: 60, reps: 10 }],
    },
  }
  const editM: QueuedMutation = {
    id: 'm2',
    user_id: 'u1',
    created_at: '2026-12-21T01:00:05Z',
    attempts: 0,
    next_retry_at: 0,
    status: 'pending',
    kind: 'update_set',
    payload: { set_id: 'set-1', session_id: 'sess-1', weight: 62.5 },
  }
  const folded = coalesceQueue([saveM, editM])
  assert.equal(folded.length, 1)
  assert.equal(folded[0].kind, 'save_session')
  if (folded[0].kind === 'save_session') {
    assert.equal(folded[0].payload.sets[0].weight, 62.5)
    assert.equal(folded[0].payload.sets[0].reps, 10)
  }

  // Save + delete cancels both out (zero server traffic!)
  const delM: QueuedMutation = {
    id: 'm3',
    user_id: 'u1',
    created_at: '2026-12-21T01:00:10Z',
    attempts: 0,
    next_retry_at: 0,
    status: 'pending',
    kind: 'delete_session',
    payload: { session_id: 'sess-1' },
  }
  assert.equal(coalesceQueue([saveM, editM, delM]).length, 0)

  // Overlay projection shows pending session clearly
  const projected = applyQueuedMutationsToSessions([], folded)
  assert.equal(projected.length, 1)
  assert.equal(projected[0].syncState, 'pending')
  assert.equal(projected[0].sets?.[0].weight, 62.5)
})

test('exportBackup escapes RFC-4180 CSV cells, neutralizes formula injection, and builds JSON', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)', true), "'=SUM(A1:A2)")
  assert.equal(escapeCsvCell('Press, "Incline"', true), '"Press, ""Incline"""')
  assert.equal(escapeCsvCell('62.5', false), '62.5')

  const sessions: WorkoutSession[] = [
    {
      id: 's1',
      user_id: 'u1',
      log_date: '2026-12-21',
      day_name: 'Push Day',
      week_number: 2,
      created_at: '2026-12-21T10:00:00Z',
      syncState: 'pending',
      sets: [
        {
          id: 'st1',
          session_id: 's1',
          user_id: 'u1',
          exercise_name: 'Barbell Bench Press',
          set_number: 1,
          weight: 61.235,
          reps: 8,
          created_at: '2026-12-21T10:00:00Z',
        },
      ],
    },
  ]

  const csv = buildSessionsCsv(sessions)
  assert.ok(csv.includes('pending,Barbell Bench Press,1,61.235,kg,8'))
  const json = buildBackupJson([], sessions, 'kg')
  assert.equal(json.schema_version, 1)
  assert.equal(json.workout_sessions.length, 1)
})
