// Invented rows for the README pictures. Every name, address and number is made up; addresses
// use example.com. The coach and the clients see the same rows, so the pictures tell one story.
// Dates are relative to the day the pictures are taken.

const DAY_MS = 86_400_000
export const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']

export const COACH_ID = '11111111-1111-1111-1111-111111111111'
export const CLIENT_ID = '22222222-2222-2222-2222-222222222222'
const id = (n) => `44444444-0000-4000-8000-${String(n).padStart(12, '0')}`
const person = (n) => (n === 0 ? CLIENT_ID : id(n))

const pad = (n) => String(n).padStart(2, '0')
const localDay = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const NAMES = [
  'Elif Şahin',
  'Kaan Yıldız',
  'Selin Ağca',
  'Mert Çağlar',
  'Okan Güneş',
  'Tuğçe Özkan',
  'Ceren Işık',
  'İrem Doğan',
  'Barış Ünal',
  'Ayşe Kara',
  'Burak Demir',
  'Derya Tunç',
  'Emre Aslan',
  'Fulya Şen',
  'Gökhan Er',
  'Hale Uslu',
  'Işıl Usta',
  'Kerem Avcı',
]

export function buildDemoData(now = new Date()) {
  const dayAt = (days, hour, minute = 0) => {
    const date = new Date(now.getTime() - days * DAY_MS)
    date.setHours(hour, minute, 0, 0)
    return new Date(Math.min(date.getTime(), now.getTime() - 60_000)).toISOString()
  }
  const minutesAgo = (minutes) => new Date(now.getTime() - minutes * 60_000).toISOString()
  const dayOf = (days) => localDay(new Date(now.getTime() - days * DAY_MS))
  const weekday = (offset) => DAYS[(((now.getDay() + 6 + offset) % 7) + 7) % 7]
  const today = weekday(0)

  const profiles = [
    {
      id: COACH_ID,
      full_name: 'Deniz Akar',
      email: 'deniz@example.com',
      role: 'coach',
      is_active: true,
    },
    ...NAMES.map((full_name, i) => ({
      id: person(i),
      full_name,
      email: `danisan${i + 1}@example.com`,
      role: 'client',
      is_active: i !== 15,
      current_streak: [11, 0, 0, 4, 6, 2, 9, 3, 5, 8, 1, 7][i % 12],
      last_checkin_at: dayAt(i % 9, 9),
      birth_date: '1997-05-02',
      height_cm: 168,
      sex: 'female',
    })),
  ].map((row) => ({
    avatar_path: null,
    longest_streak: 21,
    created_at: dayAt(140, 9),
    updated_at: dayAt(1, 9),
    ...row,
  }))

  // --- Program ---------------------------------------------------------------
  let exerciseRow = 1000
  const exercise = (day, position, name, sets, reps, weight, extra = {}) => ({
    id: id(exerciseRow++),
    day,
    position,
    raw_line: `${position + 1}. ${name} - ${sets}x${reps}`,
    name,
    target_sets: sets,
    target_reps: reps,
    target_weight_kg: weight,
    video_url: null,
    target_rpe: null,
    target_percent_1rm: null,
    ...extra,
  })
  const rest = (day) => ({
    ...exercise(day, 0, '', 0, 0, null),
    raw_line: 'Dinlenme',
    name: null,
    target_sets: null,
    target_reps: null,
  })
  const lower = weekday(2)
  const upper = weekday(4)
  const planExercises = [
    exercise(today, 0, 'Bench Press', 4, 6, 57.5, {
      video_url: 'https://example.com/video/bench-press',
    }),
    exercise(today, 1, 'Barbell Row', 4, 8, 50),
    exercise(today, 2, 'Overhead Press', 3, 8, 32.5),
    exercise(today, 3, 'Lat Pulldown', 3, 10, 45),
    exercise(today, 4, 'Lateral Raise', 3, 15, 8),
    rest(weekday(1)),
    exercise(lower, 0, 'Squat', 4, 6, 75, { target_rpe: 8 }),
    exercise(lower, 1, 'Romanian Deadlift', 3, 8, 60),
    exercise(lower, 2, 'Leg Press', 3, 12, 120),
    exercise(lower, 3, 'Calf Raise', 4, 12, 40),
    rest(weekday(3)),
    exercise(upper, 0, 'Pull Up', 4, 8, null),
    exercise(upper, 1, 'Incline Dumbbell Press', 3, 10, 18),
    exercise(upper, 2, 'Hammer Curl', 3, 12, 12),
  ]
  const mesocycles = [
    ['Hacim', 6, 6, 'bulk'],
    ['Kuvvet', 4, null, 'recomp'],
  ].map(([name, weeks, deload_week, goal], position) => ({
    id: id(300 + position),
    plan_id: id(299),
    position,
    name,
    weeks,
    deload_week,
    goal,
    created_at: dayAt(24, 9),
    updated_at: dayAt(24, 9),
  }))
  const workoutPlans = NAMES.map((_, i) => ({
    id: id(299),
    client_id: person(i),
    is_active: true,
    version: 3,
    workout_plan_exercises: planExercises,
    mesocycles,
  }))

  // --- Logged sets: four weeks of slowly rising weights -----------------------
  const workoutLogs = []
  const workoutSessions = []
  const planRow = (name) => planExercises.find((row) => row.name === name)?.id ?? null
  const session = (daysAgo, entries, difficulty) => {
    const sessionId = id(400 + daysAgo)
    for (const client of [0, 4, 6]) {
      const session_id = client === 0 ? sessionId : id(400 + daysAgo + client * 100)
      workoutSessions.push({
        id: session_id,
        client_id: person(client),
        started_at: dayAt(daysAgo, 18, 5),
        ended_at: dayAt(daysAgo, 19, 10),
        deleted_at: null,
        difficulty,
      })
      let order = 0
      for (const [name, weight, repsList, rpe] of entries) {
        for (const reps of repsList) {
          order += 1
          workoutLogs.push({
            id: id(20_000 + workoutLogs.length),
            client_id: person(client),
            exercise_name: name,
            weight_kg: weight,
            reps,
            rpe,
            rir: null,
            set_number: order,
            set_type: 'working',
            superset_group: null,
            plan_exercise_id: planRow(name),
            client_mutation_id: null,
            session_id,
            created_at: dayAt(daysAgo, 18, 5 + order),
            updated_at: dayAt(daysAgo, 18, 5 + order),
            completed_at: dayAt(daysAgo, 19, 10),
          })
        }
      }
    }
  }
  for (const [week, bench, squat] of [
    [0, 55, 72.5],
    [1, 52.5, 70],
    [2, 52.5, 67.5],
    [3, 50, 65],
  ]) {
    session(
      7 + week * 7,
      [
        ['Bench Press', bench, [6, 6, 6, 5], 8],
        ['Barbell Row', 47.5, [8, 8, 8, 8], 7],
        ['Overhead Press', 30, [8, 8, 8], 7],
        ['Lat Pulldown', 42.5, [10, 10, 10], 8],
        ['Lateral Raise', 8, [15, 14, 12], 8],
      ],
      7
    )
    session(
      5 + week * 7,
      [
        ['Squat', squat, [6, 6, 6, 6], 8],
        ['Romanian Deadlift', 57.5, [8, 8, 8], 8],
        ['Leg Press', 115, [12, 12, 11], 8],
      ],
      8
    )
  }

  // --- Body and food ----------------------------------------------------------
  // One measurement a day for six weeks. Two gaps: a day without a measurement stays a gap.
  const wobble = [0, 0.2, -0.1, 0.1, -0.2, 0.1, 0]
  const progress = []
  for (let day = 42; day >= 0; day -= 1) {
    if (day === 17 || day === 9) continue
    const weight = 64.1 + day * 0.09 + (day === 0 ? 0 : wobble[day % 7])
    progress.push({
      id: id(31_000 + day),
      client_id: CLIENT_ID,
      entry_date: dayOf(day),
      weight_kg: Math.round(weight * 10) / 10,
      waist_cm: day % 7 === 0 ? 70.5 + day * 0.08 : null,
      chest_cm: null,
      arm_cm: null,
      thigh_cm: null,
      hip_cm: null,
      notes: null,
      created_at: dayAt(day, 8),
      updated_at: dayAt(day, 8),
    })
  }

  const meals = []
  const meal = (daysAgo, description, kcal, protein_g, carb_g, fat_g) =>
    meals.push({
      id: id(30_000 + meals.length),
      client_id: CLIENT_ID,
      log_date: dayOf(daysAgo),
      description,
      kcal,
      protein_g,
      carb_g,
      fat_g,
      created_at: dayAt(daysAgo, 9 + (meals.length % 4) * 3),
    })
  meal(0, 'Yulaf, muz ve yoğurt', 420, 24, 66, 9)
  meal(0, 'Izgara tavuk, bulgur ve salata', 610, 49, 70, 13)
  for (let day = 1; day < 14; day += 1) {
    if (day === 5) continue
    meal(day, 'Yumurta, peynir ve tam buğday ekmeği', 430 + (day % 3) * 20, 29, 38, 18)
    meal(day, 'Tavuk ve pirinç', 620, 51, 74, 12)
    meal(day, 'Yoğurt ve meyve', 240 + (day % 4) * 25, 18, 34, 5)
    meal(day, 'Somon ve sebze', 480, 37, 21, 26)
  }
  const week = [
    ['Yulaf:80, Süt:200', 'Tavuk Göğsü:200, Pirinç Pilavı:150', 'Somon:180, Brokoli:150'],
    ['Yumurta:150, Peynir:40', 'Dana Eti:180, Bulgur:120', 'Yoğurt:250, Ceviz:20'],
  ]
  const nutritionPlans = NAMES.map((_, i) => ({
    id: id(290),
    client_id: person(i),
    is_active: true,
    target_kcal: 1850,
    target_protein_g: 135,
    target_carb_g: 190,
    target_fat_g: 61,
    nutrition_plan_meals: DAYS.map((day, position) => {
      const [breakfast, lunch, dinner] = week[position % 2]
      return {
        day,
        position: 0,
        description: `Kahvaltı: ${breakfast}\nÖğle: ${lunch}\nAkşam: ${dinner}`,
        kcal: 1850,
      }
    }),
  }))
  const dailyLogs = Array.from({ length: 9 }, (_, i) => ({
    id: id(32_000 + i),
    client_id: CLIENT_ID,
    log_date: dayOf(i + 1),
    macros: { protein: 128 + (i % 4) * 3, carb: 182 - (i % 3) * 9, fat: 56 + (i % 5) },
    water_lt: 2.5 + (i % 3) * 0.25,
    sodium_mg: 2100 + i * 40,
    created_at: dayAt(i + 1, 21),
    updated_at: dayAt(i + 1, 21),
  }))

  // --- Forms, photos, approvals -----------------------------------------------
  const form = (n, client, created_at, current_weight, notes, coach_feedback) => ({
    id: id(800 + n),
    client_id: person(client),
    current_weight,
    front_pose_path: `poses/${n}-front.svg`,
    back_pose_path: `poses/${n}-back.svg`,
    notes,
    created_at,
    status: coach_feedback ? 'reviewed' : 'pending',
    coach_feedback: coach_feedback ?? null,
    reviewed_at: coach_feedback ? created_at : null,
    reviewed_by: coach_feedback ? COACH_ID : null,
  })
  const forms = [
    form(
      1,
      0,
      dayAt(1, 21, 40),
      64.1,
      'Enerjim iyi. Dün squat’ta son sette sağ dizim biraz rahatsız etti, bir de mesaj attım.'
    ),
    form(
      2,
      0,
      dayAt(8, 21, 10),
      64.9,
      'Rahat bir haftaydı.',
      'Bel hattın toparlanmış, tempo doğru. Böyle devam.'
    ),
    form(3, 0, dayAt(15, 20, 30), 65.5, null, 'Güzel. Yan pozda omuzlarını geriye al.'),
    form(4, 4, dayAt(2, 11, 2), 91.5, null),
    form(5, 4, dayAt(9, 11, 2), 92, null, 'Adım sayını koru.'),
    form(6, 6, minutesAgo(70), 58.9, 'İlk formum.'),
  ]
  const photos = [
    ['front', 1],
    ['front', 29],
    ['side', 1],
    ['side', 29],
  ].map(([angle, days], i) => ({
    id: id(700 + i),
    client_id: CLIENT_ID,
    angle,
    photo_path: `photos/${days}-${angle}.svg`,
    taken_on: dayOf(days),
    created_at: dayAt(days, 21),
  }))
  const approvals = [3, 7].map((client, i) => ({
    id: id(900 + i),
    client_id: person(client),
    status: 'pending',
    created_at: i === 0 ? dayAt(3, 14, 5) : minutesAgo(95),
    updated_at: dayAt(1, 14),
    reviewed_at: null,
    reviewed_by: null,
    workout_data: Object.fromEntries(
      DAYS.map((day) => [
        day,
        planExercises
          .filter((row) => row.day === day)
          .map((row) => row.raw_line)
          .join('\n'),
      ])
    ),
  }))

  // --- Messages and announcements ----------------------------------------------
  let messageRow = 500
  const message = (client, fromCoach, text, created_at, unread = false) => ({
    id: id(messageRow++),
    client_id: person(client),
    sender_id: fromCoach ? COACH_ID : person(client),
    receiver_id: fromCoach ? person(client) : COACH_ID,
    message: text,
    created_at,
    is_read: !unread,
    read_at: unread ? null : created_at,
    kind: 'user',
    attachment_path: null,
    event_type: null,
    ref_id: null,
  })
  const conversation = [
    message(0, false, 'Bu hafta 65’in altına indim!', dayAt(3, 19, 4)),
    message(0, true, 'Harika gidiyor. Kaloriyi 1.850’de tutuyoruz, protein 135.', dayAt(3, 19, 20)),
    message(0, false, 'Squat’ta son sette dizim biraz rahatsız etti.', dayAt(1, 21, 42)),
    message(0, true, 'Videonu izledim. Ağırlığı aynı tut, inişi yavaşlat.', dayAt(1, 22, 5)),
    message(0, false, 'Tamam, öyle deniyorum.', dayAt(1, 22, 9)),
  ]
  const nudge = 'Bu hafta bench’te 57,5’i dene. İlk seti 55 ile aç.'
  const question = 'Koçum squat’ta dizim için bir şey değiştirelim mi?'
  const messagesFor = {
    client: [...conversation, message(0, true, nudge, minutesAgo(80), true)],
    coach: [
      ...conversation,
      message(0, false, question, dayAt(1, 22, 30), true),
      message(5, false, 'Yulaf yerine ne yiyebilirim?', dayAt(1, 18, 5), true),
      message(8, false, 'Omzum düzeldi, bench’e döneyim mi?', minutesAgo(35), true),
    ],
  }
  const notifications = [
    ['Programın güncellendi', 'Bench Press hedefin 57,5 kg oldu.', minutesAgo(80), false],
    [
      'Yılbaşı haftası',
      'Perşembe günü salon kapalı. O günün antrenmanını cuma yapabilirsin.',
      dayAt(1, 10),
      false,
    ],
    ['Form check incelendi', 'Koçun formunu yanıtladı.', dayAt(8, 22), true],
  ].map(([title, text, created_at, is_read], i) => ({
    id: id(33_000 + i),
    client_id: CLIENT_ID,
    title,
    message: text,
    is_read,
    created_at,
    type: null,
  }))

  // --- The coach's queue --------------------------------------------------------
  const queue = [
    ['silent', 1, null, dayAt(6, 9), null, 1],
    ['silent', 2, null, dayAt(4, 9), null, 1],
    ['approval', 3, approvals[0].id, dayAt(3, 14, 5), null, 1],
    ['form', 4, forms[3].id, dayAt(2, 11, 2), '91.5', 1],
    ['message', 5, id(710), dayAt(1, 18, 5), 'Yulaf yerine ne yiyebilirim?', 1],
    ['form', 0, forms[0].id, dayAt(1, 21, 40), '64.1', 1],
    ['message', 0, id(711), dayAt(1, 22, 30), question, 1],
    ['approval', 7, approvals[1].id, minutesAgo(95), null, 1],
    ['form', 6, forms[5].id, minutesAgo(70), '58.9', 1],
    ['message', 8, id(712), minutesAgo(35), 'Omzum düzeldi, bench’e döneyim mi?', 1],
  ].map(([kind, client, ref_id, waiting_since, detail, item_count]) => ({
    kind,
    client_id: person(client),
    client_name: NAMES[client],
    ref_id,
    waiting_since,
    detail,
    item_count,
  }))

  const exercises = [
    ['Bench Press', 'göğüs', 'barbell'],
    ['Incline Dumbbell Press', 'göğüs', 'dumbbell'],
    ['Cable Fly', 'göğüs', 'cable'],
    ['Barbell Row', 'sırt', 'barbell'],
    ['Lat Pulldown', 'sırt', 'cable'],
    ['Pull Up', 'sırt', 'body weight'],
    ['Overhead Press', 'omuz', 'barbell'],
    ['Lateral Raise', 'omuz', 'dumbbell'],
    ['Squat', 'bacak', 'barbell'],
    ['Romanian Deadlift', 'bacak', 'barbell'],
    ['Leg Press', 'bacak', 'machine'],
    ['Hammer Curl', 'kol', 'dumbbell'],
  ].map(([name, target, equipment], i) => ({
    id: id(600 + i),
    name,
    body_part: target,
    target,
    equipment,
    gif_url: null,
    image: null,
  }))

  return {
    tables: {
      exercises,
      profiles,
      workout_plans: workoutPlans,
      workout_plan_exercises: planExercises,
      mesocycles,
      workout_logs: workoutLogs,
      workout_sessions: workoutSessions,
      progress_entries: progress,
      progress_photos: photos,
      nutrition_logs: meals,
      nutrition_plans: nutritionPlans,
      daily_logs: dailyLogs,
      form_checks: forms,
      program_approvals: approvals,
      notifications,
    },
    messagesFor,
    rpc: {
      coach_queue: queue,
      coach_activity_summary: [0, 1, 2, 4, 5].map((days) => ({
        day: dayOf(days),
        total_seconds: 900 + days * 240,
        event_counts: { login: 1, daily_log_submitted: 1 + (days % 2) },
      })),
    },
  }
}
