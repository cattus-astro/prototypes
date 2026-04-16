import {PlayableTimeService} from './playable-time.service';

describe('[PlayableTimeService] getProximityTimeSec', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test(`getProximityTimeSec(10, [{startTimeSec: 0, endTimeSec: 100}]) => 10`, () => {
    expect(playableTimeService.calcProximityTimeSec(10, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(10);
  });

  test(`getProximityTimeSec(010, [{startTimeSec: 0, endTimeSec: 100}]) => 100`, () => {
    expect(playableTimeService.calcProximityTimeSec(100, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(100);
  });

  test(`getProximityTimeSec(10, [{startTimeSec: 50, endTimeSec: 100}]) => 50`, () => {
    expect(playableTimeService.calcProximityTimeSec(10, [{id: 0, startTimeSec: 50, endTimeSec: 100}])).toBe(50);
  });

  test(`getProximityTimeSec(2, [{startTimeSec: 5, endTimeSec: 100}]) => 5`, () => {
    expect(playableTimeService.calcProximityTimeSec(2, [{id: 0, startTimeSec: 5, endTimeSec: 100}])).toBe(5);
  });

  test(`getProximityTimeSec(110, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 150, endTimeSec: 200}], 'close') => 100`, () => {
    expect(
      playableTimeService.calcProximityTimeSec(
        110,
        [
          {id: 0, startTimeSec: 0, endTimeSec: 100},
          {id: 1, startTimeSec: 150, endTimeSec: 200},
        ],
        'close'
      )
    ).toBe(100);
  });

  test(`getProximityTimeSec(110, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 150, endTimeSec: 200}], 'max') => 150`, () => {
    expect(
      playableTimeService.calcProximityTimeSec(
        110,
        [
          {id: 0, startTimeSec: 0, endTimeSec: 100},
          {id: 1, startTimeSec: 150, endTimeSec: 200},
        ],
        'max'
      )
    ).toBe(150);
  });

  test(`getProximityTimeSec(110, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 150, endTimeSec: 200}]) => 155`, () => {
    expect(
      playableTimeService.calcProximityTimeSec(155, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 150, endTimeSec: 200},
      ])
    ).toBe(155);
  });

  test(`getProximityTimeSec(140, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 150, endTimeSec: 200}]) => 150`, () => {
    expect(
      playableTimeService.calcProximityTimeSec(140, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 150, endTimeSec: 200},
      ])
    ).toBe(150);
  });

  test(`getProximityTimeSec(250, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 150, endTimeSec: 200}]) => 200`, () => {
    expect(
      playableTimeService.calcProximityTimeSec(250, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 150, endTimeSec: 200},
      ])
    ).toBe(200);
  });
});

