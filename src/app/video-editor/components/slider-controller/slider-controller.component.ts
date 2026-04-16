import {CommonModule} from '@angular/common';
import {Component, input, output} from '@angular/core';
import {SliderComponent} from '../slider/slider.component';

@Component({
  selector: 'slider-controller',
  templateUrl: './slider-controller.component.html',
  standalone: true,
  imports: [SliderComponent, CommonModule],
})
export class SliderControllerComponent {
  playableSections = input.required<VideoEditor.PlayableSection[]>();
  baseCoordinatesX = input.required<number>();
  sidePadding = input.required<number>();
  range = input.required<number>();
  minPageX = input.required<number>();
  videoDuration = input.required<number>();
  minPlayableSectionDuration = input.required<number>();
  pixelPerSecond = input.required<number>();
  sliderPositionOffset = input.required<number>(); // cattus.nets(2025.03.24): 마진, 패딩 등으로 좌표에 추가 공간이 필요한 경우 사용
  active = input<boolean>(true);

  playableSectionChange = output<VideoEditor.PlayableSection>();
  sliderMouseDown = output<VideoEditor.SliderType>();
  sliderMouseUp = output<void>();

  protected getMinStartTimeSec(index: number): number {
    if (index === 0) {
      return 0;
    }

    return this.playableSections()[index - 1].endTimeSec + 1;
  }

  protected getMaxEndTimeSec(index: number): number {
    if (index === this.playableSections().length - 1) {
      return this.videoDuration();
    }

    return this.playableSections()[index + 1].startTimeSec - 1;
  }

  protected onChangePlayableSectionChange(playableSection: VideoEditor.PlayableSection): void {
    this.playableSectionChange.emit(playableSection);
  }

  protected onSliderMouseDown(event: VideoEditor.SliderType): void {
    this.sliderMouseDown.emit(event);
  }

  protected onSliderMouseUp(): void {
    this.sliderMouseUp.emit();
  }
}
