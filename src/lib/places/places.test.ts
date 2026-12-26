import { describe, expect, it } from 'vitest';
import { parsePlaces, placeKey, rankPlaces, whereText } from './index';

const list = parsePlaces("Ani Ramen House\td\t9\tMontclair NJ;Jersey City NJ;Summit NJ\nAnita's Nail Bar\to\t1\tAustin TX\nBad line\nJoe's Pizza\td\t200\t\n");

describe('places', () => {
  it('reads lines and skips broken ones', () => {
    expect(list.map(p => [p.name, p.kind, p.count])).toEqual([['Ani Ramen House', 'dining', 9], ["Anita's Nail Bar", 'other', 1], ["Joe's Pizza", 'dining', 200]]);
    expect(list[0].towns[0]).toBe('Montclair, NJ');
  });
  it('ignores apostrophes, accents, spaces and "The"', () => { expect(placeKey("The Joe’s Café & Bar")).toBe('joescafebar'); expect(placeKey('Thebes')).toBe('thebes'); });
  it('finds a place however it is typed', () => {
    expect(rankPlaces(list, 'ani ram')[0].name).toBe('Ani Ramen House'); expect(rankPlaces(list, 'joes pizza')[0].name).toBe("Joe's Pizza"); expect(rankPlaces(list, 'zzz')).toEqual([]);
  });
  it('says where', () => { expect(whereText(list[0])).toBe('Montclair, NJ · Jersey City, NJ and 7 more towns'); expect(whereText(list[1])).toBe('Austin, TX'); });
});