describe('[PlayableTimeService] calcTotalActiveTime', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('calcTotalActiveTime(0, [{startTimeSec: 0, endTimeSec: 100}]) => 0', () => {
    expect(playableTimeService.calcTotalActiveTime(0, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(0);
  });

  test('calcTotalActiveTime(50, [{startTimeSec: 0, endTimeSec: 100}]) => 50', () => {
    expect(playableTimeService.calcTotalActiveTime(50, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(50);
  });

  test('calcTotalActiveTime(150, [{startTimeSec: 0, endTimeSec: 100}]) => 100', () => {
    expect(playableTimeService.calcTotalActiveTime(150, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(100);
  });

  test('calcTotalActiveTime(300, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 100', () => {
    expect(
      playableTimeService.calcTotalActiveTime(300, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(100);
  });

  test('calcTotalActiveTime(800, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 100', () => {
    expect(
      playableTimeService.calcTotalActiveTime(800, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(100);
  });

  test('calcTotalActiveTime(950, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 250', () => {
    expect(
      playableTimeService.calcTotalActiveTime(950, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(250);
  });

  test('calcTotalActiveTime(1300, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 300', () => {
    expect(
      playableTimeService.calcTotalActiveTime(1300, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(300);
  });

  test('calcTotalActiveTime(950, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 250', () => {
    expect(
      playableTimeService.calcTotalActiveTime(950, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(250);
  });
});

describe('[PlayableTimeService] convertActiveSectionWidthToTime', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('convertActiveSectionWidthToTime(200, [{startTimeSec: 0, endTimeSec: 100}]) => 100', () => {
    expect(playableTimeService.convertActiveSectionTime(200, [{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(100);
  });

  test('convertActiveSectionWidthToTime(200, [{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 800, endTimeSec: 1000},]) => 900', () => {
    expect(
      playableTimeService.convertActiveSectionTime(200, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(900);
  });

  test('convertActiveSectionWidthToTime(200, [{startTimeSec: 100, endTimeSec: 150}]) => 150', () => {
    expect(playableTimeService.convertActiveSectionTime(200, [{id: 0, startTimeSec: 100, endTimeSec: 150}])).toBe(150);
  });

  test('convertActiveSectionWidthToTime(300, [{startTimeSec: 0, endTimeSec: 100},{startTimeSec: 800, endTimeSec: 1000},]) => 1000', () => {
    expect(
      playableTimeService.convertActiveSectionTime(300, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 800, endTimeSec: 1000},
      ])
    ).toBe(1000);
  });

  test('convertActiveSectionWidthToTime(27, [{startTimeSec: 100, endTimeSec: 500},{startTimeSec: 1000, endTimeSec: 1500},]) => 127', () => {
    expect(
      playableTimeService.convertActiveSectionTime(27, [
        {id: 0, startTimeSec: 100, endTimeSec: 500},
        {id: 1, startTimeSec: 1000, endTimeSec: 1500},
      ])
    ).toBe(127);
  });
});

describe('[PlayableTimeService] percentageToWidth', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('percentageToWidth(50, [{startTimeSec: 0, endTimeSec: 100},{startTimeSec: 300, endTimeSec: 500},]) => 150', () => {
    expect(
      playableTimeService.percentageToSec(50, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 300, endTimeSec: 500},
      ])
    ).toBe(150);
  });

  test('percentageToWidth(30, [{startTimeSec: 0, endTimeSec: 100},{startTimeSec: 300, endTimeSec: 500},]) => 90', () => {
    expect(
      playableTimeService.percentageToSec(30, [
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 300, endTimeSec: 500},
      ])
    ).toBe(90);
  });
});

describe('[PlayableTimeService] mergePlayableSections', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 100}]) => [{startTimeSec: 0, endTimeSec: 100}]', () => {
    expect(playableTimeService.mergePlayableSections([{id: 0, startTimeSec: 0, endTimeSec: 100}])).toStrictEqual([
      {id: 0, startTimeSec: 0, endTimeSec: 100},
    ]);
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 100, endTimeSec: 200}]) => [{startTimeSec: 0, endTimeSec: 200}]', () => {
    expect(
      playableTimeService.mergePlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 100, endTimeSec: 200},
      ])
    ).toStrictEqual([{id: 0, startTimeSec: 0, endTimeSec: 200}]);
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 99}, {startTimeSec: 100, endTimeSec: 200}]) => [{startTimeSec: 0, endTimeSec: 200}]', () => {
    expect(
      playableTimeService.mergePlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 99},
        {id: 1, startTimeSec: 100, endTimeSec: 200},
      ])
    ).toStrictEqual([{id: 0, startTimeSec: 0, endTimeSec: 200}]);
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 99.5}, {startTimeSec: 100, endTimeSec: 200}]) => [{startTimeSec: 0, endTimeSec: 200}]', () => {
    expect(
      playableTimeService.mergePlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 99.5},
        {id: 1, startTimeSec: 100, endTimeSec: 200},
      ])
    ).toStrictEqual([{id: 0, startTimeSec: 0, endTimeSec: 200}]);
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 99}, {startTimeSec: 101, endTimeSec: 200}]) => [{startTimeSec: 0, endTimeSec: 99}, {startTimeSec: 101, endTimeSec: 200}]', () => {
    expect(
      playableTimeService.mergePlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 99},
        {id: 1, startTimeSec: 101, endTimeSec: 200},
      ])
    ).toStrictEqual([
      {id: 0, startTimeSec: 0, endTimeSec: 99},
      {id: 1, startTimeSec: 101, endTimeSec: 200},
    ]);
  });

  test('mergePlayableSections([{startTimeSec: 0, endTimeSec: 60}, {startTimeSec: 100, endTimeSec: 200}]) => [{startTimeSec: 0, endTimeSec: 60}, {startTimeSec: 100, endTimeSec: 200}]', () => {
    expect(
      playableTimeService.mergePlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 60},
        {id: 1, startTimeSec: 100, endTimeSec: 200},
      ])
    ).toStrictEqual([
      {id: 0, startTimeSec: 0, endTimeSec: 60},
      {id: 1, startTimeSec: 100, endTimeSec: 200},
    ]);
  });
});

