/* eslint-disable max-lines-per-function */
import {render, RenderResult} from '@testing-library/angular';
import {PlayableTimeService} from '../../services/playable-time.service';
import {VideoEventService} from '../../services/video-event.service';
import {VideoStateService} from '../../services/video-state.service';
import {MediaKeyboardControllerDirective} from './media-keyboard-controller.directive';

describe('MediaKeyboardControllerDirective', () => {
  let view: RenderResult<any>;
  let videoEventService: VideoEventService;

  beforeEach(async () => {
    view = await render(
      `<div
      [currentTimeSec]="currentTimeSec"
      [playableSections]="playableSections"
      [ignoreEvent]="ignoreEvent"
      mediaKeyboardController>
      </div>`,
      {
        imports: [MediaKeyboardControllerDirective],
        providers: [PlayableTimeService, VideoStateService, VideoEventService],
        componentProperties: {
          currentTimeSec: 0,
          playableSections: [],
          ignoreEvent: false,
        },
      }
    );

    videoEventService = view.fixture.componentRef.injector.get(VideoEventService);
    vi.spyOn(videoEventService, 'pressArrowBtn');
    vi.spyOn(videoEventService, 'pressMediaControlBtn');
  });

  it('Space 또는 KeyM 클릭 시, 이벤트 발생', () => {
    const event = new KeyboardEvent('keydown', {code: 'Space'});

    window.dispatchEvent(event);

    expect(videoEventService.pressMediaControlBtn).toHaveBeenCalledWith('Space');

    const event2 = new KeyboardEvent('keydown', {code: 'KeyM'});

    window.dispatchEvent(event2);
    expect(videoEventService.pressMediaControlBtn).toHaveBeenCalledWith('KeyM');
  });

  it('좌우 화살표 클릭 시, 이벤트 발생', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowLeft'});

    window.dispatchEvent(event);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('left', -1);

    const event2 = new KeyboardEvent('keydown', {code: 'ArrowRight'});

    window.dispatchEvent(event2);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('right', 1);
  });

  it('playableSections 이 비어있을 경우 이벤트 발생하지 않음', () => {
    const event = new KeyboardEvent('keydown', {code: 'ArrowUp'});

    window.dispatchEvent(event);

    expect(videoEventService.pressArrowBtn).not.toHaveBeenCalled();
  });

  it('구간이 하나일 경우 위 화살표 클릭 시, 구간 처음으로 이동. 아래 화살표 클릭 시, 구간 끝으로 이동', () => {
    view.rerender({
      componentProperties: {
        currentTimeSec: 5,
        playableSections: [{id: 0, startTimeSec: 0, endTimeSec: 10}],
        ignoreEvent: false,
      },
    });

    const event = new KeyboardEvent('keydown', {code: 'ArrowUp'});

    window.dispatchEvent(event);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('up', 0);

    const event2 = new KeyboardEvent('keydown', {code: 'ArrowDown'});

    window.dispatchEvent(event2);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('down', 10);
  });

  it('구간이 두 개 이상일 경우 현재 구간 처음에서 위 화살표 클릭 시, 이전 구간 끝 지점으로 이동.', () => {
    view.rerender({
      componentProperties: {
        currentTimeSec: 20,
        playableSections: [
          {id: 0, startTimeSec: 0, endTimeSec: 10},
          {id: 1, startTimeSec: 20, endTimeSec: 40},
        ],
        ignoreEvent: false,
      },
    });

    const event = new KeyboardEvent('keydown', {code: 'ArrowUp'});

    window.dispatchEvent(event);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('up', 10);
  });

  it('구간이 두 개 이상일 경우 현재 구간 끝에서 아래 화살표 클릭 시, 다음 구간 처음으로 이동.', () => {
    view.rerender({
      componentProperties: {
        currentTimeSec: 10,
        playableSections: [
          {id: 0, startTimeSec: 0, endTimeSec: 10},
          {id: 1, startTimeSec: 20, endTimeSec: 40},
        ],
        ignoreEvent: false,
      },
    });

    const event = new KeyboardEvent('keydown', {code: 'ArrowDown'});

    window.dispatchEvent(event);

    expect(videoEventService.pressArrowBtn).toHaveBeenCalledWith('down', 20);
  });
});
