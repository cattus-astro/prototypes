import { CommonModule } from '@angular/common';
import { Component, computed, effect, HostBinding, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { isEmpty, isNil } from 'lodash-es';
import { VideoEventService } from '../../services/video-event.service';
import { VideoStateService } from '../../services/video-state.service';
import { TimelineLabelContent } from '../../video-editor.types';
import { PreviewVideoComponent } from '../preview-video/preview-video.component';
import { TimeDisplayComponent } from '../time-display/time-display.component';
import { TimelineComponent } from '../timeline/timeline.component';
import { MediaKeyboardControllerDirective } from '../../directives/media-keyboard-controller/media-keyboard-controller.directive';

@UntilDestroy()
@Component({
  selector: 'pw-video-editor',
  templateUrl: './pw-video-editor.component.html',
  styleUrls: ['./pw-video-editor.component.css'],
  standalone: true,
  imports: [
    CommonModule,
    MediaKeyboardControllerDirective,
    PreviewVideoComponent,
    TimelineComponent,
    TimeDisplayComponent,
    ReactiveFormsModule,
  ],
  providers: [VideoStateService, VideoEventService],
})
export class PwVideoEditorComponent {
  @HostBinding('class')
  cssClass = 'video_edit';

  protected videoSrc = signal('');
  protected liveTitle = signal('');
  protected isFirstEnter = signal(true);
  protected currentTimeSec = new FormControl<number>(0, { nonNullable: true });
  protected supportCutting = signal(true);
  protected labelContents = computed<TimelineLabelContent[]>(() => {
    const duration = this.videoState.duration();

    if (duration <= 0) {
      return [];
    }

    return [
      { from: Math.floor(duration * 0.1), to: Math.floor(duration * 0.25), text: 'Section A' },
      { from: Math.floor(duration * 0.6), to: Math.floor(duration * 0.75), text: 'Section B' },
    ];
  });

  protected readonly isEmpty = isEmpty;
  protected readonly isNil = isNil;
  protected readonly SIDE_PADDING = 36;
  protected readonly PIXEL_PER_SECOND_OPTIONS = [1, 2, 4];
  protected readonly DEFAULT_PIXEL_PER_SECOND = 1;

  constructor(
    private videoEventService: VideoEventService,
    protected videoState: VideoStateService,
  ) {
    this.videoEventService.updatePixelPerSecond(this.DEFAULT_PIXEL_PER_SECOND);
    this.syncCurrentTimeSec();
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (isNil(file)) {
      return;
    }

    const blobUrl = URL.createObjectURL(file);

    this.validateVideoAspectRatio(blobUrl).then((isValid) => {
      if (!isValid) {
        URL.revokeObjectURL(blobUrl);
        window.alert('Only 9:16 portrait videos can be uploaded.');
        input.value = '';

        return;
      }

      if (!isEmpty(this.videoSrc())) {
        URL.revokeObjectURL(this.videoSrc());
      }

      this.videoSrc.set(blobUrl);
      this.liveTitle.set(file.name);
    });
  }

  private validateVideoAspectRatio(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const video = document.createElement('video');

      video.preload = 'metadata';

      video.addEventListener('loadedmetadata', () => {
        const ratio = video.videoWidth / video.videoHeight;
        const targetRatio = 9 / 16;
        const tolerance = 0.05;

        resolve(Math.abs(ratio - targetRatio) <= tolerance);
      });

      video.addEventListener('error', () => resolve(false));
      video.src = url;
    });
  }

  protected onReqeustVideoPause(): void {
    this.videoEventService.requestStoreVideoState();
  }

  protected onRequestRestoreVideoState(): void {
    this.videoEventService.requestRestoreVideoState();
  }

  protected onClickSplitBtn(): void {
    this.videoEventService.splitPlayableSection(this.videoState.currentTimeSec());
  }

  protected onChangePixelPerSecond(pixelPerSecond: number): void {
    this.videoEventService.updatePixelPerSecond(pixelPerSecond);
  }

  private syncCurrentTimeSec(): void {
    effect(() => {
      this.currentTimeSec.setValue(this.videoState.currentTimeSec(), { emitEvent: false });
    });

    this.currentTimeSec.valueChanges.pipe(untilDestroyed(this)).subscribe((timeSec) => {
      this.videoEventService.updateCurrentTimeSec(timeSec, true);
    });
  }
}
