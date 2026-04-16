import {CommonModule} from '@angular/common';
import {Component, computed, effect, input, OnDestroy, output, signal, untracked} from '@angular/core';
import {isNil} from 'lodash-es';
import {setCursor} from '../../video-editor.util';
import {DurationPipe} from '../../pipes/duration.pipe';
@Component({
  selector: 'slider',
  templateUrl: './slider.component.html',
  styleUrls: ['./slider.component.css'],
  standalone: true,
  imports: [CommonModule, DurationPipe],
})
export class SliderComponent implements OnDestroy {
  range = input.required<number>();
  baseCoordinatesX = input.required<number>();
  minPageX = input.required<number>();
  sidePadding = input.required<number>();
  playableSection = input.required<VideoEditor.PlayableSection>();
  pixelPerSecond = input.required<number>();
  sliderPositionOffset = input.required<number>(); // cattus.nets(2025.03.24): 마진, 패딩 등으로 좌표에 추가 공간이 필요한 경우 사용

  minPlayableDuration = input.required<number>();
  minStartTimeSec = input.required<number>();
  maxEndTimeSec = input.required<number>();
  videoDuration = input.required<number>();
  active = input<boolean>(true);

  playableSectionChange = output<VideoEditor.PlayableSection>();
  sliderMouseDown = output<VideoEditor.SliderType>();
  sliderMouseUp = output<void>();

  protected sliderLeft = signal<number>(0);
  protected sliderWidth = signal<number>(0);
  protected currentSliderType = signal<VideoEditor.SliderType>('none');

  protected isDisplayLeftHandle = computed(() => {
    return 0 - this.HANDLE_WIDTH < this.sliderLeft() && this.sliderLeft() < this.range();
  });

  protected isDisplayRightHandle = computed(() => {
    return (
      this.sliderLeft() + this.sliderWidth() > untracked(this.sliderPositionOffset) &&
      this.sliderLeft() + this.sliderWidth() < this.range() + this.HANDLE_WIDTH
    );
  });

  protected readonly HANDLE_WIDTH = 14;

  private shiftX = 0;
  private lastPageX = 0;
  private isMouseDown: VideoEditor.SliderType = 'none';

  constructor() {
    this.syncSliderCoordinatesEffect();
    this.moveSliderEffect();
  }

  ngOnDestroy(): void {
    document.removeEventListener('mousemove', this.onLeftSliderMouseMove);
    document.removeEventListener('mousemove', this.onRightSliderMouseMove);
    document.removeEventListener('mouseup', this.onSliderMouseUp);

    setCursor('');
  }

  protected onSliderMouseDown = (event: MouseEvent, handleType: 'left' | 'right'): void => {
    document.addEventListener(
      'mousemove',
      handleType === 'left' ? this.onLeftSliderMouseMove : this.onRightSliderMouseMove
    );
    document.addEventListener('mouseup', this.onSliderMouseUp);

    this.isMouseDown = handleType;
    this.sliderMouseDown.emit(handleType);
    this.shiftX = event.clientX - (event.target as HTMLElement).getBoundingClientRect().left;

    setCursor(
      `url(https://st.kakaocdn.net/commerce_ui/assets/kakaoshoplive-admin-2022/live/cursor_${handleType === 'left' ? 'right' : 'left'}.svg) 11 11, auto`
    );

    this.currentSliderType.set(handleType);
  };

  protected onRightSliderMouseMove = (event: MouseEvent): void => {
    this.moveRightSliderToCursor(event.pageX);

    this.lastPageX = event.pageX;
  };

  protected onLeftSliderMouseMove = (event: MouseEvent): void => {
    this.moveLeftSliderToCursor(event.pageX);

    this.lastPageX = event.pageX;
  };

  protected onSliderMouseUp = (): void => {
    this.sliderMouseUp.emit();
    this.isMouseDown = 'none';

    document.removeEventListener('mousemove', this.onLeftSliderMouseMove);
    document.removeEventListener('mousemove', this.onRightSliderMouseMove);
    document.removeEventListener('mouseup', this.onSliderMouseUp);

    setCursor('');
    this.currentSliderType.set('none');
  };

