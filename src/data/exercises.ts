import type { ExerciseTemplate, MuscleGroup } from '../types/database'

/**
 * Compact tuple format to keep bundle crisp & readable:
 * [name, muscle_group, equipment, default_increment_kg, notes?, aliases?]
 */
type ExerciseTuple = [
  string,
  MuscleGroup,
  string,
  number,
  string?,
  string[]?,
]

const RAW_EXERCISES: ExerciseTuple[] = [
  // ===================== CHEST (26) =====================
  ['Barbell Bench Press', 'Chest', 'Barbell', 2.5, 'Retract scapulae, controlled lower to mid-sternum.', ['bb bench', 'flat bench', 'chest press']],
  ['Incline Barbell Bench Press', 'Chest', 'Barbell', 2.5, '30° bench, wrists stacked over elbows.', ['incline bb', 'upper chest']],
  ['Decline Barbell Bench Press', 'Chest', 'Barbell', 2.5, 'Lower under control to lower pec line.', ['decline bb']],
  ['Dumbbell Bench Press', 'Chest', 'Dumbbell', 2.5, 'Deep stretch, smooth arc toward midline.', ['flat db', 'db bench']],
  ['Incline Dumbbell Bench Press', 'Chest', 'Dumbbell', 2.5, '30° bench, elbows ~45° from torso.', ['incline db', 'incline db press']],
  ['Decline Dumbbell Bench Press', 'Chest', 'Dumbbell', 2.5, 'Controlled eccentric, squeeze lower pecs.', ['decline db']],
  ['Smith Machine Flat Bench Press', 'Chest', 'Smith Machine', 2.5, 'Align bar path with lower chest.', ['smith bench']],
  ['Smith Machine Incline Bench Press', 'Chest', 'Smith Machine', 2.5, '30° incline, steady pause on upper chest.', ['incline smith', 'smith incline']],
  ['Smith Machine Decline Bench Press', 'Chest', 'Smith Machine', 2.5, 'Controlled lowering, lock shoulders back.', ['decline smith']],
  ['Machine Chest Press', 'Chest', 'Machine', 2.5, 'Seat aligned with mid-chest, pause at stretch.', ['chest machine']],
  ['Incline Machine Chest Press', 'Chest', 'Machine', 2.5, 'Drive shoulders back into pad.', ['incline machine']],
  ['Decline Machine Chest Press', 'Chest', 'Machine', 2.5, 'Press smoothly without rolling shoulders.', ['decline machine']],
  ['Converging Machine Chest Press', 'Chest', 'Machine', 2.5, 'Full squeeze across sternum at peak.'],
  ['Plate-Loaded Iso-Lateral Chest Press', 'Chest', 'Machine', 2.5, 'Even drive through both arms.'],
  ['Pec Deck Fly', 'Chest', 'Machine', 2.5, '2s eccentric, stop just before shoulder roll.', ['pec fly', 'butterfly']],
  ['Seated Cable Chest Press', 'Chest', 'Cable', 2.5, 'Keep ribs down, elbows track naturally.'],
  ['Cable Chest Fly (Mid)', 'Chest', 'Cable', 1.25, 'Soft elbows, embrace hug pattern.', ['cable fly']],
  ['Cable Chest Fly (Low to High)', 'Chest', 'Cable', 1.25, 'Sweep upward to bias upper pecs.', ['low to high', 'upper fly']],
  ['Cable Chest Fly (High to Low)', 'Chest', 'Cable', 1.25, 'Drive hands down and across lower pecs.', ['high to low']],
  ['Single-Arm Cable Chest Fly', 'Chest', 'Cable', 1.25, 'Keep torso square, cross midline slightly.'],
  ['Flat Dumbbell Fly', 'Chest', 'Dumbbell', 1.25, 'Gentle elbow bend, controlled deep stretch.', ['db fly']],
  ['Incline Dumbbell Fly', 'Chest', 'Dumbbell', 1.25, 'Stretch upper chest smoothly without bouncing.'],
  ['Weighted Dips (Chest)', 'Chest', 'Bodyweight', 2.5, 'Forward torso lean, comfortable deep range.', ['chest dips', 'dips']],
  ['Push-Ups', 'Chest', 'Bodyweight', 1.25, 'Body straight line, full protraction at top.', ['pushup', 'push up']],
  ['Deficit Push-Ups', 'Chest', 'Bodyweight', 1.25, 'Use parallettes/plates for extra pec stretch.'],
  ['Banded Push-Ups', 'Chest', 'Band', 1.25, 'Explode through lockout against band tension.'],
  ['Landmine Chest Press', 'Chest', 'Specialty', 2.5, 'Stand tall, press diagonally forward.'],
  ['Svend Press', 'Chest', 'Specialty', 1.25, 'Crush plates together throughout movement.'],

  // ===================== LATS / BACK WIDTH (22) =====================
  ['Weighted Pull-Ups', 'Lats', 'Bodyweight', 1.25, 'Full hang, drive elbows toward hips.', ['pullup', 'pull up', 'weighted pullup']],
  ['Pull-Ups (Bodyweight)', 'Lats', 'Bodyweight', 1.25, 'Chest to bar intent, zero kipping.'],
  ['Chin-Ups', 'Lats', 'Bodyweight', 1.25, 'Underhand shoulder-width grip, full extension.', ['chinup', 'chin up']],
  ['Neutral-Grip Pull-Ups', 'Lats', 'Bodyweight', 1.25, 'Elbows tuck closely along torso.'],
  ['Assisted Pull-Ups', 'Lats', 'Machine', 2.5, 'Control every descent back to full stretch.'],
  ['Wide-Grip Lat Pulldown', 'Lats', 'Cable', 2.5, 'Pull to upper chest, chest tall.', ['lat pd', 'lat pulldown', 'pulldown']],
  ['Neutral-Grip Lat Pulldown', 'Lats', 'Cable', 2.5, 'Elbows drive straight down.', ['close grip pulldown', 'v bar pulldown']],
  ['Underhand Lat Pulldown', 'Lats', 'Cable', 2.5, 'Supinated grip, focus on lower lat squeeze.', ['reverse grip pulldown']],
  ['Single-Arm Cable Lat Pulldown', 'Lats', 'Cable', 1.25, 'Line up arm with lat fibers, full stretch.', ['one arm pulldown', 'single arm pd']],
  ['Half-Kneeling Cable Pulldown', 'Lats', 'Cable', 1.25, 'Minimal sway, pure vertical lat pull.'],
  ['Straight-Arm Cable Pullover', 'Lats', 'Cable', 1.25, 'Soft elbows, sweep bar to thighs.', ['cable pullover', 'lat pullover']],
  ['Rope Straight-Arm Pulldown', 'Lats', 'Cable', 1.25, 'Open rope past hips at bottom.'],
  ['Dumbbell Pullover', 'Lats', 'Dumbbell', 2.5, 'Keep ribs tucked, deep overhead stretch.', ['db pullover']],
  ['Machine Pullover', 'Lats', 'Machine', 2.5, 'Drive elbows into pads smoothly.'],
  ['Plate-Loaded Iso-Lateral Pulldown', 'Lats', 'Machine', 2.5, 'Full overhead stretch, squeeze lats low.'],
  ['Iliac Cable Lat Row', 'Lats', 'Cable', 1.25, 'Pull elbow tight to hip pocket.', ['iliac row', 'lat row']],
  ['Single-Arm Dumbbell Lat Row', 'Lats', 'Dumbbell', 2.5, 'Sweep weight back in an arc toward hip.'],
  ['Meadows Row', 'Lats', 'Specialty', 2.5, 'Staggered stance, drive elbow high and back.'],
  ['Band-Assisted Pull-Ups', 'Lats', 'Band', 1.25, 'Full range with controlled eccentric.'],
  ['Banded Lat Pulldown', 'Lats', 'Band', 1.25, 'Pause 1s at chest contraction.'],
  ['Rack Chins', 'Lats', 'Bodyweight', 2.5, 'Feet elevated, pure vertical lat tension.'],
  ['Chest-Supported Lat Row (Low)', 'Lats', 'Machine', 2.5, 'Elbows stay tucked tight against sides.'],

  // ===================== MID-BACK / THICKNESS (24) =====================
  ['Barbell Bent-Over Row', 'Mid-Back', 'Barbell', 2.5, '45° torso, pull to lower ribcage.', ['bb row', 'bent over row', 'barbell row']],
  ['Pendlay Row', 'Mid-Back', 'Barbell', 2.5, 'Dead stop on floor each rep, explosive pull.'],
  ['Yates Row (Underhand)', 'Mid-Back', 'Barbell', 2.5, 'Slightly more upright torso, squeeze mid-back.'],
  ['T-Bar Row (Barbell/Landmine)', 'Mid-Back', 'Specialty', 2.5, 'Brace core, neutral grip for thick pull.', ['tbar row', 't bar']],
  ['Chest-Supported T-Bar Row', 'Mid-Back', 'Machine', 2.5, 'Let scapulae protract, pause hard at peak.', ['chest supported row', 'cs tbar']],
  ['Chest-Supported Dumbbell Row', 'Mid-Back', 'Dumbbell', 2.5, '30–45° incline bench, zero lower-back cheat.', ['incline db row']],
  ['Single-Arm Dumbbell Row', 'Mid-Back', 'Dumbbell', 2.5, 'Brace free hand, flat spine, smooth stretch.', ['db row', 'one arm row']],
  ['Seated Cable Row (Neutral Grip)', 'Mid-Back', 'Cable', 2.5, 'Steady torso, pause 1s at sternum.', ['cable row', 'seated row']],
  ['Seated Cable Row (Wide Grip)', 'Mid-Back', 'Cable', 2.5, 'Flare elbows out to hit rhomboids & rear delts.'],
  ['Single-Arm Seated Cable Row', 'Mid-Back', 'Cable', 1.25, 'Controlled rotation and full reach.'],
  ['Machine High Row', 'Mid-Back', 'Machine', 2.5, 'Drive elbows wide to load upper back.'],
  ['Machine Mid Row (Plate-Loaded)', 'Mid-Back', 'Machine', 2.5, 'Keep chest glued to pad, full protraction.'],
  ['Seal Row (Barbell)', 'Mid-Back', 'Barbell', 2.5, 'Strict chest-supported pull from bench.'],
  ['Seal Row (Dumbbell)', 'Mid-Back', 'Dumbbell', 2.5, 'Pause briefly at top squeeze.'],
  ['Smith Machine Bent-Over Row', 'Mid-Back', 'Smith Machine', 2.5, 'Stable vertical path, pure back isolation.', ['smith row']],
  ['Inverted Row', 'Mid-Back', 'Bodyweight', 1.25, 'Squeeze shoulder blades around bar.'],
  ['Kettlebell Gorilla Row', 'Mid-Back', 'Kettlebell', 2.5, 'Alternating hinge rows from floor.'],
  ['Dual Kettlebell Bent-Over Row', 'Mid-Back', 'Kettlebell', 2.5, 'Neutral grip, tight core brace.'],
  ['Cable Face Pulls', 'Mid-Back', 'Cable', 1.25, 'Lead with thumbs back, pause in rotation.', ['face pull', 'facepulls']],
  ['Banded Pull-Aparts', 'Mid-Back', 'Band', 1.25, 'Keep shoulders down, crisp rear squeeze.'],
  ['Renegade Row', 'Mid-Back', 'Dumbbell', 1.25, 'Resist hip rotation while rowing.'],
  ['Kroc Row', 'Mid-Back', 'Dumbbell', 2.5, 'High-rep controlled powerful dumbbell rows.'],
  ['Helms Row', 'Mid-Back', 'Dumbbell', 2.5, 'Hinge torso parallel, pause at ribcage.'],
  ['Prone Y-T-W Raise', 'Mid-Back', 'Dumbbell', 1.25, 'Light weight, precision scapular control.'],

  // ===================== FRONT DELTS (16) =====================
  ['Overhead Barbell Press', 'Front Delts', 'Barbell', 2.5, 'Squeeze glutes, press bar over mid-foot.', ['ohp', 'bb ohp', 'military press', 'shoulder press']],
  ['Seated Barbell Overhead Press', 'Front Delts', 'Barbell', 2.5, 'Keep ribs down, control down to chin.'],
  ['Seated Dumbbell Shoulder Press', 'Front Delts', 'Dumbbell', 2.5, '75° bench, elbows in scapular plane.', ['db ohp', 'db shoulder press', 'seated db press']],
  ['Standing Dumbbell Shoulder Press', 'Front Delts', 'Dumbbell', 2.5, 'Brace core tightly without arching back.'],
  ['Arnold Press', 'Front Delts', 'Dumbbell', 1.25, 'Smooth rotation without rushing bottom.'],
  ['Machine Shoulder Press', 'Front Delts', 'Machine', 2.5, 'Lower smoothly to ear level.', ['shoulder machine']],
  ['Plate-Loaded Iso Shoulder Press', 'Front Delts', 'Machine', 2.5, 'Even tempo through full lockout.'],
  ['Smith Machine Overhead Press', 'Front Delts', 'Smith Machine', 2.5, 'Bench ~75°, smooth lower to nose/chin.', ['smith ohp', 'smith press']],
  ['Landmine Shoulder Press', 'Front Delts', 'Specialty', 2.5, 'Joint-friendly diagonal pressing path.'],
  ['Push Press', 'Front Delts', 'Barbell', 2.5, 'Crisp shallow dip-drive into lockout.'],
  ['Z-Press', 'Front Delts', 'Barbell', 2.5, 'Seated on floor, pure torso & delt stability.'],
  ['Dumbbell Front Raise', 'Front Delts', 'Dumbbell', 1.25, 'Raise to eye height without swinging.'],
  ['Cable Front Raise', 'Front Delts', 'Cable', 1.25, 'Constant tension across front delt.'],
  ['Plate Front Raise', 'Front Delts', 'Specialty', 1.25, 'Smooth raise, pause at shoulder line.'],
  ['Pike Push-Ups', 'Front Delts', 'Bodyweight', 1.25, 'Hips high, lower head in tripod pattern.'],
  ['Kettlebell Overhead Press', 'Front Delts', 'Kettlebell', 2, 'Tuck elbow vertically, wrist straight.', ['kb press']],

  // ===================== SIDE DELTS (16) =====================
  ['Dumbbell Lateral Raise', 'Side Delts', 'Dumbbell', 1.25, 'Slight forward lean, sweep in scapular plane.', ['db lat raise', 'lateral raise', 'side raise']],
  ['Cable Lateral Raise', 'Side Delts', 'Cable', 1.25, 'Pulley at wrist height, steady tension.', ['cable lat raise', 'single arm lateral']],
  ['Cuff Cable Lateral Raise', 'Side Delts', 'Cable', 1.25, 'Use wrist cuff to take grip out of movement.'],
  ['Behind-the-Back Cable Lateral Raise', 'Side Delts', 'Cable', 1.25, 'Awesome lengthened side-delt stretch.'],
  ['Machine Lateral Raise', 'Side Delts', 'Machine', 2.5, 'Drive with elbows, not hands.', ['lat raise machine']],
  ['Incline Bench Lateral Raise', 'Side Delts', 'Dumbbell', 1.25, 'Chest supported to eliminate body english.'],
  ['Egyptian Lateral Raise', 'Side Delts', 'Cable', 1.25, 'Lean away from upright for deeper stretch.'],
  ['Seated Dumbbell Lateral Raise', 'Side Delts', 'Dumbbell', 1.25, 'Zero momentum, pause gently at top.'],
  ['Lu Raise (Full-Range Lateral)', 'Side Delts', 'Dumbbell', 1.25, 'Light load sweeping overhead with control.'],
  ['Upright Row (Cable)', 'Side Delts', 'Cable', 1.25, 'Wide rope grip, elbows lead comfortably.'],
  ['Upright Row (Barbell)', 'Side Delts', 'Barbell', 2.5, 'Shoulder-width grip, pull to lower chest.'],
  ['Upright Row (Dumbbell)', 'Side Delts', 'Dumbbell', 1.25, 'Keep wrists neutral, stop at chest height.'],
  ['Smith Machine Upright Row', 'Side Delts', 'Smith Machine', 2.5, 'Controlled line close to torso.'],
  ['Banded Lateral Raise', 'Side Delts', 'Band', 1.25, 'Constant peak tension at shoulder height.'],
  ['Kettlebell Lateral Raise', 'Side Delts', 'Kettlebell', 1, 'Light control, avoid shrugging traps.'],
  ['Y-Raise (Cable)', 'Side Delts', 'Cable', 1.25, 'Sweep upward at 30° angle smoothly.'],

  // ===================== REAR DELTS (14) =====================
  ['Reverse Pec Deck', 'Rear Delts', 'Machine', 2.5, 'Push walls away with backs of hands.', ['rear delt machine', 'reverse fly machine']],
  ['Rear Delt Cable Fly', 'Rear Delts', 'Cable', 1.25, 'Cross cables high, sweep wide without pinching.', ['cable reverse fly']],
  ['Single-Arm Cable Rear Delt Fly', 'Rear Delts', 'Cable', 1.25, 'Line arm cleanly along posterior fibers.'],
  ['Bent-Over Dumbbell Reverse Fly', 'Rear Delts', 'Dumbbell', 1.25, 'Soft elbows, zero neck tension.', ['db reverse fly', 'rear delt raise']],
  ['Incline Chest-Supported Rear Delt Fly', 'Rear Delts', 'Dumbbell', 1.25, 'Lock chest on bench for strict isolation.'],
  ['Cross-Body Cable Rear Delt Row', 'Rear Delts', 'Cable', 1.25, 'Drive elbow wide at ~60° angle.'],
  ['Barbell Rear Delt Row', 'Rear Delts', 'Barbell', 2.5, 'Wide grip pulling high toward upper chest.'],
  ['Smith Machine Rear Delt Row', 'Rear Delts', 'Smith Machine', 2.5, 'Slow eccentric, squeeze back of shoulder.'],
  ['Rear Delt Face Pull (High)', 'Rear Delts', 'Cable', 1.25, 'Pull to forehead height, flare elbows.'],
  ['Ring Rear Delt Fly', 'Rear Delts', 'Bodyweight', 1.25, 'Maintain hollow body tension throughout.'],
  ['Banded Rear Delt Fly', 'Rear Delts', 'Band', 1.25, 'Smooth outward sweep with pause.'],
  ['Prone Cable Rear Delt Extension', 'Rear Delts', 'Cable', 1.25, 'Keep shoulder blade quiet, extend back.'],
  ['Seated Rear Delt Cable Sweep', 'Rear Delts', 'Cable', 1.25, 'Neutral torso, control return fully.'],
  ['Dumbbell High-Elbow Reverse Row', 'Rear Delts', 'Dumbbell', 1.25, 'Flare elbows straight out to sides.'],

  // ===================== BICEPS (22) =====================
  ['Standing Barbell Curl', 'Biceps', 'Barbell', 1.25, 'Pin elbows to ribs, smooth 2s lower.', ['bb curl', 'barbell curl']],
  ['EZ-Bar Curl', 'Biceps', 'Barbell', 1.25, 'Wrist-friendly angled grip, steady reps.', ['ez curl']],
  ['EZ-Bar Preacher Curl', 'Biceps', 'Barbell', 1.25, 'Full controlled extension, no elbow snap.', ['preacher curl']],
  ['Dumbbell Alternating Curl', 'Biceps', 'Dumbbell', 1.25, 'Supinate palm firmly through mid-range.', ['db curl', 'bicep curl']],
  ['Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 1.25, '45° bench, elbows pinned behind torso.', ['incline curl', 'incline db curl']],
  ['Dumbbell Hammer Curl', 'Biceps', 'Dumbbell', 1.25, 'Neutral wrist for brachialis & forearms.', ['hammer curl']],
  ['Cross-Body Hammer Curl', 'Biceps', 'Dumbbell', 1.25, 'Arc dumbbell gently across torso.'],
  ['Concentration Curl', 'Biceps', 'Dumbbell', 1.25, 'Brace elbow on inner thigh for strict peak.'],
  ['Spider Curl (Dumbbell)', 'Biceps', 'Dumbbell', 1.25, 'Chest on incline bench, arms hang vertical.'],
  ['Spider Curl (EZ-Bar)', 'Biceps', 'Barbell', 1.25, 'Strong shortened-range contraction.'],
  ['Zottman Curl', 'Biceps', 'Dumbbell', 1.25, 'Curl supinated, lower pronated slowly.'],
  ['Bayesian Cable Curl', 'Biceps', 'Cable', 1.25, 'Step ahead of pulley for lengthened tension.', ['bayesian curl']],
  ['Single-Arm Cable Curl', 'Biceps', 'Cable', 1.25, 'Keep elbow steady alongside hip.'],
  ['Cable Straight-Bar Curl', 'Biceps', 'Cable', 1.25, 'Constant smooth resistance top to bottom.', ['cable curl']],
  ['Cable Rope Hammer Curl', 'Biceps', 'Cable', 1.25, 'Keep thumbs tall, pause at top.'],
  ['High-Pulley Double Biceps Curl', 'Biceps', 'Cable', 1.25, 'Squeeze curls toward ears without dropping elbows.'],
  ['Machine Preacher Curl', 'Biceps', 'Machine', 1.25, 'Keep triceps glued evenly to pad.', ['preacher machine']],
  ['Seated Machine Bicep Curl', 'Biceps', 'Machine', 1.25, 'Slow eccentric, zero shoulder shrug.'],
  ['Drag Curl (Barbell)', 'Biceps', 'Barbell', 1.25, 'Drag bar vertically hugging torso.'],
  ['Waiter Curl', 'Biceps', 'Dumbbell', 1.25, 'Hold single dumbbell palms-up beneath top plate.'],
  ['Banded Bicep Curl', 'Biceps', 'Band', 1.25, 'Peak squeeze at top of range.'],
  ['Reverse EZ-Bar Curl', 'Biceps', 'Barbell', 1.25, 'Pronated grip targeting brachioradialis.'],

  // ===================== TRICEPS (20) =====================
  ['Cable Rope Pushdown', 'Triceps', 'Cable', 1.25, 'Lock elbows at sides, spread rope at lockout.', ['rope pushdown', 'tricep pushdown']],
  ['Cable V-Bar Pushdown', 'Triceps', 'Cable', 1.25, 'Drive bar straight down, steady shoulders.', ['v bar pushdown']],
  ['Cable Straight-Bar Pushdown', 'Triceps', 'Cable', 1.25, 'Full lockout without leaning excessively.'],
  ['Single-Arm Cable Pushdown', 'Triceps', 'Cable', 1.25, 'Align forearm directly with humerus.'],
  ['Overhead Cable Triceps Extension', 'Triceps', 'Cable', 1.25, 'Deep long-head stretch behind head.', ['overhead tricep', 'katana extension']],
  ['Katana Cable Extension', 'Triceps', 'Cable', 1.25, 'Cross dual cables smoothly overhead.'],
  ['EZ-Bar Skull Crusher', 'Triceps', 'Barbell', 1.25, 'Lower slightly behind crown for stretch.', ['skull crusher', 'lying tricep extension']],
  ['Dumbbell Skull Crusher', 'Triceps', 'Dumbbell', 1.25, 'Neutral grip, controlled bend at elbow.'],
  ['Incline EZ-Bar Triceps Extension', 'Triceps', 'Barbell', 1.25, 'Greater stretch on long head.'],
  ['Seated Overhead Dumbbell Extension', 'Triceps', 'Dumbbell', 2.5, 'Keep elbows tucked cleanly toward ears.'],
  ['Single-Arm Overhead Dumbbell Extension', 'Triceps', 'Dumbbell', 1.25, 'Slow deep lowering, steady shoulder.'],
  ['Close-Grip Barbell Bench Press', 'Triceps', 'Barbell', 2.5, 'Hands shoulder-width, elbows tucked in.', ['cgbp', 'close grip bench']],
  ['JM Press', 'Triceps', 'Barbell', 2.5, 'Hybrid press-extension path under control.'],
  ['Smith Machine Close-Grip Press', 'Triceps', 'Smith Machine', 2.5, 'Heavy tricep overload with stable path.'],
  ['Weighted Dips (Triceps)', 'Triceps', 'Bodyweight', 2.5, 'Upright torso to bias triceps cleanly.', ['tricep dips']],
  ['Bench Dips', 'Triceps', 'Bodyweight', 1.25, 'Controlled range respecting shoulder comfort.'],
  ['Cable Triceps Kickback', 'Triceps', 'Cable', 1.25, 'Elbow pinned parallel to floor, squeeze lockout.'],
  ['Dumbbell Triceps Kickback', 'Triceps', 'Dumbbell', 1.25, 'Pause 1s at horizontal extension.'],
  ['Machine Triceps Dip / Extension', 'Triceps', 'Machine', 2.5, 'Keep shoulders down away from ears.'],
  ['Diamond Push-Ups', 'Triceps', 'Bodyweight', 1.25, 'Hands close under sternum, crisp lockout.'],

  // ===================== FOREARMS (12) =====================
  ['Barbell Wrist Curl', 'Forearms', 'Barbell', 1.25, 'Let bar roll to fingers, curl smoothly.', ['wrist curl']],
  ['Dumbbell Wrist Curl', 'Forearms', 'Dumbbell', 1.25, 'Forearms supported flat on bench/thighs.'],
  ['Reverse Dumbbell Wrist Curl', 'Forearms', 'Dumbbell', 1.25, 'Extend backs of hands upward slowly.'],
  ['Cable Wrist Curl', 'Forearms', 'Cable', 1.25, 'Smooth continuous flexor tension.'],
  ['Behind-the-Back Barbell Wrist Curl', 'Forearms', 'Barbell', 1.25, 'Stand tall, curl bar behind glutes.'],
  ['Reverse Barbell Curl', 'Forearms', 'Barbell', 1.25, 'Overhand grip, elbows pinned tight.'],
  ['Farmer Carry', 'Forearms', 'Dumbbell', 5, 'Tall posture, crush handles evenly.', ['farmers walk', 'farmer walk']],
  ['Kettlebell Farmer Carry', 'Forearms', 'Kettlebell', 4, 'Steady braced walk, packed shoulders.'],
  ['Dead Hang', 'Forearms', 'Bodyweight', 1.25, 'Relax shoulders slightly, build grip endurance.'],
  ['Plate Pinch Hold', 'Forearms', 'Specialty', 1.25, 'Hold smooth sides together for time.'],
  ['Wrist Roller', 'Forearms', 'Specialty', 1.25, 'Roll slowly up and back down with control.'],
  ['Towel Pull-Ups', 'Forearms', 'Bodyweight', 1.25, 'Intense crushing grip progression.'],

  // ===================== QUADS (24) =====================
  ['Barbell Back Squat', 'Quads', 'Barbell', 5, 'Brace 360°, sit between hips, knees track toes.', ['squat', 'bb squat', 'back squat']],
  ['High-Bar Back Squat', 'Quads', 'Barbell', 5, 'Upright torso for maximum knee flexion.'],
  ['Front Squat', 'Quads', 'Barbell', 5, 'Elbows high, stay tall through entire drive.'],
  ['Pause Barbell Squat', 'Quads', 'Barbell', 5, '2s dead-still pause at bottom without bounce.'],
  ['Hack Squat', 'Quads', 'Machine', 5, 'Low feet for deep quad stretch, hips pinned.', ['hack']],
  ['Pendulum Squat', 'Quads', 'Machine', 5, 'Control bottom stretch smoothly.'],
  ['V-Squat Machine', 'Quads', 'Machine', 5, 'Brace tight, drive evenly through mid-foot.'],
  ['45° Leg Press', 'Quads', 'Machine', 5, 'Full depth without lower back lifting off pad.', ['leg press']],
  ['Horizontal Machine Leg Press', 'Quads', 'Machine', 5, 'Low foot placement, steady knees.'],
  ['Single-Leg Press', 'Quads', 'Machine', 2.5, 'Correct left/right imbalances smoothly.'],
  ['Smith Machine Squat', 'Quads', 'Smith Machine', 5, 'Feet slightly forward for upright quad bias.', ['smith squat']],
  ['Seated Leg Extension', 'Quads', 'Machine', 2.5, 'Align knee with pivot, 2s slow eccentric.', ['leg extension', 'quad extension']],
  ['Single-Leg Extension', 'Quads', 'Machine', 1.25, 'Pause 1s at peak contraction.'],
  ['Bulgarian Split Squat', 'Quads', 'Dumbbell', 2.5, 'Upright torso, slow front-leg descent.', ['bss', 'bulgarian']],
  ['Smith Machine Bulgarian Split Squat', 'Quads', 'Smith Machine', 2.5, 'Added stability lets you push quads close to failure.'],
  ['Walking Dumbbell Lunges', 'Quads', 'Dumbbell', 2.5, 'Long controlled stride, kiss back knee gently.', ['lunges', 'walking lunges']],
  ['Reverse Dumbbell Lunges', 'Quads', 'Dumbbell', 2.5, 'Joint-friendly step-back with tall chest.'],
  ['Goblet Squat', 'Quads', 'Dumbbell', 2.5, 'Hold tight to chest, heels elevated optional.'],
  ['Kettlebell Goblet Squat', 'Quads', 'Kettlebell', 2, 'Great warm-up or high-rep quad burn.'],
  ['Sissy Squat (Bodyweight/Machine)', 'Quads', 'Bodyweight', 1.25, 'Keep hips straight, massive rectus femoris stretch.'],
  ['Step-Ups (Dumbbell)', 'Quads', 'Dumbbell', 2.5, 'Drive exclusively off top foot, minimal push off.'],
  ['Heel-Elevated Cyclist Squat', 'Quads', 'Barbell', 2.5, 'Narrow stance, deep knee travel over toes.'],
  ['Belt Squat', 'Quads', 'Specialty', 5, 'Zero spinal loading, pure quad output.'],
  ['Spanish Squat (Band)', 'Quads', 'Band', 1.25, 'Anchor band behind knees, sit straight back.'],

  // ===================== HAMSTRINGS (18) =====================
  ['Romanian Deadlift (Barbell)', 'Hamstrings', 'Barbell', 5, 'Push hips straight back, bar hugs thighs.', ['rdl', 'bb rdl', 'romanian deadlift']],
  ['Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 2.5, 'Soft knees, stretch hamstrings until hips stop moving.', ['db rdl']],
  ['Single-Leg Dumbbell RDL', 'Hamstrings', 'Dumbbell', 1.25, 'Level hips, feel deep unilateral stretch.'],
  ['Smith Machine RDL', 'Hamstrings', 'Smith Machine', 5, 'Locked path for effortless hamstring tension.', ['smith rdl']],
  ['Stiff-Legged Deadlift', 'Hamstrings', 'Barbell', 5, 'Slightly straighter legs, hinge from floor.'],
  ['Seated Leg Curl', 'Hamstrings', 'Machine', 2.5, 'Lock thigh pad down firmly, full extension stretch.', ['leg curl', 'seated curl']],
  ['Lying Leg Curl', 'Hamstrings', 'Machine', 2.5, 'Keep hips pressed flat into pad throughout.'],
  ['Standing Single-Leg Curl', 'Hamstrings', 'Machine', 1.25, 'Slow eccentric, isolate each side evenly.'],
  ['Nordic Hamstring Curl', 'Hamstrings', 'Bodyweight', 1.25, 'Control lowering as far as possible.'],
  ['Glute-Ham Raise (GHR)', 'Hamstrings', 'Bodyweight', 1.25, 'Neutral spine, flex knees explosively.'],
  ['Good Mornings (Barbell)', 'Hamstrings', 'Barbell', 2.5, 'Tight upper back, slow hinge to deep stretch.'],
  ['Good Mornings (Smith Machine)', 'Hamstrings', 'Smith Machine', 2.5, 'Easy balance, steady hamstring load.'],
  ['Cable Pull-Through', 'Hamstrings', 'Cable', 2.5, 'Step ahead, push hips back behind ankles.'],
  ['Dumbbell Leg Curl', 'Hamstrings', 'Dumbbell', 1.25, 'Pin dumbbell securely between feet on flat bench.'],
  ['Swiss Ball Hamstring Curl', 'Hamstrings', 'Bodyweight', 1.25, 'Keep hips high while pulling heels in.'],
  ['Slider Hamstring Curl', 'Hamstrings', 'Bodyweight', 1.25, 'Maintain bridge tension while controlling out.'],
  ['Banded Good Morning', 'Hamstrings', 'Band', 1.25, 'Snap hips cleanly without hyperextending.'],
  ['Kettlebell Swing', 'Hamstrings', 'Kettlebell', 4, 'Explosive hip hinge, float bell naturally.', ['kb swing']],

  // ===================== GLUTES (18) =====================
  ['Barbell Hip Thrust', 'Glutes', 'Barbell', 5, 'Chin tucked, pause 1s at full hip extension.', ['hip thrust', 'bb hip thrust']],
  ['Smith Machine Hip Thrust', 'Glutes', 'Smith Machine', 5, 'Quick setup, smooth lockout squeeze.'],
  ['Machine Hip Thrust', 'Glutes', 'Machine', 5, 'Keep ribs stacked, avoid lower back arch.'],
  ['Dumbbell Hip Thrust', 'Glutes', 'Dumbbell', 2.5, 'Place pad/towel under dumbbell on hips.'],
  ['Single-Leg Hip Thrust', 'Glutes', 'Bodyweight', 1.25, 'Level pelvis, full glute lockout.'],
  ['Kas Glute Bridge', 'Glutes', 'Barbell', 5, 'Shortened range focusing purely on peak glute.'],
  ['Glute Bridge (Barbell)', 'Glutes', 'Barbell', 5, 'Upper back flat on floor, pause at top.'],
  ['Glute-Biased Bulgarian Split Squat', 'Glutes', 'Dumbbell', 2.5, 'Slight forward lean, deeper hip flexion.'],
  ['Glute-Biased 45° Back Extension', 'Glutes', 'Bodyweight', 2.5, 'Round upper back slightly, squeeze glutes up.'],
  ['Cable Glute Kickback', 'Glutes', 'Cable', 1.25, 'Stabilize hips, sweep leg slightly outward.', ['kickback', 'glute kickback']],
  ['Deficit Reverse Lunge', 'Glutes', 'Dumbbell', 2.5, 'Step off plate for extra hip stretch.'],
  ['Curtsy Lunge', 'Glutes', 'Dumbbell', 2.5, 'Controlled diagonal step, protect front knee.'],
  ['Sumo Barbell Deadlift', 'Glutes', 'Barbell', 5, 'Wide stance, spread floor with feet.'],
  ['Sumo Dumbbell Squat', 'Glutes', 'Dumbbell', 2.5, 'Toes out 30°, deep upright sit.'],
  ['Frog Pumps', 'Glutes', 'Bodyweight', 1.25, 'Soles together, crisp high-rep squeeze.'],
  ['Banded Glute Bridge', 'Glutes', 'Band', 1.25, 'Push knees lightly outward against band.'],
  ['Step-Up (Glute Focus)', 'Glutes', 'Dumbbell', 2.5, 'Hinge slightly forward over leading foot.'],
  ['Cable Step-Back Lunge', 'Glutes', 'Cable', 2.5, 'Continuous horizontal pull on lead hip.'],

  // ===================== CALVES (12) =====================
  ['Standing Calf Raise (Machine)', 'Calves', 'Machine', 2.5, '2s pause in deep bottom stretch, full peak.', ['calf raise', 'standing calf']],
  ['Seated Calf Raise', 'Calves', 'Machine', 2.5, 'Biases soleus; eliminate bounce at bottom.'],
  ['Leg Press Calf Raise', 'Calves', 'Machine', 5, 'Straight knees, slow controlled ankle flex.'],
  ['Smith Machine Standing Calf Raise', 'Calves', 'Smith Machine', 2.5, 'Stand on step plate for full stretch.'],
  ['Donkey Calf Raise', 'Calves', 'Machine', 2.5, 'Deepest gastrocnemius stretch angle.'],
  ['Single-Leg Dumbbell Calf Raise', 'Calves', 'Dumbbell', 1.25, 'Hold wall/rack lightly for balance.'],
  ['Single-Leg Bodyweight Calf Raise', 'Calves', 'Bodyweight', 1.25, 'Slow 3s lowering phase.'],
  ['Tibialis Raise', 'Calves', 'Bodyweight', 1.25, 'Heels forward against wall, pull toes high.'],
  ['Seated Barbell Calf Raise', 'Calves', 'Barbell', 2.5, 'Pad across knees, steady reps.'],
  ['Cable Calf Raise', 'Calves', 'Cable', 2.5, 'Smooth constant tension on ankle plantarflexion.'],
  ['Deficit Calf Raise', 'Calves', 'Dumbbell', 2.5, 'Extra range of motion off riser block.'],
  ['Bent-Knee Calf Raise', 'Calves', 'Bodyweight', 1.25, 'Great home-friendly soleus work.'],

  // ===================== CORE / ABS (20) =====================
  ['Cable Rope Crunch', 'Core', 'Cable', 2.5, 'Round spine bringing ribs to pelvis, hips locked.', ['cable crunch', 'ab crunch']],
  ['Hanging Leg Raise', 'Core', 'Bodyweight', 1.25, 'Posterior pelvic tilt at top, no swinging.', ['leg raise', 'hlr']],
  ['Hanging Knee Raise', 'Core', 'Bodyweight', 1.25, 'Curl hips gently toward ribs.'],
  ['Captain’s Chair Leg Raise', 'Core', 'Machine', 1.25, 'Glue lower back into pad as legs rise.'],
  ['Decline Weighted Crunch', 'Core', 'Bodyweight', 2.5, 'Hold plate at chest, curl vertebrae slowly.'],
  ['Machine Ab Crunch', 'Core', 'Machine', 2.5, 'Exhale fully through bottom squeeze.', ['ab machine']],
  ['Ab Wheel Rollout', 'Core', 'Bodyweight', 1.25, 'Brace glutes & keep lumbar neutral.', ['ab wheel']],
  ['Plank', 'Core', 'Bodyweight', 1.25, 'Pull elbows toward toes quietly for full tension.'],
  ['Weighted Plank', 'Core', 'Bodyweight', 2.5, 'Keep straight head-to-heel line.'],
  ['Side Plank', 'Core', 'Bodyweight', 1.25, 'Stack hips squarely, resist sagging.'],
  ['Cable Pallof Press', 'Core', 'Cable', 1.25, 'Resist rotation smoothly at arm’s length.', ['pallof']],
  ['Cable Woodchop (High to Low)', 'Core', 'Cable', 1.25, 'Rotate ribcage over stable hips.'],
  ['Cable Woodchop (Low to High)', 'Core', 'Cable', 1.25, 'Controlled diagonal oblique drive.'],
  ['Russian Twist (Weighted)', 'Core', 'Specialty', 1.25, 'Rotate torso deliberately, heels steady.'],
  ['Reverse Crunch', 'Core', 'Bodyweight', 1.25, 'Lift tailbone cleanly off bench/mat.'],
  ['Dead Bug', 'Core', 'Bodyweight', 1.25, 'Glue low back flat into floor during reach.'],
  ['Hollow Body Hold', 'Core', 'Bodyweight', 1.25, 'Ribs tucked down, toes pointed.'],
  ['Suitcase Carry', 'Core', 'Dumbbell', 2.5, 'Walk tall resisting side bend.'],
  ['Dragon Flag', 'Core', 'Bodyweight', 1.25, 'Slow rigid descent from shoulder blades.'],
  ['Banded Pallof Hold', 'Core', 'Band', 1.25, 'Steady anti-rotation core brace.'],

  // ===================== TRAPS (12) =====================
  ['Barbell Shrug', 'Traps', 'Barbell', 5, 'Pause 1s at top, zero rolling shoulders.', ['bb shrug', 'shrugs']],
  ['Dumbbell Shrug', 'Traps', 'Dumbbell', 2.5, 'Lean slightly forward to align upper trap fibers.', ['db shrug']],
  ['Smith Machine Shrug', 'Traps', 'Smith Machine', 5, 'Strict vertical path, heavy overload.'],
  ['Behind-the-Back Barbell Shrug', 'Traps', 'Barbell', 5, 'Great retraction bias on upper/mid traps.'],
  ['Trap Bar Shrug', 'Traps', 'Specialty', 5, 'Neutral grip straight at sides.', ['hex bar shrug']],
  ['Cable Shrug', 'Traps', 'Cable', 2.5, 'Constant stretch and pause at peak.'],
  ['Incline Dumbbell Shrug', 'Traps', 'Dumbbell', 2.5, 'Chest supported for mid-trap retraction.'],
  ['Kelso Shrug', 'Traps', 'Barbell', 2.5, 'Bench-supported scapular retraction focus.'],
  ['Rack Pull', 'Traps', 'Barbell', 5, 'Pull from knee height, lock traps hard.'],
  ['Kettlebell Shrug', 'Traps', 'Kettlebell', 4, 'Steady upright squeeze.'],
  ['Power Shrug', 'Traps', 'Barbell', 5, 'Controlled hip drive into crisp shrug.'],
  ['Banded Shrug', 'Traps', 'Band', 2.5, 'Hold peak squeeze for 2s.'],

  // ===================== ADDUCTORS & ABDUCTORS (14) =====================
  ['Hip Adduction Machine', 'Adductors', 'Machine', 2.5, 'Full stretch outward, squeeze smoothly together.', ['adductor machine', 'inner thigh']],
  ['Cable Hip Adduction', 'Adductors', 'Cable', 1.25, 'Ankle cuff, pull across midline slowly.'],
  ['Copenhagen Plank', 'Adductors', 'Bodyweight', 1.25, 'Top leg on bench, crisp isometric hold.'],
  ['Side-Lying Adductor Raise', 'Adductors', 'Bodyweight', 1.25, 'Lift bottom leg cleanly for inner-thigh work.'],
  ['Banded Adduction', 'Adductors', 'Band', 1.25, 'Controlled return without snapping band.'],
  ['Wide-Stance Adductor Squat', 'Adductors', 'Dumbbell', 2.5, 'Drive knees out and push evenly up.'],
  ['Lateral Band Walk', 'Abductors', 'Band', 1.25, 'Stay low, keep toes pointed straight ahead.'],
  ['Hip Abduction Machine', 'Abductors', 'Machine', 2.5, 'Control inward return, slight lean optional.', ['abductor machine', 'outer thigh']],
  ['Seated Lean-Forward Abduction', 'Abductors', 'Machine', 2.5, 'Biases upper glute fibers cleanly.'],
  ['Cable Hip Abduction', 'Abductors', 'Cable', 1.25, 'Ankle cuff, lift leg strictly laterally.'],
  ['Side-Lying Hip Raise', 'Abductors', 'Bodyweight', 1.25, 'Lead with heel slightly behind hip line.'],
  ['Clamshells (Band)', 'Abductors', 'Band', 1.25, 'Keep pelvis stacked without rolling back.'],
  ['Monster Walk (Band)', 'Abductors', 'Band', 1.25, 'Steady diagonal steps, constant band tension.'],
  ['Fire Hydrants', 'Abductors', 'Bodyweight', 1.25, 'Square hips, controlled abduction arc.'],

  // ===================== FULL BODY & COMPOUNDS (20) =====================
  ['Conventional Deadlift', 'Full Body', 'Barbell', 5, 'Pull slack out, wedge hips, push floor away.', ['deadlift', 'dl', 'conv dl']],
  ['Trap Bar Deadlift', 'Full Body', 'Specialty', 5, 'Neutral grip, balanced quad & hinge drive.', ['hex bar deadlift', 'trap bar']],
  ['Deficit Deadlift', 'Full Body', 'Barbell', 5, 'Stand on 1–2 in plate for longer pull.'],
  ['Pause Deadlift', 'Full Body', 'Barbell', 5, 'Pause 1s just off floor to groove bar path.'],
  ['Power Clean', 'Full Body', 'Barbell', 2.5, 'Crisp triple extension into fast rack catch.'],
  ['Hang Power Clean', 'Full Body', 'Barbell', 2.5, 'Start above knee, explosive shrug/pull.'],
  ['Barbell Thruster', 'Full Body', 'Barbell', 2.5, 'Squat smoothly straight into overhead press.'],
  ['Dumbbell Thruster', 'Full Body', 'Dumbbell', 2.5, 'Drive legs hard to assist press lockout.'],
  ['Kettlebell Clean & Press', 'Full Body', 'Kettlebell', 2, 'Tame the arc softly into rack, press tall.'],
  ['Kettlebell Snatch', 'Full Body', 'Kettlebell', 2, 'Punch hand through smoothly overhead.'],
  ['Turkish Get-Up', 'Full Body', 'Kettlebell', 2, 'Unrushed deliberate steps with eyes on bell.'],
  ['Dumbbell Man Maker', 'Full Body', 'Dumbbell', 2.5, 'Controlled plank row, clean, and thruster.'],
  ['Burpees', 'Full Body', 'Bodyweight', 1.25, 'Steady athletic rhythm and soft landing.'],
  ['Sled Push', 'Full Body', 'Specialty', 10, 'Drive low through balls of feet smoothly.'],
  ['Sled Drag (Backward)', 'Full Body', 'Specialty', 10, 'Quad-friendly constant knee flexion drive.'],
  ['Battle Ropes', 'Full Body', 'Specialty', 1.25, 'Athletic quarter-squat, rhythmic crisp waves.'],
  ['Sandbag Bear Hug Carry', 'Full Body', 'Specialty', 5, 'Big brace, tall steady breathing steps.'],
  ['Bear Crawl', 'Full Body', 'Bodyweight', 1.25, 'Knees hover low, opposite arm/leg glide.'],
  ['Dumbbell Clean to Squat', 'Full Body', 'Dumbbell', 2.5, 'Fluid hinge catch straight into deep squat.'],
  ['Medicine Ball Slam', 'Full Body', 'Specialty', 1, 'Full overhead stretch into forceful slam.'],

  // ===================== EXTRA GYM VARIATIONS (36+) =====================
  ['Close-Grip Lat Pulldown (MAG)', 'Lats', 'Cable', 2.5, 'Ergonomic grip for deep lat squeeze.', ['mag grip pulldown']],
  ['Wide-Grip Cable Row (MAG)', 'Mid-Back', 'Cable', 2.5, 'Neutral thumbs-up feel for upper back.'],
  ['Cable Crossover (Standing)', 'Chest', 'Cable', 1.25, 'Slightly staggered stance, soft elbows.', ['cable crossover']],
  ['Floor Press (Barbell)', 'Chest', 'Barbell', 2.5, 'Dead pause triceps-to-floor, strong lockout.'],
  ['Floor Press (Dumbbell)', 'Chest', 'Dumbbell', 2.5, 'Shoulder-friendly pressing depth.'],
  ['Incline Dumbbell Squeeze Press', 'Chest', 'Dumbbell', 2.5, 'Press bells firmly inward throughout.'],
  ['Spoto Press', 'Chest', 'Barbell', 2.5, 'Pause 1 inch above chest for explosive control.'],
  ['Larsen Press', 'Chest', 'Barbell', 2.5, 'Legs extended flat, pure upper-body stability.'],
  ['Guillotine Press (Light)', 'Chest', 'Barbell', 2.5, 'Slow controlled upper-pec stretch only.'],
  ['Pause Incline Dumbbell Press', 'Chest', 'Dumbbell', 2.5, '1s quiet pause in deep bottom stretch.'],
  ['Machine Dip (Assisted)', 'Triceps', 'Machine', 2.5, 'Smooth vertical dip pressing through palms.'],
  ['Seated Dip Machine', 'Triceps', 'Machine', 2.5, 'Keep shoulders packed down, extend cleanly.'],
  ['Tate Press', 'Triceps', 'Dumbbell', 1.25, 'Elbows flared, dumbbells kiss over chest.'],
  ['Cross-Body Cable Triceps Extension', 'Triceps', 'Cable', 1.25, 'Drive across hip for natural elbow arc.'],
  ['PJR Pullover (Triceps)', 'Triceps', 'Dumbbell', 2.5, 'Deep stretch, extend elbows smoothly.'],
  ['21s Barbell Curl', 'Biceps', 'Barbell', 1.25, '7 lower, 7 upper, 7 full smooth reps.'],
  ['Seated Alternating Dumbbell Curl', 'Biceps', 'Dumbbell', 1.25, 'Minimal sway, clean supination.'],
  ['Prone Incline Cable Curl', 'Biceps', 'Cable', 1.25, 'Constant peak tension, elbows pinned.'],
  ['Hammer Preacher Curl', 'Biceps', 'Dumbbell', 1.25, 'Strict neutral brachialis curl on pad.'],
  ['Preacher Curl (Smith/Barbell)', 'Biceps', 'Barbell', 1.25, 'Smooth lower stopping before hyperextension.'],
  ['Hack Squat (Reverse/Glute)', 'Glutes', 'Machine', 5, 'Face machine, deep hip hinge drive.'],
  ['Box Squat (Barbell)', 'Quads', 'Barbell', 5, 'Touch box lightly without relaxing brace.'],
  ['Safety Squat Bar (SSB) Squat', 'Quads', 'Specialty', 5, 'Hands-free upright quad overload.', ['ssb squat']],
  ['Zero-Momentum Leg Press', 'Quads', 'Machine', 5, 'Pause 1s at bottom stop before pressing.'],
  ['Single-Leg Romanian Deadlift (Cable)', 'Hamstrings', 'Cable', 1.25, 'Cable provides steady horizontal hinge pull.'],
  ['B-Stance Romanian Deadlift (DB)', 'Hamstrings', 'Dumbbell', 2.5, 'Kickstand back toe for easy balance.', ['b stance rdl']],
  ['B-Stance Hip Thrust', 'Glutes', 'Barbell', 2.5, 'Bias one glute with natural stability.'],
  ['Cable Lateral Raise (Seated)', 'Side Delts', 'Cable', 1.25, 'Strictest possible side-delt tension.'],
  ['Dumbbell Lateral Raise (1.5 Reps)', 'Side Delts', 'Dumbbell', 1.25, 'Half lower then back up for extra time under tension.'],
  ['Leaning Dumbbell Lateral Raise', 'Side Delts', 'Dumbbell', 1.25, 'Hold rack post, tilt away for stretch bias.'],
  ['Landmine Single-Arm Row', 'Mid-Back', 'Specialty', 2.5, 'Neutral natural arc pulling to hip.'],
  ['Meadows Shrug', 'Traps', 'Specialty', 2.5, 'Lean slightly, drive traps upward & back.'],
  ['Standing Rope Overhead Extension', 'Triceps', 'Cable', 1.25, 'Split rope slightly past head comfortably.'],
  ['Chest-Supported Machine Rear Delt', 'Rear Delts', 'Machine', 2.5, 'Keep ribs glued, lead with pinkies softly.'],
  ['Bench Cable Fly (Flat)', 'Chest', 'Cable', 1.25, 'Maximum stability for peak chest squeeze.'],
  ['Incline Bench Cable Fly', 'Chest', 'Cable', 1.25, 'Upper-pec cable arc with zero shoulder drift.'],
  ['Single-Arm Kettlebell Row', 'Mid-Back', 'Kettlebell', 2, 'Steady core, pull handle cleanly to ribs.'],
  ['Goblet Reverse Lunge', 'Quads', 'Dumbbell', 2.5, 'Upright torso keeping tension on lead leg.'],
  ['Barbell Reverse Lunge', 'Quads', 'Barbell', 2.5, 'Controlled step back, strong vertical drive.'],
  ['Sled Pull (Chest-Height Rope)', 'Mid-Back', 'Specialty', 5, 'Hand-over-hand rhythmic upper back pull.'],
  ['Landmine Rotation', 'Core', 'Specialty', 1.25, 'Smooth arc across chest with locked hips.'],
  ['Hanging Windshield Wipers', 'Core', 'Bodyweight', 1.25, 'Advanced controlled oblique rotation.'],
  ['Weighted Hanging Knee Raise', 'Core', 'Bodyweight', 1.25, 'Hold light dumbbell between feet.'],
  ['Stir-the-Pot (Stability Ball)', 'Core', 'Bodyweight', 1.25, 'Draw slow small circles without hip sag.'],
  ['Suitcase Dumbbell Deadlift', 'Core', 'Dumbbell', 2.5, 'Lift one side cleanly keeping shoulders level.'],
]

export const BUILTIN_EXERCISES: ExerciseTemplate[] = RAW_EXERCISES.map(
  ([name, muscle_group, equipment, default_increment_kg, notes, aliases]) => ({
    name,
    muscle_group,
    equipment,
    default_increment_kg,
    notes,
    aliases,
  })
)

/**
 * Common gym shorthand expansions for smart fuzzy search
 */
const SHORTHAND_MAP: Record<string, string[]> = {
  db: ['dumbbell'],
  bb: ['barbell'],
  kb: ['kettlebell'],
  ohp: ['overhead', 'press'],
  rdl: ['romanian', 'deadlift'],
  dl: ['deadlift'],
  pd: ['pulldown'],
  lat: ['lat', 'lateral'],
  inc: ['incline'],
  dec: ['decline'],
  ext: ['extension'],
  bss: ['bulgarian', 'split', 'squat'],
  hlr: ['hanging', 'leg', 'raise'],
  cgbp: ['close', 'grip', 'bench'],
  tri: ['triceps', 'tricep'],
  bi: ['biceps', 'bicep'],
  delt: ['delts', 'shoulder'],
  ham: ['hamstrings', 'hamstring'],
  quad: ['quads', 'quad'],
  abs: ['core', 'ab'],
}

/**
 * Returns relevance score > 0 if query fuzzy-matches exercise, else 0.
 * Handles shortcuts like "incline db" -> "Incline Dumbbell Bench Press".
 */
export function fuzzyScoreExercise(ex: ExerciseTemplate, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return 1

  const nameLower = ex.name.toLowerCase()
  const aliases = (ex.aliases ?? []).map((a) => a.toLowerCase())
  const haystack = [nameLower, ex.muscle_group.toLowerCase(), ex.equipment.toLowerCase(), ...aliases].join(' ')

  if (nameLower === q) return 1000
  if (nameLower.startsWith(q)) return 600
  if (nameLower.includes(q)) return 400
  if (aliases.some((a) => a === q)) return 550
  if (aliases.some((a) => a.includes(q))) return 320

  const tokens = q.split(/\s+/).filter(Boolean)
  let totalScore = 0

  for (const token of tokens) {
    const expansions = [token, ...(SHORTHAND_MAP[token] ?? [])]
    let matched = false
    let tokenScore = 0

    for (const exp of expansions) {
      if (nameLower.includes(exp)) {
        tokenScore = Math.max(tokenScore, exp === token ? 60 : 50)
        matched = true
      } else if (haystack.includes(exp)) {
        tokenScore = Math.max(tokenScore, exp === token ? 40 : 35)
        matched = true
      }
    }

    if (!matched) {
      // Subsequence fallback for mild typos/shortcuts (e.g. "bnch" -> "bench")
      let ti = 0
      for (let hi = 0; hi < haystack.length && ti < token.length; hi += 1) {
        if (haystack[hi] === token[ti]) ti += 1
      }
      if (ti === token.length && token.length >= 3) {
        tokenScore = 15
        matched = true
      }
    }

    if (!matched) return 0
    totalScore += tokenScore
  }

  return totalScore
}

export function mergeExercises(custom: ExerciseTemplate[]): ExerciseTemplate[] {
  const seen = new Set<string>()
  const merged: ExerciseTemplate[] = []

  for (const item of [...custom, ...BUILTIN_EXERCISES]) {
    const key = item.name.trim().toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(item)
    }
  }
  return merged.sort((a, b) => a.name.localeCompare(b.name))
}
