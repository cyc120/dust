// Original score sketches for Dust. No recordings, lyrics or borrowed melodies.
// Times are quarter-note beats. D — A — E — F# is the shared four-note idea;
// its register, spacing and incomplete answers change as the same home grows.
// Separate bass, motion and air parts enter with the story and the wind.
// cycles selects rounds of a four-loop form; unanswered phrases leave space.
const chord = (beat, notes, duration, velocity) => ({ beat, notes, duration, velocity });
const note = (beat, midi, duration, velocity, voice = 'felt', pan = 0, cycles) =>
  ({ beat, midi, duration, velocity, voice, pan, ...(cycles ? { cycles } : {}) });

export const SCORES = {
  cosmos: {
    title: '星尘微光', bpm: 48, beats: 32, gain: .5,
    // An upper-register, almost weightless interval; no sub-bass in space.
    chords: [chord(0, [74, 81], 9, .13), chord(18, [76, 81], 8, .1)],
    notes: [
      note(2, 86, 3.8, .13, 'air', -.24),
      note(7, 81, 4.2, .11, 'air', .18),
      note(15, 88, 4, .1, 'air', -.1),
      note(23, 90, 4.8, .09, 'air', .22),
    ],
    stems: {
      bass: [],
      motion: [
        note(11, 81, 1.5, .12, 'bell', .26, [1, 3]),
        note(27, 88, 1.8, .09, 'bell', -.2, [2]),
      ],
      air: [
        note(4, 90, 5, .12, 'air', -.34, [0, 2]),
        note(20, 86, 6, .1, 'bow', .3, [1, 3]),
      ],
    },
  },
  horizon: {
    title: '沙丘之外', bpm: 52, beats: 64, gain: .72,
    chords: [
      chord(0, [50, 57, 64], 12, .24),
      chord(20, [55, 62, 69], 11, .2),
      chord(40, [50, 57, 66], 13, .22),
    ],
    notes: [
      note(3, 74, 2.5, .26, 'air', -.2),
      note(7, 69, 3.4, .22, 'felt', .12),
      note(12, 76, 3.2, .2, 'air', -.12),
      note(18, 78, 3.8, .18, 'air', .2),
      note(27, 74, 3.1, .18, 'felt', -.1),
      note(33, 71, 2.8, .16, 'air', .2),
      note(44, 69, 3.6, .22, 'felt', -.16),
      note(50, 76, 3.5, .17, 'air', .14),
      note(56, 74, 3.8, .15, 'felt', -.06),
    ],
    stems: {
      bass: [
        note(0, 38, 7, .23, 'bow', -.09),
        note(20, 43, 7, .2, 'bow', -.09),
        note(40, 38, 9, .21, 'bow', -.09),
      ],
      motion: [
        note(4, 57, 1.4, .21, 'wood', -.25),
        note(8, 64, 1.2, .18, 'wood', .23),
        note(24, 62, 1.4, .19, 'wood', -.21),
        note(28, 69, 1.3, .16, 'wood', .2, [1, 3]),
        note(44, 57, 1.5, .19, 'wood', -.24),
        note(48, 66, 1.4, .17, 'wood', .22),
      ],
      air: [
        note(10, 81, 4, .16, 'air', .34, [0, 2]),
        note(30, 79, 4.5, .14, 'bow', -.32, [1, 3]),
        note(52, 78, 5, .15, 'air', .28, [0, 2, 3]),
      ],
    },
  },
  roadside: {
    title: '候风的人', bpm: 56, beats: 64, gain: .7,
    chords: [
      chord(0, [50, 57, 66], 12, .23),
      chord(16, [47, 54, 62], 10, .2),
      chord(36, [55, 62, 69], 11, .22),
      chord(52, [57, 64, 71], 7, .16),
    ],
    notes: [
      note(4, 62, 2.2, .3), note(7, 57, 2.8, .25, 'felt', -.15),
      note(12, 64, 2.7, .25), note(17, 66, 3, .21, 'felt', .13),
      note(25, 62, 2.6, .22, 'wood', -.13),
      note(30, 59, 2.6, .17),
      note(39, 62, 2.5, .26), note(43, 69, 3, .21, 'felt', .12),
      note(49, 67, 2.8, .18), note(55, 64, 3.2, .17, 'felt', -.1),
    ],
    stems: {
      bass: [
        note(0, 38, 6, .22, 'bow', -.06),
        note(16, 47, 6, .19, 'felt', -.06),
        note(36, 43, 6, .21, 'bow', -.06),
        note(52, 45, 4, .18, 'felt', -.06),
      ],
      motion: [
        note(2, 50, 1, .22, 'wood', -.2),
        note(6, 57, 1, .18, 'wood', .2),
        note(18, 54, 1.1, .2, 'wood', -.2),
        note(22, 62, 1.1, .17, 'wood', .2, [1, 3]),
        note(38, 55, 1, .2, 'wood', -.2),
        note(42, 62, 1, .18, 'wood', .2),
        note(54, 57, 1.3, .17, 'wood', -.15),
      ],
      air: [
        note(31, 74, 4.5, .13, 'bow', .3, [1, 3]),
        note(58, 76, 4, .12, 'air', -.28, [0, 2]),
      ],
    },
  },
  pocket: {
    title: '木纹里的回声', bpm: 54, beats: 64, gain: .62,
    chords: [
      chord(0, [50, 57], 10, .2),
      chord(22, [47, 54, 62], 10, .17),
      chord(44, [50, 57, 64], 10, .18),
    ],
    notes: [
      note(4, 62, 1.8, .27, 'wood', -.17),
      note(7, 57, 2.2, .23, 'wood', .12),
      note(13, 64, 2.1, .2, 'felt', -.08),
      note(18, 66, 2.5, .19, 'wood', .17),
      note(28, 62, 2.2, .22, 'wood', -.14),
      note(32, 66, 2.5, .18, 'felt', .09),
      note(46, 57, 2.2, .2, 'wood', .1),
      note(51, 64, 2.7, .17, 'felt', -.11),
      note(57, 62, 2.5, .15, 'wood', .07),
    ],
    stems: {
      bass: [
        note(0, 50, 3.5, .19, 'wood', -.08),
        note(22, 47, 3.5, .17, 'wood', -.08),
        note(44, 50, 4, .18, 'wood', -.08),
      ],
      motion: [
        note(2, 57, .8, .2, 'wood', -.24),
        note(10, 62, .8, .17, 'wood', .24),
        note(24, 54, .9, .18, 'wood', -.24),
        note(35, 62, 1, .15, 'bell', .2, [1, 3]),
        note(48, 57, .8, .18, 'wood', -.24),
        note(54, 64, 1, .15, 'wood', .24),
      ],
      air: [
        note(38, 69, 3.4, .11, 'air', .25, [1, 3]),
        note(60, 74, 3, .1, 'bell', -.24, [2]),
      ],
    },
  },
  town: {
    title: '灯火归途', bpm: 62, beats: 64, gain: .8,
    chords: [
      chord(0, [50, 57, 66], 12, .27),
      chord(16, [55, 62, 69], 12, .23),
      chord(32, [47, 54, 62], 12, .22),
      chord(48, [57, 64, 71], 9, .21),
    ],
    notes: [
      note(2, 74, 2, .32), note(5, 69, 2.4, .27, 'wood', -.12),
      note(9, 76, 2.1, .28), note(13, 78, 2.7, .24, 'felt', .12),
      note(20, 74, 2.4, .27), note(24, 71, 2.3, .23, 'wood', .13),
      note(29, 69, 2.6, .2),
      note(35, 66, 2.5, .25, 'felt', -.1),
      note(39, 69, 2.4, .22), note(44, 74, 3, .23, 'felt', .1),
      note(51, 71, 2.5, .2), note(56, 69, 3.4, .18),
    ],
    stems: {
      bass: [
        note(0, 38, 6, .25, 'bow', -.08),
        note(16, 43, 6, .22, 'bow', -.08),
        note(32, 47, 6, .21, 'bow', -.08),
        note(48, 45, 5, .22, 'bow', -.08),
      ],
      motion: [
        note(1, 57, 1.2, .23, 'wood', -.25),
        note(7, 66, 1.1, .19, 'wood', .22),
        note(17, 62, 1.2, .21, 'wood', -.25),
        note(23, 69, 1.1, .18, 'wood', .22),
        note(33, 54, 1.2, .2, 'wood', -.25),
        note(41, 62, 1.1, .18, 'wood', .22, [1, 3]),
        note(49, 64, 1.2, .2, 'wood', -.25),
        note(58, 71, 1.4, .16, 'bell', .24, [0, 2]),
      ],
      air: [
        note(11, 81, 3.5, .15, 'bow', .32, [1, 3]),
        note(27, 79, 3.5, .13, 'air', -.3, [0, 2]),
        note(45, 78, 3, .14, 'bow', .28, [1, 2, 3]),
      ],
    },
  },
  shelter: {
    title: '风停在门外', bpm: 48, beats: 64, gain: .5,
    chords: [
      chord(0, [50, 57, 64], 10, .14),
      chord(24, [55, 62], 10, .12),
      chord(46, [50, 57, 66], 9, .12),
    ],
    notes: [
      note(5, 62, 3.1, .18), note(10, 57, 3.6, .15),
      note(17, 64, 3.1, .14), note(23, 66, 3.8, .13),
      note(35, 62, 3.4, .13, 'felt', -.08),
      note(49, 64, 3.6, .12, 'felt', .08),
      note(56, 62, 3.8, .1),
    ],
    stems: {
      bass: [
        note(0, 50, 6, .16, 'bow', -.06),
        note(46, 50, 5, .16, 'felt', -.06),
      ],
      motion: [
        note(27, 62, 1.5, .12, 'wood', -.17, [1, 3]),
        note(40, 57, 1.8, .1, 'wood', .17, [2]),
      ],
      air: [
        note(31, 69, 5, .09, 'bow', .22, [1, 3]),
        note(59, 74, 3.5, .08, 'air', -.2, [2]),
      ],
    },
  },
  river: {
    title: '薄毯成河', bpm: 64, beats: 64, gain: .82,
    chords: [
      chord(0, [50, 57, 66], 11, .25),
      chord(16, [55, 62, 69], 11, .22),
      chord(32, [47, 54, 62], 10, .2),
      chord(48, [50, 57, 64], 10, .22),
    ],
    notes: [
      note(2, 74, 1.8, .32, 'wood', -.16),
      note(5, 69, 2, .26, 'felt', .12),
      note(9, 76, 1.8, .29, 'wood', -.1),
      note(13, 78, 2.4, .25),
      note(20, 74, 2, .25, 'wood', .13),
      note(24, 71, 2, .22), note(28, 69, 2.6, .2, 'felt', -.12),
      note(36, 66, 2.2, .24, 'wood', -.1),
      note(40, 69, 2.4, .2),
      note(50, 74, 2.4, .24), note(55, 76, 2.8, .18, 'wood', .14),
    ],
    stems: {
      bass: [
        note(0, 38, 5, .24, 'wood', -.07),
        note(16, 43, 5, .22, 'wood', -.07),
        note(32, 47, 5, .2, 'wood', -.07),
        note(48, 38, 5, .22, 'wood', -.07),
      ],
      motion: [
        note(1, 57, .8, .22, 'wood', -.27),
        note(3, 66, .8, .18, 'wood', .26),
        note(7, 62, .9, .17, 'bell', -.2, [1, 3]),
        note(17, 62, .8, .2, 'wood', -.27),
        note(19, 69, .8, .17, 'wood', .26),
        note(26, 74, .9, .15, 'bell', .23, [0, 2]),
        note(33, 54, .8, .19, 'wood', -.27),
        note(35, 62, .8, .16, 'wood', .26),
        note(49, 57, .8, .2, 'wood', -.27),
        note(52, 64, .9, .17, 'wood', .26),
        note(59, 69, 1.3, .14, 'bell', -.2, [1, 3]),
      ],
      air: [
        note(15, 81, 3, .13, 'air', .32, [0, 2]),
        note(42, 78, 4, .12, 'bow', -.28, [1, 3]),
        note(60, 76, 3, .11, 'air', .3, [2]),
      ],
    },
  },
  questions: {
    title: '灯下问星', bpm: 60, beats: 64, gain: .74,
    chords: [
      chord(0, [50, 57, 64], 11, .23),
      chord(16, [55, 62, 69], 10, .2),
      chord(34, [47, 54, 62], 10, .19),
      chord(50, [50, 57, 66], 9, .2),
    ],
    notes: [
      // A small question; the lower register answers after a real pause.
      note(3, 74, 2, .28, 'felt', -.1),
      note(6, 69, 2.4, .24), note(11, 76, 2.3, .24, 'wood', .12),
      note(18, 78, 2.6, .21),
      note(25, 71, 2.8, .18, 'felt', -.12),
      note(36, 62, 2.3, .24), note(40, 66, 2.8, .21, 'wood', .1),
      note(46, 69, 2.8, .19),
      note(54, 64, 3, .18), note(59, 62, 3, .16, 'felt', .07),
    ],
    stems: {
      bass: [
        note(0, 38, 6, .22, 'felt', -.07),
        note(16, 43, 5, .19, 'wood', -.07),
        note(34, 47, 5, .18, 'felt', -.07),
        note(50, 38, 5, .2, 'felt', -.07),
      ],
      motion: [
        note(2, 57, 1, .2, 'wood', -.24),
        note(8, 64, 1, .17, 'bell', .24),
        note(20, 62, 1, .18, 'wood', -.24),
        note(23, 69, 1.2, .15, 'bell', .24, [1, 3]),
        note(35, 54, 1, .19, 'wood', -.24),
        note(43, 62, 1, .16, 'wood', .24),
        note(52, 57, 1.2, .17, 'wood', -.2),
      ],
      air: [
        note(14, 81, 3.5, .13, 'air', .3, [0, 2]),
        note(29, 79, 4, .12, 'bow', -.3, [1, 3]),
        note(57, 78, 4, .11, 'air', .27, [0, 2]),
      ],
    },
  },
  adolescence: {
    title: '留在半句话里', bpm: 54, beats: 64, gain: .64,
    chords: [
      chord(0, [47, 54, 62], 11, .2),
      chord(22, [55, 62, 69], 10, .17),
      chord(44, [50, 57, 64], 11, .18),
    ],
    notes: [
      note(4, 62, 2.7, .24), note(9, 57, 3, .19, 'felt', -.1),
      note(16, 64, 2.8, .18),
      // The expected fourth note arrives late, rather than underlining a line.
      note(28, 66, 3, .17, 'felt', .1),
      note(36, 62, 3.2, .18),
      note(48, 69, 2.7, .18, 'felt', -.08),
      note(54, 64, 3.5, .15),
    ],
    stems: {
      bass: [
        note(0, 47, 7, .2, 'bow', -.08),
        note(22, 43, 6, .18, 'bow', -.08),
        note(44, 38, 7, .19, 'bow', -.08),
      ],
      motion: [
        note(7, 54, 1.2, .17, 'wood', -.2),
        note(13, 62, 1.4, .14, 'wood', .2, [1, 3]),
        note(25, 62, 1.3, .16, 'wood', -.2),
        note(47, 57, 1.4, .16, 'wood', .2),
        note(58, 64, 1.6, .12, 'bell', -.18, [2]),
      ],
      air: [
        note(32, 74, 5, .12, 'bow', .28, [1, 3]),
        note(57, 76, 4, .1, 'air', -.26, [0, 2]),
      ],
    },
  },
  threshold: {
    title: '门的两侧', bpm: 58, beats: 64, gain: .56,
    chords: [
      chord(0, [50, 57], 10, .16),
      chord(25, [47, 54], 8, .13),
      chord(46, [50, 64], 8, .13),
    ],
    notes: [
      // A private, restrained pattern, not an argument or a danger cue.
      note(3, 62, 1.5, .22, 'wood', -.1),
      note(7, 57, 1.8, .18, 'wood', .1),
      note(15, 64, 2.1, .16),
      note(30, 66, 2.2, .15, 'wood', -.08),
      note(49, 62, 2.6, .14),
    ],
    stems: {
      bass: [
        note(0, 38, 5, .18, 'wood', -.06),
        note(25, 47, 4.5, .16, 'bow', -.06),
        note(46, 50, 5, .16, 'wood', -.06),
      ],
      motion: [
        note(11, 57, 1.1, .14, 'wood', .18, [1, 3]),
        note(33, 54, 1.3, .12, 'wood', -.18, [0, 2]),
        note(53, 64, 1.5, .1, 'wood', .18, [2]),
      ],
      air: [
        note(38, 69, 5, .1, 'bow', -.24, [1, 3]),
        note(58, 76, 3, .08, 'air', .22, [2]),
      ],
    },
  },
  distance: {
    title: '一张纸的距离', bpm: 50, beats: 64, gain: .54,
    chords: [
      chord(0, [47, 54, 62], 10, .16),
      chord(25, [55, 62], 9, .13),
      chord(46, [50, 57, 64], 8, .13),
    ],
    notes: [
      // Withdrawing the tune leaves the unfinished conversation its own space.
      note(5, 62, 3.2, .19), note(12, 57, 3.5, .15),
      note(29, 64, 3.4, .14, 'felt', -.08),
      note(41, 66, 3.3, .13),
      note(54, 62, 4, .12, 'felt', .08),
    ],
    stems: {
      bass: [
        note(0, 47, 7, .18, 'bow', -.06),
        note(25, 43, 5, .16, 'bow', -.06),
        note(46, 38, 6, .17, 'bow', -.06),
      ],
      motion: [
        note(18, 54, 1.6, .11, 'wood', -.16, [1, 3]),
        note(35, 62, 1.7, .1, 'wood', .16, [2]),
      ],
      air: [
        note(19, 69, 5, .09, 'bow', .25, [0, 2]),
        note(58, 76, 4, .08, 'air', -.22, [1, 3]),
      ],
    },
  },
  homecoming: {
    title: '风又穿堂', bpm: 58, beats: 64, gain: .72,
    chords: [
      chord(0, [50, 57, 64], 11, .22),
      chord(18, [55, 62, 69], 11, .19),
      chord(36, [47, 54, 62], 10, .18),
      chord(52, [50, 57, 64], 8, .18),
    ],
    notes: [
      // The childhood idea returns lower and slower; no triumphant cadence.
      note(3, 62, 2.8, .26), note(7, 57, 3.1, .22, 'wood', -.1),
      note(13, 64, 2.8, .22), note(19, 66, 3.4, .2, 'felt', .1),
      note(29, 62, 3, .2),
      note(39, 66, 2.8, .2, 'felt', -.08),
      note(44, 69, 3, .18),
      note(54, 64, 4, .16, 'felt', .09),
    ],
    stems: {
      bass: [
        note(0, 38, 7, .23, 'bow', -.07),
        note(18, 43, 6, .2, 'bow', -.07),
        note(36, 47, 6, .19, 'bow', -.07),
        note(52, 38, 6, .21, 'bow', -.07),
      ],
      motion: [
        note(2, 57, 1.2, .2, 'wood', -.24),
        note(10, 64, 1.2, .17, 'wood', .24),
        note(21, 62, 1.2, .18, 'wood', -.24),
        note(26, 69, 1.4, .15, 'bell', .22, [1, 3]),
        note(38, 54, 1.2, .18, 'wood', -.24),
        note(47, 62, 1.4, .15, 'wood', .24),
        note(56, 57, 1.4, .17, 'wood', -.2),
      ],
      air: [
        note(14, 78, 4, .13, 'air', .3, [0, 2]),
        note(31, 79, 4, .11, 'bow', -.28, [1, 3]),
        note(59, 76, 4, .12, 'air', .28, [0, 2]),
      ],
    },
  },
  night: {
    title: '留下的饭', bpm: 48, beats: 64, gain: .5,
    chords: [
      chord(0, [50, 57], 9, .12),
      chord(27, [55, 62], 9, .1),
      chord(49, [50, 57, 64], 8, .1),
    ],
    notes: [
      note(6, 62, 3.6, .15), note(13, 57, 3.8, .12),
      note(24, 64, 3.5, .12, 'felt', -.07),
      note(33, 66, 3.8, .11),
      note(51, 62, 4.1, .1, 'felt', .07),
    ],
    stems: {
      bass: [
        note(0, 50, 5, .16, 'bow', -.05),
        note(49, 50, 5, .16, 'felt', -.05, [0, 2]),
      ],
      motion: [
        note(30, 62, 1.6, .09, 'wood', .16, [1, 3]),
      ],
      air: [
        note(40, 69, 5, .08, 'bow', -.2, [1, 3]),
      ],
    },
  },
  afterglow: {
    title: '光还在这里', bpm: 48, beats: 32, gain: .5,
    chords: [chord(0, [50, 57, 64], 9, .12), chord(19, [57, 64], 7, .09)],
    notes: [
      note(4, 62, 3.8, .14),
      note(11, 57, 4.1, .11, 'felt', -.06),
      note(22, 64, 4.2, .1, 'felt', .06),
    ],
    stems: {
      bass: [note(0, 50, 5, .16, 'bow', -.05, [0, 2])],
      motion: [note(16, 64, 1.6, .09, 'wood', .15, [1, 3])],
      air: [note(25, 69, 5, .08, 'air', -.22, [2])],
    },
  },
  departure: {
    title: '箱子里的一盏灯', bpm: 52, beats: 64, gain: .68,
    chords: [
      chord(0, [47, 54, 64], 11, .21),
      chord(18, [43, 55, 62], 10, .18),
      chord(36, [50, 57, 64], 11, .2),
      chord(52, [45, 57, 64], 9, .17),
    ],
    notes: [
      note(2, 62, 2.7, .27, 'felt', -.12),
      note(7, 57, 3, .22, 'wood', .12),
      note(13, 64, 2.6, .23, 'felt', -.08),
      note(21, 66, 3.2, .21, 'felt', .1),
      note(29, 59, 3.5, .19, 'bow', -.16),
      note(39, 62, 3.2, .22, 'felt', .08),
      note(45, 69, 3, .18, 'wood', -.1, [0, 2]),
      note(55, 64, 4.2, .17, 'felt', .1),
      note(60, 66, 2.6, .13, 'bell', -.12, [1, 3]),
    ],
    stems: {
      bass: [
        note(0, 47, 7, .22, 'bow', -.07),
        note(18, 43, 6, .2, 'bow', -.07),
        note(36, 38, 7, .21, 'bow', -.07),
        note(52, 45, 6, .19, 'bow', -.07),
      ],
      motion: [
        note(4, 54, 1.3, .19, 'wood', -.23),
        note(10, 62, 1.3, .16, 'wood', .23),
        note(24, 55, 1.4, .17, 'wood', -.23),
        note(33, 62, 1.5, .14, 'bell', .21, [1, 3]),
        note(40, 57, 1.3, .18, 'wood', -.23),
        note(49, 64, 1.5, .15, 'wood', .23),
        note(57, 57, 1.6, .14, 'wood', -.2, [0, 2]),
      ],
      air: [
        note(16, 74, 4.5, .13, 'bow', .3, [1, 3]),
        note(31, 71, 4, .11, 'air', -.28, [0, 2]),
        note(58, 76, 4.5, .12, 'air', .28, [1, 2, 3]),
      ],
    },
  },
  sunrise: {
    title: '晨风把远方吹亮', bpm: 58, beats: 64, gain: .84,
    chords: [
      chord(0, [50, 57, 64], 12, .23),
      chord(16, [50, 57, 66], 12, .25),
      chord(32, [43, 62, 69], 12, .22),
      chord(48, [45, 62, 64], 12, .21),
    ],
    notes: [
      note(2, 74, 3.2, .27, 'air', -.2),
      note(8, 69, 3.6, .23, 'felt', .12),
      note(14, 76, 3.1, .25, 'bow', -.16),
      note(21, 78, 4.2, .26, 'air', .18),
      note(29, 81, 3.3, .2, 'bell', -.13, [1, 3]),
      note(36, 79, 3.6, .24, 'bow', .15),
      note(43, 78, 3.6, .21, 'air', -.18),
      note(51, 76, 4.2, .22, 'felt', .1),
      note(58, 74, 4.5, .19, 'air', -.12),
    ],
    stems: {
      bass: [
        note(0, 38, 8, .24, 'bow', -.08),
        note(16, 50, 7, .22, 'bow', -.08),
        note(32, 43, 7, .22, 'bow', -.08),
        note(48, 45, 8, .21, 'bow', -.08),
      ],
      motion: [
        note(1, 57, 1.2, .21, 'wood', -.28),
        note(5, 64, 1.2, .17, 'wood', .26),
        note(17, 57, 1.2, .22, 'wood', -.28),
        note(20, 66, 1.2, .18, 'wood', .26),
        note(25, 69, 1.4, .16, 'bell', -.22, [1, 3]),
        note(33, 62, 1.3, .2, 'wood', -.28),
        note(39, 69, 1.3, .17, 'wood', .26),
        note(49, 62, 1.3, .19, 'wood', -.28),
        note(54, 64, 1.5, .16, 'wood', .26),
      ],
      air: [
        note(6, 81, 6, .17, 'bow', .36, [0, 2]),
        note(24, 86, 6, .17, 'air', -.34, [1, 2, 3]),
        note(41, 83, 5, .14, 'bow', .32, [0, 2]),
        note(56, 81, 6, .15, 'air', -.32, [1, 3]),
      ],
    },
  },
  dormitory: {
    title: '四张床的新日常', bpm: 64, beats: 64, gain: .76,
    chords: [
      chord(0, [54, 62, 69], 10, .23),
      chord(16, [55, 62, 69], 10, .21),
      chord(32, [52, 59, 66], 10, .2),
      chord(48, [50, 57, 64], 10, .22),
    ],
    notes: [
      note(2, 62, 1.8, .29, 'wood', -.16),
      note(5, 69, 1.9, .24, 'felt', .12),
      note(9, 64, 1.8, .25, 'wood', -.1),
      note(13, 66, 2.4, .23, 'felt', .1),
      note(20, 67, 2, .24, 'wood', -.14),
      note(24, 69, 2.3, .21, 'felt', .14),
      note(29, 74, 2.4, .19, 'bell', -.1, [0, 2]),
      note(36, 71, 2.4, .22, 'wood', -.13),
      note(42, 66, 2.4, .2, 'felt', .1),
      note(51, 64, 2.4, .22, 'wood', -.12),
      note(57, 62, 3.2, .19, 'felt', .1),
      note(61, 69, 1.7, .14, 'bell', .18, [1, 3]),
    ],
    stems: {
      bass: [
        note(0, 42, 4, .23, 'wood', -.07),
        note(16, 43, 4, .21, 'wood', -.07),
        note(32, 40, 4, .2, 'wood', -.07),
        note(48, 38, 5, .22, 'wood', -.07),
      ],
      motion: [
        note(1, 54, .8, .22, 'wood', -.27),
        note(3, 62, .8, .18, 'wood', .25),
        note(7, 69, .8, .16, 'bell', -.2, [1, 3]),
        note(17, 55, .8, .2, 'wood', -.27),
        note(21, 62, .8, .17, 'wood', .25),
        note(27, 69, .9, .15, 'bell', .22, [0, 2]),
        note(33, 59, .8, .2, 'wood', -.27),
        note(38, 66, .9, .16, 'wood', .25),
        note(49, 57, .8, .21, 'wood', -.27),
        note(54, 64, .9, .17, 'wood', .25),
      ],
      air: [
        note(11, 78, 3.5, .12, 'air', .3, [0, 2]),
        note(31, 79, 3.5, .11, 'bow', -.28, [1, 3]),
        note(59, 76, 3.5, .11, 'air', .28, [2]),
      ],
    },
  },
  lamplight: {
    title: '熄灯以后还亮着', bpm: 50, beats: 64, gain: .5,
    chords: [
      chord(0, [47, 54, 62], 9, .14),
      chord(24, [43, 55, 62], 9, .12),
      chord(46, [50, 57, 64], 9, .13),
    ],
    notes: [
      note(5, 62, 3.4, .19, 'felt', -.08),
      note(12, 57, 3.8, .15, 'felt', .06),
      note(22, 64, 3.4, .15, 'felt', -.06),
      note(33, 66, 4, .14, 'bow', .1),
      note(47, 62, 3.8, .14, 'felt', -.07),
      note(57, 59, 4.5, .12, 'felt', .06),
    ],
    stems: {
      bass: [
        note(0, 47, 6, .17, 'bow', -.05),
        note(24, 43, 5, .16, 'bow', -.05, [1, 3]),
        note(46, 50, 5.5, .16, 'felt', -.05),
      ],
      motion: [
        note(17, 54, 1.6, .11, 'wood', -.16, [1, 3]),
        note(40, 62, 1.6, .1, 'wood', .16, [0, 2]),
      ],
      air: [
        note(28, 74, 5, .1, 'bow', .23, [1, 3]),
        note(60, 69, 3, .08, 'air', -.2, [2]),
      ],
    },
  },
  rainletter: {
    title: '雨声里的那句问候', bpm: 54, beats: 64, gain: .64,
    chords: [
      chord(0, [52, 59, 66], 11, .2),
      chord(18, [47, 54, 62], 10, .18),
      chord(36, [55, 62, 69], 11, .2),
      chord(52, [50, 57, 64], 10, .2),
    ],
    notes: [
      note(3, 64, 2.8, .24, 'felt', -.1),
      note(9, 59, 3.4, .2, 'felt', .08),
      note(16, 66, 3.2, .21, 'bow', -.14),
      note(24, 62, 3.5, .2, 'felt', .08),
      note(32, 64, 3.2, .18, 'bell', -.1, [1, 3]),
      note(39, 67, 3.1, .23, 'felt', -.08),
      note(45, 69, 3.4, .21, 'bow', .14),
      note(54, 66, 3.7, .2, 'felt', -.08),
      note(60, 64, 2.8, .16, 'felt', .08),
    ],
    stems: {
      bass: [
        note(0, 40, 7, .22, 'bow', -.07),
        note(18, 47, 6, .2, 'bow', -.07),
        note(36, 43, 7, .21, 'bow', -.07),
        note(52, 38, 7, .21, 'bow', -.07),
      ],
      motion: [
        note(2, 59, 1.1, .18, 'wood', -.24),
        note(7, 66, 1.2, .15, 'bell', .23),
        note(20, 54, 1.2, .17, 'wood', -.24),
        note(29, 62, 1.3, .14, 'bell', .23, [1, 3]),
        note(38, 62, 1.2, .18, 'wood', -.24),
        note(49, 69, 1.3, .15, 'bell', .23),
        note(56, 57, 1.4, .16, 'wood', -.22),
      ],
      air: [
        note(13, 78, 5, .13, 'bow', .3, [0, 2]),
        note(30, 74, 5, .11, 'air', -.28, [1, 3]),
        note(47, 79, 4, .13, 'bow', .28, [1, 2, 3]),
        note(59, 76, 4, .12, 'air', -.26, [0, 2]),
      ],
    },
  },
  onward: {
    title: '带着晨光出门', bpm: 62, beats: 64, gain: .8,
    chords: [
      chord(0, [50, 57, 64], 11, .24),
      chord(16, [55, 62, 69], 11, .22),
      chord(32, [47, 54, 64], 10, .2),
      chord(48, [45, 62, 64], 11, .21),
    ],
    notes: [
      note(2, 62, 2.1, .29, 'felt', -.1),
      note(6, 69, 2.3, .25, 'wood', .12),
      note(11, 64, 2.2, .25, 'felt', -.08),
      note(16, 66, 3, .24, 'bow', .14),
      note(24, 74, 2.7, .22, 'felt', -.1),
      note(29, 71, 2.8, .2, 'wood', .12),
      note(36, 69, 3, .22, 'felt', -.08),
      note(43, 66, 3, .2, 'wood', .1),
      note(51, 64, 3.2, .2, 'felt', -.08),
      note(58, 69, 3.7, .19, 'bow', .12),
      note(62, 76, 1.5, .13, 'bell', -.16, [1, 3]),
    ],
    stems: {
      bass: [
        note(0, 38, 6, .24, 'bow', -.07),
        note(16, 43, 6, .22, 'bow', -.07),
        note(32, 47, 6, .2, 'bow', -.07),
        note(48, 45, 7, .21, 'bow', -.07),
      ],
      motion: [
        note(1, 57, 1, .22, 'wood', -.27),
        note(4, 64, 1, .18, 'wood', .25),
        note(9, 69, 1.1, .16, 'bell', -.22, [0, 2]),
        note(17, 62, 1, .2, 'wood', -.27),
        note(22, 69, 1.1, .17, 'wood', .25),
        note(33, 54, 1, .2, 'wood', -.27),
        note(39, 64, 1.1, .17, 'wood', .25),
        note(49, 62, 1.1, .2, 'wood', -.27),
        note(55, 64, 1.2, .16, 'wood', .25),
        note(61, 69, 1.4, .14, 'bell', -.2, [1, 3]),
      ],
      air: [
        note(13, 78, 4.5, .15, 'bow', .32, [0, 2]),
        note(27, 81, 4, .13, 'air', -.3, [1, 3]),
        note(45, 76, 4.5, .14, 'bow', .28, [0, 2]),
        note(59, 81, 4, .12, 'air', -.28, [1, 2, 3]),
      ],
    },
  },
};
