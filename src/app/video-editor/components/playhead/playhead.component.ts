import {CommonModule} from '@angular/common';
import {Component, computed, effect, ElementRef, input, OnDestroy, output, signal, ViewChild} from '@angular/core';
import {isNil} from 'lodash-es';
import {setCursor} from '../../video-editor.util';
import {DurationPipe} from '../../pipes/duration.pipe';
import {PlayableTimeService} from '../../services/playable-time.service';

@Component({
  selector: 'playhead',
  templateUrl: './playhead.component.html',
  styleUrl: './playhead.component.css',
  standalone: true,
  imports: [CommonModule, DurationPipe],
})
export class PlayheadComponent implements OnDestroy {
  @ViewChild('playhead') private playhead?: ElementRef<HTMLDivElement>;

  hasScrollBar = input.required<boolean>();
  baseCoordinatesX = input.required<number>();
  currentTimeSec = input.required<number>();
  videoDuration = input.required<number>();
  range = input.required<number>();
  currentSliderType = input.required<VideoEditor.SliderType>();
  playableSections = input.required<VideoEditor.PlayableSection[]>();
  sidePadding = input.required<number>();
  minPageX = input.required<number>();
  playheadPositionOffset = input.required<number>(); // cattus.nets(2025.03.24): 마진, 패딩 등으로 좌표에 추가 공간이 필요한 경우 사용

  changeCurrentTimeSec = output<number>();
  playheadMouseDown = output<void>();
  playheadMouseUp = output<void>();

  protected headPosition = signal(0);
  protected isMouseDown = signal(false);
  protected readonly CURSOR_STYLE = `url(https://st.kakaocdn.net/commerce_ui/assets/kakaoshoplive-admin-2022/live/cursor_current.svg) 12 12, auto`;
  protected cursor = signal(this.CURSOR_STYLE);
  pixelPerSecond = input.required<number>();
  protected timeGuidePosition = computed(
    () => this.headPosition() - (Math.floor((this.TIME_GUIDE_WIDTH - 1) / 2) - this.playheadPositionOffset())
  );

  protected readonly PLAYHEAD_WIDTH = 13;

  protected readonly TIME_GUIDE_WIDTH = 59;

  private lastPageX = 0;

  constructor(private playableTimeService: PlayableTimeService) {
    this.effectCursorType();
    this.effectHeadPosition();
  }

  ngOnDestroy(): void {
    this.playhead?.nativeElement.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('mousemove', this.onMouseMove);

    setCursor('');
  }

  protected onMouseDown = (e: MouseEvent): void => {
    const playhead = this.playhead?.nativeElement;

    if (isNil(playhead)) {
      return;
    }

    setCursor(this.CURSOR_STYLE);

    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);

    this.lastPageX = e.pageX;
    this.playheadMouseDown.emit();
    this.isMouseDown.set(true);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.lastPageX = e.pageX;

    this.movePlayheadToCursor(e.pageX);
  };

  private movePlayheadToCursor(pageX: number): void {
    const startInnerX = this.baseCoordinatesX() - this.sidePadding();
    const minSec = Math.max(0, startInnerX / this.pixelPerSecond());
    const maxSec = Math.min(
      Math.floor(this.videoDuration()),
      startInnerX / this.pixelPerSecond() + this.range() / this.pixelPerSecond() - 1
    ); // cattus.nets(2024.11.06): zero base 기 때문에 1을 감한다.
    const newTimeSec = Math.round(
      Math.max(minSec, Math.min(maxSec, (startInnerX + pageX - this.minPageX()) / this.pixelPerSecond()))
    );

    const proximityTimeSec = this.playableTimeService.calcProximityTimeSec(
      Math.floor(newTimeSec),
      this.playableSections()
    );

    if (proximityTimeSec === this.currentTimeSec()) {
      return;
    }

    this.changeCurrentTimeSec.emit(proximityTimeSec);
  }

  private onMouseUp = (): void => {
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('mousemove', this.onMouseMove);

    setCursor('');

    this.playheadMouseUp.emit();
    this.isMouseDown.set(false);
  };

  private syncHeadPosition(): void {
    this.headPosition.set(this.currentTimeSec() * this.pixelPerSecond() - this.baseCoordinatesX() + this.sidePadding());
  }

  private effectCursorType(): void {
    effect(
      () => {
        const cursorSVGPrefix = 'https://st.kakaocdn.net/commerce_ui/assets/kakaoshoplive-admin-2022/live/cursor_';

        this.cursor.set(
          this.currentSliderType() === 'left'
            ? `url(${cursorSVGPrefix}right.svg) 11 11, auto`
            : this.currentSliderType() === 'right'
              ? `url(${cursorSVGPrefix}left.svg) 11 11, auto`
              : this.CURSOR_STYLE
        );
      },
      {allowSignalWrites: true}
    );
  }

  private effectHeadPosition(): void {
    effect(
      () => {
        if (this.pixelPerSecond() > 0 && this.currentTimeSec() >= 0 && this.baseCoordinatesX() >= 0) {
          if (this.isMouseDown()) {
            requestAnimationFrame(() => {
              this.movePlayheadToCursor(this.lastPageX);
            });
          }

          this.syncHeadPosition();
        }
      },
      {allowSignalWrites: true}
    );
  }
}
