import { frameNumbersToLoad } from './frameNumbersToLoad';

describe('frameNumbersToLoad', () => {
  it('returns every frame in stored order when no subset is requested', () => {
    expect(frameNumbersToLoad(4)).toEqual([1, 2, 3, 4]);
  });

  it('keeps a requested subset that is in range', () => {
    expect(frameNumbersToLoad(6, [2, 4, 6])).toEqual([2, 4, 6]);
  });

  it('drops frame numbers outside the instance', () => {
    expect(frameNumbersToLoad(3, [0, 2, 9])).toEqual([2]);
  });
});
