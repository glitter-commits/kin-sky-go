/**
 * Fictional people for layout checks and screenshots.
 * This module must not import the bundled family.
 */

function person(partial) {
  return {
    sex: '',
    birthPrecision: 'day',
    birthTime: '',
    birthPlace: '',
    deathDate: '',
    deathPrecision: 'unknown',
    notes: 'Fictional sample',
    photo: '',
    parentIds: [],
    partnerId: null,
    sample: true,
    ...partial,
  };
}

/** A small invented family. Dates and places are not taken from the bundled tree. */
export function sampleFamily() {
  return [
    person({
      id: 'sample_rowan',
      name: 'Rowan Hale',
      sex: 'M',
      birthDate: '1952-04-12',
      birthTime: '08:15',
      birthPlace: 'Cedar Bay',
      partnerId: 'sample_june',
      samplePillars: 'Wood Dragon, Fire Horse, Metal Ox, Water Rat',
    }),
    person({
      id: 'sample_june',
      name: 'June Hale',
      sex: 'F',
      birthDate: '1954-09-03',
      birthTime: '16:40',
      birthPlace: 'Cedar Bay',
      partnerId: 'sample_rowan',
      samplePillars: 'Wood Horse, Earth Monkey, Fire Dog, Metal Tiger',
    }),
    person({
      id: 'sample_avery',
      name: 'Avery Hale',
      sex: 'M',
      birthDate: '1978-01-19',
      birthPlace: 'Cedar Bay',
      parentIds: ['sample_rowan', 'sample_june'],
    }),
    person({
      id: 'sample_casey',
      name: 'Casey Hale',
      sex: 'F',
      birthDate: '1980-06-21',
      birthTime: '14:30',
      birthPlace: 'Harbor City',
      parentIds: ['sample_rowan', 'sample_june'],
      partnerId: 'sample_morgan',
      samplePillars: 'Metal Monkey, Earth Goat, Wood Tiger, Fire Snake',
    }),
    person({
      id: 'sample_morgan',
      name: 'Morgan Hale',
      sex: 'M',
      birthDate: '1981-02-11',
      birthTime: '19:05',
      birthPlace: 'North Ferry',
      partnerId: 'sample_casey',
      samplePillars: 'Metal Rooster, Water Ox, Earth Rabbit, Wood Pig',
    }),
    person({
      id: 'sample_quinn',
      name: 'Quinn Hale',
      sex: 'F',
      birthDate: '2010-11-02',
      birthTime: '06:40',
      birthPlace: 'Harbor City',
      parentIds: ['sample_casey', 'sample_morgan'],
      samplePillars: 'Metal Tiger, Water Pig, Earth Dog, Wood Rabbit',
    }),
  ];
}