describe('[PlayableTimeService] findIntersection', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 0, endTimeSec: 100}) => [{startTimeSec: 0, endTimeSec: 100}]', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 0,
        endTimeSec: 100,
      })
    ).toStrictEqual([{startTimeSec: 0, endTimeSec: 100}]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 50, endTimeSec: 100}) => [{startTimeSec: 50, endTimeSec: 100}]', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 50,
        endTimeSec: 100,
      })
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 100}]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 50, endTimeSec: 150}) => [{startTimeSec: 50, endTimeSec: 100}]', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 50,
        endTimeSec: 150,
      })
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 100}]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 50, endTimeSec: 150}) => [{startTimeSec: 50, endTimeSec: 100}]', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 50,
        endTimeSec: 150,
      })
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 100}]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 150, endTimeSec: 200}) => []', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 150,
        endTimeSec: 200,
      })
    ).toStrictEqual([]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 100}], {startTimeSec: 50, endTimeSec: 60}) => [{startTimeSec: 50, endTimeSec: 60}]', () => {
    expect(
      playableTimeService.findIntersection([{id: 0, startTimeSec: 0, endTimeSec: 100}], {
        startTimeSec: 50,
        endTimeSec: 60,
      })
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 60}]);
  });

  test('findIntersection([{startTimeSec: 0, endTimeSec: 20}], {startTimeSec: 50, endTimeSec: 100}) => [{startTimeSec: 10, endTimeSec: 20}, {startTimeSec: 50, endTimeSec: 70}]', () => {
    expect(
      playableTimeService.findIntersection(
        [
          {id: 0, startTimeSec: 0, endTimeSec: 20},
          {id: 1, startTimeSec: 50, endTimeSec: 100},
        ],
        {
          startTimeSec: 10,
          endTimeSec: 70,
        }
      )
    ).toStrictEqual([
      {startTimeSec: 10, endTimeSec: 20},
      {startTimeSec: 50, endTimeSec: 70},
    ]);
  });
});

describe('[PlayableTimeService] subtractSection', () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test('subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 100}]) => []', () => {
    expect(
      playableTimeService.subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 100}])
    ).toStrictEqual([]);
  });

  test('subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 50}]) => [{startTimeSec: 50, endTimeSec: 100}]', () => {
    expect(
      playableTimeService.subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 50}])
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 100}]);
  });

  test('subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 50, endTimeSec: 100}]) => [{startTimeSec: 0, endTimeSec: 50}]', () => {
    expect(
      playableTimeService.subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 50, endTimeSec: 100}])
    ).toStrictEqual([{startTimeSec: 0, endTimeSec: 50}]);
  });

  test('subtractSection({startTimeSec: 20, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 200}]) => []', () => {
    expect(
      playableTimeService.subtractSection({startTimeSec: 20, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 200}])
    ).toStrictEqual([]);
  });

  test('subtractSection({startTimeSec: 0, endTimeSec: 100}, [{startTimeSec: 0, endTimeSec: 50}, {startTimeSec: 60, endTimeSec: 100}]) => [{startTimeSec: 50, endTimeSec: 60}]', () => {
    expect(
      playableTimeService.subtractSection({startTimeSec: 0, endTimeSec: 100}, [
        {startTimeSec: 0, endTimeSec: 50},
        {startTimeSec: 60, endTimeSec: 100},
      ])
    ).toStrictEqual([{startTimeSec: 50, endTimeSec: 60}]);
  });
});

