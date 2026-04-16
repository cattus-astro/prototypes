import {Directive, HostListener, input} from '@angular/core';
import {findIndex} from 'lodash-es';
import {PlayableTimeService} from '../../services/playable-time.service';
import {VideoEventService} from '../../services/video-event.service';

@Directive({
  selector: '[mediaKeyboardController]',
  standalone: true,
})
export class MediaKeyboardControllerDirective {
  @HostListener('window:keydown', ['$event'])
  protected onKeyDown(event: KeyboardEvent): void {
    const {code} = event;
    const usingCode = ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyM'];

    if (!usingCode.includes(code) || this.ignoreEvent()) {
      return;
    }

    event.preventDefault();

    if (code === 'Space' || code === 'KeyM') {
      this.videoEventService.pressMediaControlBtn(code);
    } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      this.videoEventService.pressArrowBtn(
        code === 'ArrowLeft' ? 'left' : 'right',
        this.currentTimeSec() + (code === 'ArrowLeft' ? -1 : 1)
      );
    } else if (code === 'ArrowUp' || (code === 'ArrowDown' && this.playableSections().length > 0)) {
      this.onPressVerticalArrowBtn(code === 'ArrowUp' ? 'up' : 'down');
    }
  }

  currentTimeSec = input.required<number>();
  playableSections = input.required<VideoEditor.PlayableSection[]>();
  ignoreEvent = input<boolean>(false);

  constructor(
    private playableTimeService: PlayableTimeService,
    private videoEventService: VideoEventService
  ) {}

  private onPressVerticalArrowBtn(direction: 'up' | 'down'): void {
    if (!this.playableTimeService.isInPlayableSection(this.currentTimeSec(), this.playableSections())) {
      return;
    }

    const currentSectionIdx = findIndex(
      this.playableSections(),
      ({startTimeSec, endTimeSec}) => startTimeSec <= this.currentTimeSec() && this.currentTimeSec() <= endTimeSec
    );

    if (currentSectionIdx < 0) {
      return;
    }

    const currentSection = this.playableSections()[currentSectionIdx];

    let resultTimeSec = 0;

    if (currentSection.startTimeSec === this.currentTimeSec() && direction === 'up') {
      if (currentSectionIdx === 0) {
        return;
      }

      resultTimeSec = this.playableSections()[currentSectionIdx - 1].endTimeSec;
    } else if (currentSection.endTimeSec === this.currentTimeSec() && direction === 'down') {
      if (currentSectionIdx === this.playableSections().length - 1) {
        return;
      }

      resultTimeSec = this.playableSections()[currentSectionIdx + 1].startTimeSec;
    } else {
      resultTimeSec = direction === 'up' ? currentSection.startTimeSec : currentSection.endTimeSec;
    }

    this.videoEventService.pressArrowBtn(direction, resultTimeSec);
  }
}