  private syncSliderCoordinates(playableSection: VideoEditor.PlayableSection): void {
    const {startTimeSec, endTimeSec} = playableSection;

    const xPos = this.sidePadding() + startTimeSec * this.pixelPerSecond() - this.baseCoordinatesX();
    const sectionDuration = endTimeSec - startTimeSec;
    const sectionDurationWidth = sectionDuration * this.pixelPerSecond();
    const sliderLeft = Math.max(-this.HANDLE_WIDTH, Math.min(xPos, this.range() + this.HANDLE_WIDTH));
    // cattus.nets(2024.11.07): 핸들이 나타나고 가려지는 부분이 보여야하기 때문에 0 대신에 핸들 너비를 기준으로 잡는다.
    let sliderWidth =
      Math.min(this.range() + this.HANDLE_WIDTH, xPos + sectionDurationWidth) - Math.max(xPos, -this.HANDLE_WIDTH);

    if (xPos > this.range() || xPos + sectionDurationWidth < 0) {
      sliderWidth = 0;
    }

    this.sliderLeft.set(sliderLeft);
    this.sliderWidth.set(sliderWidth);
  }

  private moveLeftSliderToCursor(pageX: number): void {
    if (isNil(this.playableSection)) {
      return;
    }

    const startInnerX = this.baseCoordinatesX() - this.sidePadding();
    const minXPos = Math.max(0, startInnerX);
    const maxXPos = Math.min(
      Math.floor(this.videoDuration()) * this.pixelPerSecond(),
      startInnerX + this.range() - this.HANDLE_WIDTH
    );
    const cursorXPos = Math.max(
      minXPos,
      Math.min(maxXPos, pageX - this.minPageX() + this.baseCoordinatesX() - this.sidePadding() - this.shiftX)
    );

    let newStartTimeSec = Math.max(cursorXPos / this.pixelPerSecond(), this.minStartTimeSec());

    if (this.playableSection().endTimeSec - newStartTimeSec < this.minPlayableDuration()) {
      newStartTimeSec = this.playableSection().endTimeSec - this.minPlayableDuration();
    }

    this.playableSectionChange.emit({
      ...this.playableSection(),
      startTimeSec: Math.floor(newStartTimeSec),
    });
  }

  private moveRightSliderToCursor(pageX: number): void {
    if (isNil(this.playableSection)) {
      return;
    }

    const startInnerX = this.baseCoordinatesX() - this.sidePadding();
    const minXPos = Math.max(0, startInnerX + this.HANDLE_WIDTH - 1);
    const maxXPos = Math.min(Math.floor(this.videoDuration()) * this.pixelPerSecond(), startInnerX + this.range());
    let newEndTimeSec = Math.min(
      Math.max(
        minXPos,
        Math.min(
          maxXPos,
          pageX - this.minPageX() + this.baseCoordinatesX() - this.sidePadding() - this.shiftX + this.HANDLE_WIDTH
        )
      ) / this.pixelPerSecond(),
      this.maxEndTimeSec()
    );

    if (newEndTimeSec - this.playableSection().startTimeSec < this.minPlayableDuration()) {
      newEndTimeSec = this.playableSection().startTimeSec + this.minPlayableDuration();
    }

    this.playableSectionChange.emit({
      ...this.playableSection(),
      endTimeSec: Math.floor(newEndTimeSec),
    });
  }

  private moveSliderEffect(): void {
    effect(
      () => {
        this.playableSection();

        if (this.isMouseDown === 'left') {
          this.moveLeftSliderToCursor(this.lastPageX);
        } else if (this.isMouseDown === 'right') {
          this.moveRightSliderToCursor(this.lastPageX);
        }
      },
      {
        allowSignalWrites: true,
      }
    );
  }

  private syncSliderCoordinatesEffect(): void {
    effect(
      () => {
        if (this.sidePadding() > 0) {
          this.syncSliderCoordinates(this.playableSection());
        }
      },
      {
        allowSignalWrites: true,
      }
    );
  }
}