describe(`[${PlayableTimeService.name}] ${PlayableTimeService.prototype.getContainingSectionIdx.name}`, () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test(`${PlayableTimeService.prototype.getContainingSectionIdx.name}([{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 110, endTimeSec:200}], 50) => {startTimeSec: 0, endTimeSec: 100}`, () => {
    expect(
      playableTimeService.getContainingSectionIdx(
        [
          {id: 0, startTimeSec: 0, endTimeSec: 100},
          {id: 1, startTimeSec: 110, endTimeSec: 200},
        ],
        50
      )
    ).toBe(0);
  });

  test(`${PlayableTimeService.prototype.getContainingSectionIdx.name}([{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 110, endTimeSec:200}], 155) => {startTimeSec: 110, endTimeSec: 200}`, () => {
    expect(
      playableTimeService.getContainingSectionIdx(
        [
          {id: 0, startTimeSec: 0, endTimeSec: 100},
          {id: 1, startTimeSec: 110, endTimeSec: 200},
        ],
        155
      )
    ).toBe(1);
  });

  test(`${PlayableTimeService.prototype.getContainingSectionIdx.name}([{startTimeSec: 50, endTimeSec: 100}, {startTimeSec: 110, endTimeSec:200}], 20) => null`, () => {
    expect(
      playableTimeService.getContainingSectionIdx(
        [
          {id: 0, startTimeSec: 50, endTimeSec: 100},
          {id: 1, startTimeSec: 110, endTimeSec: 200},
        ],
        20
      )
    ).toBe(-1);
  });
});

describe(`[${PlayableTimeService.name}] ${PlayableTimeService.prototype.sumPlayableSections.name}`, () => {
  let playableTimeService: PlayableTimeService;

  beforeEach(() => {
    playableTimeService = new PlayableTimeService();
  });

  test(`${PlayableTimeService.prototype.sumPlayableSections.name}([{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 110, endTimeSec:200}]) => 190`, () => {
    expect(
      playableTimeService.sumPlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 110, endTimeSec: 200},
      ])
    ).toBe(190);
  });

  test(`${PlayableTimeService.prototype.sumPlayableSections.name}([{startTimeSec: 0, endTimeSec: 100}, {startTimeSec: 101, endTimeSec:200}, {startTimeSec: 201, endTimeSec:300}]) => 300`, () => {
    expect(
      playableTimeService.sumPlayableSections([
        {id: 0, startTimeSec: 0, endTimeSec: 100},
        {id: 1, startTimeSec: 101, endTimeSec: 200},
        {id: 2, startTimeSec: 201, endTimeSec: 300},
      ])
    ).toBe(300);
  });

  test(`${PlayableTimeService.prototype.sumPlayableSections.name}([{startTimeSec: 0, endTimeSec: 100}]) => 100`, () => {
    expect(playableTimeService.sumPlayableSections([{id: 0, startTimeSec: 0, endTimeSec: 100}])).toBe(100);
  });

  test(`${PlayableTimeService.prototype.sumPlayableSections.name}([]) => 0`, () => {
    expect(playableTimeService.sumPlayableSections([])).toBe(0);
  });
});
